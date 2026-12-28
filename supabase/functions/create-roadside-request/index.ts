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
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

  let payload: {
    vehicle_id?: string | null; vehicle_label?: string; vehicle_class?: string;
    service_type?: string; city?: string; pickup_address?: string;
    description?: string | null; priority?: string;
    pickup_latitude?: number | null; pickup_longitude?: number | null;
    destination_address?: string | null;
  };
  try { payload = await req.json(); } catch { return json({ error: "invalid_body" }, 400); }

  const vehicleId = payload.vehicle_id ?? null;
  const latitude = payload.pickup_latitude ?? null;
  const longitude = payload.pickup_longitude ?? null;
  if (vehicleId !== null && !UUID.test(vehicleId)) return json({ error: "invalid_vehicle_id" }, 400);
  if ((latitude !== null && (!Number.isFinite(latitude) || latitude < -90 || latitude > 90)) ||
      (longitude !== null && (!Number.isFinite(longitude) || longitude < -180 || longitude > 180))) {
    return json({ error: "invalid_coordinates" }, 400);
  }

  const allowedServices = ["towing","battery","tire","fuel_delivery","lockout","roadside_repair","other"];
  const vehicleClass = payload.vehicle_class ?? "";
  const serviceType = payload.service_type ?? "";
  const priority = payload.priority ?? "normal";
  const vehicleLabel = (payload.vehicle_label ?? "").trim();
  const city = (payload.city ?? "").trim();
  const pickupAddress = (payload.pickup_address ?? "").trim();
  if (!vehicleLabel || !city || !pickupAddress ||
      !["light","heavy"].includes(vehicleClass) ||
      !allowedServices.includes(serviceType) ||
      !["normal","urgent"].includes(priority)) {
    return json({ error: "invalid_request_details" }, 400);
  }

  const { data: requestId, error } = await db.rpc("create_roadside_request", {
    p_driver_id: user.id, p_vehicle_id: vehicleId, p_vehicle_label: vehicleLabel,
    p_vehicle_class: vehicleClass, p_service_type: serviceType, p_city: city,
    p_pickup_address: pickupAddress, p_description: payload.description ?? null,
    p_priority: priority, p_pickup_latitude: latitude, p_pickup_longitude: longitude,
    p_destination_address: payload.destination_address ?? null,
  });
  if (error || !requestId) {
    console.error("roadside request creation failed", error?.message ?? "empty_result");
    return json({ error: "roadside_request_creation_failed" }, 400);
  }
  return json({ request_id: requestId, status: "requested" }, 201);
});
