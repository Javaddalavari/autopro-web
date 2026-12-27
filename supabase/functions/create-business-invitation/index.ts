import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const roles = new Set(["manager", "operator", "technician", "dispatcher", "inventory_manager", "finance_viewer"]);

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

  let payload: { business_id?: string; user_id?: string; member_role?: string };
  try { payload = await req.json(); } catch { return json({ error: "invalid_body" }, 400); }

  const businessId = payload.business_id ?? "";
  const inviteeId = payload.user_id ?? "";
  const role = payload.member_role ?? "";
  if (!uuid.test(businessId) || !uuid.test(inviteeId) || !roles.has(role)) {
    return json({ error: "invalid_invitation_fields" }, 400);
  }
  if (inviteeId === user.id) return json({ error: "cannot_invite_self" }, 400);

  const { data: business, error: businessError } = await db
    .from("businesses").select("id,owner_id").eq("id", businessId).maybeSingle();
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

  const { data: invitee, error: inviteeError } = await db
    .from("profiles").select("id").eq("id", inviteeId).maybeSingle();
  if (inviteeError) return json({ error: "invitee_lookup_failed" }, 500);
  if (!invitee) return json({ error: "invitee_not_found" }, 404);

  const { data: existing, error: existingError } = await db.from("business_members")
    .select("id,status").eq("business_id", businessId).eq("user_id", inviteeId).maybeSingle();
  if (existingError) return json({ error: "existing_membership_lookup_failed" }, 500);
  if (existing) return json({ error: "membership_already_exists", status: existing.status }, 409);

  const { data: membership, error: insertError } = await db.from("business_members")
    .insert({
      business_id: businessId,
      user_id: inviteeId,
      member_role: role,
      status: "invited",
      invited_by: user.id,
    })
    .select("id,business_id,user_id,member_role,status,invited_by,created_at")
    .single();

  if (insertError) {
    console.error("business invitation insert failed", insertError.message);
    return json({ error: "invitation_creation_failed" }, 500);
  }
  return json({ membership }, 201);
});
