import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" },
});
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);
  const url = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !anonKey) return json({ error: "server_not_configured" }, 503);

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "authentication_required" }, 401);
  // Forward the verified user's JWT so auth.uid() inside the RPC identifies the caller.
  const db = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: authData, error: authError } = await db.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ error: "invalid_session" }, 401);

  let payload: { request_id?: string; business_id?: string; fleet_unit_id?: string | null; assigned_user_id?: string | null };
  try { payload = await req.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const requestId = payload.request_id ?? "";
  const businessId = payload.business_id ?? "";
  const fleetId = payload.fleet_unit_id ?? null;
  const assignedUserId = payload.assigned_user_id ?? null;
  if (!uuid.test(requestId) || !uuid.test(businessId)
      || (fleetId !== null && !uuid.test(fleetId))
      || (assignedUserId !== null && !uuid.test(assignedUserId))) {
    return json({ error: "invalid_dispatch_fields" }, 400);
  }

  const { data: assignmentId, error } = await db.rpc("assign_roadside_request", {
    p_request_id: requestId,
    p_business_id: businessId,
    p_actor_id: user.id,
    p_is_admin: user.app_metadata?.role === "admin",
    p_fleet_unit_id: fleetId,
    p_assigned_user_id: assignedUserId,
  });
  if (error) {
    const safeCodes = new Set([
      "request_not_found", "request_not_available", "business_not_found",
      "roadside_business_not_eligible", "dispatch_forbidden", "invalid_fleet_unit",
      "assigned_user_not_active_member",
    ]);
    const message = error.message ?? "";
    const known = [...safeCodes].find((code) => message.includes(code));
    if (known) return json({ error: known }, known === "request_not_found" ? 404 : 409);
    console.error("roadside dispatch failed", message);
    return json({ error: "dispatch_failed" }, 500);
  }
  return json({ assignment_id: assignmentId }, 201);
});
