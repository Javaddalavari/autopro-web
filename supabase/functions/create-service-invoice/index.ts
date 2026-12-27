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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method_not_allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !serviceKey) return json({ error: "server_not_configured" }, 503);

  // Parse the standard Authorization header correctly; the old production
  // version escaped the whitespace token and passed "Bearer ..." to getUser.
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "authentication_required" }, 401);

  const db = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: authData, error: authError } = await db.auth.getUser(token);
  const user = authData?.user;
  if (authError || !user) return json({ error: "invalid_session" }, 401);

  let body: { request_id?: string };
  try {
    body = await req.json();
  } catch {
    return json({ error: "invalid_body" }, 400);
  }
  const requestId = body.request_id ?? "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)) {
    return json({ error: "invalid_request_id" }, 400);
  }

  const { data: request, error: requestError } = await db
    .from("service_requests")
    .select("id,driver_id,accepted_offer_id,status")
    .eq("id", requestId)
    .maybeSingle();
  if (requestError || !request) return json({ error: "request_not_found" }, 404);
  if (request.driver_id !== user.id) return json({ error: "forbidden" }, 403);
  if (request.status !== "completed" || !request.accepted_offer_id) {
    return json({ error: "service_not_completed_or_offer_missing" }, 409);
  }

  const { data: booking, error: bookingError } = await db
    .from("bookings")
    .select("id,status,driver_id,business_id,offer_id")
    .eq("request_id", requestId)
    .maybeSingle();
  if (
    bookingError || !booking || booking.status !== "completed" ||
    booking.driver_id !== user.id || booking.offer_id !== request.accepted_offer_id
  ) {
    return json({ error: "completed_booking_not_found" }, 409);
  }

  const { data: offer, error: offerError } = await db
    .from("offers")
    .select("id,amount,currency,business_id,status")
    .eq("id", request.accepted_offer_id)
    .eq("request_id", requestId)
    .maybeSingle();
  if (offerError || !offer || offer.status !== "accepted" || offer.business_id !== booking.business_id) {
    return json({ error: "accepted_offer_not_found" }, 409);
  }

  const amount = Number(offer.amount);
  if (!Number.isSafeInteger(amount) || amount <= 0 || (offer.currency !== "IRR" && offer.currency !== "IRT")) {
    return json({ error: "invalid_offer_amount" }, 409);
  }

  const { data: existing, error: existingError } = await db
    .from("invoices")
    .select("id,request_id,subtotal,platform_fee,total,currency,status")
    .eq("request_id", requestId)
    .maybeSingle();
  if (existingError) return json({ error: "invoice_lookup_failed" }, 500);
  if (existing) return json({ invoice: existing, reused: true });

  const { data: invoice, error: insertError } = await db
    .from("invoices")
    .insert({
      request_id: requestId,
      driver_id: user.id,
      business_id: booking.business_id,
      subtotal: amount,
      platform_fee: 0,
      total: amount,
      currency: offer.currency,
      status: "unpaid",
    })
    .select("id,request_id,subtotal,platform_fee,total,currency,status")
    .single();

  if (insertError || !invoice) {
    const { data: raced } = await db
      .from("invoices")
      .select("id,request_id,subtotal,platform_fee,total,currency,status")
      .eq("request_id", requestId)
      .maybeSingle();
    if (raced) return json({ invoice: raced, reused: true });
    console.error("invoice creation failed", insertError?.message ?? "unknown");
    return json({ error: "invoice_creation_failed" }, 500);
  }

  return json({ invoice, reused: false });
});
