import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
  "Cache-Control": "no-store",
};
function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json(401, { error: "authentication_required" });
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !anonKey || !serviceRoleKey) return json(500, { error: "server_configuration_error" });
  const token = authorization.slice("Bearer ".length).trim();
  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: "invalid_session" });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json(400, { error: "invalid_json" }); }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 20) {
    return json(400, { error: "items_must_contain_1_to_20_entries" });
  }
  const items: { listing_id: string; quantity: number }[] = [];
  for (const item of body.items) {
    if (!item || typeof item !== "object") return json(400, { error: "invalid_item" });
    const row = item as Record<string, unknown>;
    if (typeof row.listing_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(row.listing_id) ||
        !Number.isInteger(row.quantity) || (row.quantity as number) < 1 || (row.quantity as number) > 1000) {
      return json(400, { error: "invalid_item_fields" });
    }
    items.push({ listing_id: row.listing_id, quantity: row.quantity as number });
  }
  const textField = (key: string, max: number): string | null => {
    const value = body[key];
    if (typeof value !== "string") return null;
    const normalized = value.trim();
    return normalized.length > 0 && normalized.length <= max ? normalized : null;
  };
  const recipientName=textField("recipient_name",160), recipientPhone=textField("recipient_phone",32);
  const shippingCity=textField("shipping_city",120), shippingAddress=textField("shipping_address",1000);
  if (!recipientName || !recipientPhone || !shippingCity || !shippingAddress) return json(400,{error:"invalid_shipping_details"});
  const postalCode=typeof body.postal_code==="string"?body.postal_code.trim().slice(0,20):null;
  const buyerNote=typeof body.buyer_note==="string"?body.buyer_note.trim().slice(0,500):null;
  const adminClient=createClient(supabaseUrl,serviceRoleKey,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data,error}=await adminClient.rpc("create_product_order_atomic",{
    p_buyer_id:authData.user.id,p_items:items,p_recipient_name:recipientName,p_recipient_phone:recipientPhone,
    p_shipping_city:shippingCity,p_shipping_address:shippingAddress,p_postal_code:postalCode,p_buyer_note:buyerNote,
  });
  if(error){
    const clientErrors=["buyer_required","items_must_be_array","invalid_item_count_or_duplicate_listing","invalid_item_quantity",
      "invalid_shipping_details","listing_not_found","listing_unavailable_or_insufficient_stock","one_seller_and_currency_per_order","parts_commission_not_configured"];
    const message=error.message??"order_creation_failed";
    const clientError=clientErrors.some((code)=>message.includes(code));
    return json(clientError?409:500,{error:clientError?message:"order_creation_failed"});
  }
  return json(201,{order:data,payment_status:"not_started"});
});
