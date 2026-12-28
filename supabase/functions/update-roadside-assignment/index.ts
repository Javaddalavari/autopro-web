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
const statuses = new Set(["accepted","declined","en_route","arrived","in_progress","completed","cancelled"]);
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
  let payload: { assignment_id?: string; status?: string; note?: string | null };
  try { payload = await req.json(); } catch { return json({ error: "invalid_body" }, 400); }
  const assignmentId = payload.assignment_id ?? "";
  const nextStatus = payload.status ?? "";
  if (!uuid.test(assignmentId) || !statuses.has(nextStatus) ||
      (payload.note != null && typeof payload.note !== "string")) {
    return json({ error: "invalid_status_update" }, 400);
  }
  const { data, error } = await db.rpc("update_roadside_assignment_status", {
    p_assignment_id: assignmentId,
    p_actor_id: user.id,
    p_is_admin: user.app_metadata?.role === "admin",
    p_next_status: nextStatus,
    p_note: payload.note ?? null,
  });
  if (error) {
    const safe = ["assignment_not_found","assignment_update_forbidden","invalid_transition",
      "assignment_terminal","cancellation_forbidden"];
    const known = safe.find((code) => (error.message ?? "").includes(code));
    if (known) return json({ error: known }, known === "assignment_not_found" ? 404 : 409);
    console.error("roadside status update failed", error.message);
    return json({ error: "status_update_failed" }, 500);
  }
  return json({ success: data === true });
});
