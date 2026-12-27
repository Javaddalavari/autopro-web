import { createClient } from "jsr:@supabase/supabase-js@2";
const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"no-store"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const statuses=new Set(["accepted","declined","en_route","arrived","in_progress","completed","cancelled"]);
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"method_not_allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
 if(!url||!key)return json({error:"server_not_configured"},503);
 const token=(req.headers.get("Authorization")??"").replace(/^Bearer\\s+/i,"");
 if(!token)return json({error:"authentication_required"},401);
 const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:authData,error:authError}=await db.auth.getUser(token),user=authData?.user;
 if(authError||!user)return json({error:"invalid_session"},401);
 let body:{assignment_id?:string;status?:string;note?:string|null};
 try{body=await req.json()}catch{return json({error:"invalid_body"},400)}
 const id=body.assignment_id??"",status=body.status??"";
 if(!uuid.test(id)||!statuses.has(status)||(body.note!=null&&typeof body.note!=="string"))return json({error:"invalid_status_update"},400);
 const {data,error}=await db.rpc("update_roadside_assignment_status",{p_assignment_id:id,p_actor_id:user.id,p_is_admin:user.app_metadata?.role==="admin",p_next_status:status,p_note:body.note??null});
 if(error){
  const safe=["assignment_not_found","assignment_update_forbidden","invalid_transition","assignment_terminal","cancellation_forbidden"];
  const known=safe.find(code=>(error.message??"").includes(code));
  if(known)return json({error:known},known==="assignment_not_found"?404:409);
  console.error("roadside status update failed",error.message);return json({error:"status_update_failed"},500);
 }
 return json({success:data===true});
});
