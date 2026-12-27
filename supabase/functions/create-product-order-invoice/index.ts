import { createClient } from "jsr:@supabase/supabase-js@2";
const cors={ "Access-Control-Allow-Origin":"*", "Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods":"POST, OPTIONS" };
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return json({error:"server_not_configured"},503);
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\s+/i,"");
 if(!token)return json({error:"authentication_required"},401);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await db.auth.getUser(token);
 const user=authData?.user;
 if(authError||!user)return json({error:"invalid_session"},401);
 let body:{order_id?:string};try{body=await req.json();}catch{return json({error:"invalid_body"},400);}
 const orderId=body.order_id??"";
 if(!UUID.test(orderId))return json({error:"invalid_order_id"},400);
 const {data:invoiceId,error}=await db.rpc("create_product_order_invoice_atomic",{p_order_id:orderId,p_buyer_id:user.id});
 if(error||!invoiceId){console.error("product order invoice creation failed",error?.message??"empty_result");return json({error:"invoice_creation_failed_or_order_unavailable"},409);}
 const {data:invoice,error:invoiceError}=await db.from("invoices").select("id,product_order_id,subtotal,platform_fee,total,currency,status").eq("id",invoiceId).eq("driver_id",user.id).maybeSingle();
 if(invoiceError||!invoice)return json({error:"invoice_not_found"},500);
 return json({invoice},201);
});
