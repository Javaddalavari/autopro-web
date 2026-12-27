import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const roles = new Set(["manager","operator","technician","dispatcher","inventory_manager","finance_viewer"]);
const generic = { message: "اگر حسابی با این شماره وجود داشته باشد، دعوت عضویت ارسال می‌شود." };

function normalizePhone(raw: string): string[] {
  const digits = raw
    .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/\D/g, "");
  if (digits.length < 10 || digits.length > 15) return [];
  const candidates = new Set<string>([digits]);
  if (digits.startsWith("0098")) {
    candidates.add("+" + digits.slice(2));
    candidates.add("0" + digits.slice(4));
  } else if (digits.startsWith("98")) {
    candidates.add("+" + digits);
    candidates.add("0" + digits.slice(2));
  } else if (digits.startsWith("0")) {
    candidates.add("+98" + digits.slice(1));
  } else if (digits.startsWith("9")) {
    candidates.add("+98" + digits);
    candidates.add("0" + digits);
  }
  return [...candidates];
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "server_not_configured" }, 503);
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "authentication_required" }, 401);

  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await db.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ error: "invalid_session" }, 401);

  let payload: { business_id?: string; user_id?: string; phone?: string; member_role?: string };
  try { payload = await req.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const businessId = payload.business_id ?? "";
  const role = payload.member_role ?? "";
  if (!uuid.test(businessId) || !roles.has(role)) return json({ error: "invalid_invitation_fields" }, 400);

  const { data: business, error: businessError } = await db
    .from("businesses").select("id,owner_id,name").eq("id", businessId).maybeSingle();
  if (businessError) return json({ error: "business_lookup_failed" }, 500);
  if (!business) return json({ error: "business_not_found" }, 404);

  const isAdmin = user.app_metadata?.role === "admin";
  const isOwner = business.owner_id === user.id;
  let isManager = false;
  if (!isAdmin && !isOwner) {
    const { data: membership, error } = await db.from("business_members")
      .select("id").eq("business_id", businessId).eq("user_id", user.id)
      .eq("member_role", "manager").eq("status", "active").maybeSingle();
    if (error) return json({ error: "membership_check_failed" }, 500);
    isManager = !!membership;
  }
  if (!isAdmin && !isOwner && !isManager) return json({ error: "business_invitation_forbidden" }, 403);
  if (isManager && role === "manager") return json({ error: "manager_role_requires_owner_or_admin" }, 403);

  const { count, error: rateError } = await db.from("business_invitation_attempts")
    .select("id", { count: "exact", head: true })
    .eq("inviter_id", user.id)
    .gte("created_at", new Date(Date.now() - 60 * 60 * 1000).toISOString());
  if (rateError) return json({ error: "rate_limit_check_failed" }, 500);
  if ((count ?? 0) >= 20) return json({ error: "invitation_rate_limit" }, 429);
  const { error: attemptError } = await db.from("business_invitation_attempts")
    .insert({ inviter_id: user.id, business_id: businessId });
  if (attemptError) return json({ error: "invitation_rate_limit_record_failed" }, 500);

  let inviteeId = payload.user_id ?? "";
  if (payload.phone) {
    const candidates = normalizePhone(payload.phone);
    if (!candidates.length) return json({ error: "invalid_phone" }, 400);
    const { data: invitee, error: inviteeError } = await db.from("profiles")
      .select("id").in("phone", candidates).limit(1).maybeSingle();
    if (inviteeError) return json({ error: "invitee_lookup_failed" }, 500);
    inviteeId = invitee?.id ?? "";
  }
  if (!uuid.test(inviteeId) || inviteeId === user.id) return json(generic, 202);

  const { data: invitee, error: inviteeError } = await db.from("profiles")
    .select("id").eq("id", inviteeId).maybeSingle();
  if (inviteeError) return json({ error: "invitee_lookup_failed" }, 500);
  if (!invitee) return json(generic, 202);

  const { data: existing, error: existingError } = await db.from("business_members")
    .select("id").eq("business_id", businessId).eq("user_id", inviteeId).maybeSingle();
  if (existingError) return json({ error: "existing_membership_lookup_failed" }, 500);
  if (existing) return json(generic, 202);

  const { data: membership, error: insertError } = await db.from("business_members")
    .insert({
      business_id: businessId, user_id: inviteeId, member_role: role,
      status: "invited", invited_by: user.id,
    })
    .select("id,business_id,user_id,member_role,status,invited_by,created_at")
    .single();
  if (insertError) {
    console.error("business invitation insert failed", insertError.message);
    return json({ error: "invitation_creation_failed" }, 500);
  }

  const { error: notificationError } = await db.from("notifications").insert({
    user_id: inviteeId,
    title: "دعوت عضویت در کسب‌وکار",
    body: "برای عضویت در یک کسب‌وکار در همراه مکانیک دعوت شده‌اید.",
    data: { type: "business_invitation", membership_id: membership.id, business_id: businessId, member_role: role },
  });
  if (notificationError) console.error("business invitation notification failed", notificationError.message);
  return json(generic, 202);
});
