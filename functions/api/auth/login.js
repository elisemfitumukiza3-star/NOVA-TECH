import {body,json,cookie,issueSession,hashPassword} from "../../_lib/auth.js";
export async function onRequestPost({request,env}) {
  try {
    if (!env.SESSION_SECRET) return json({error:"Account service is temporarily unavailable: secure session configuration is missing."},503);
    if (!env.NOVA_DB) return json({error:"Account database is not connected."},503);
    const data=await body(request);
    if (!data) return json({error:"Invalid request."},400);
    const email=String(data.email||"").trim().toLowerCase(),password=String(data.password||"");
    const row=await env.NOVA_DB.prepare("SELECT id,email,display_name,password_hash,password_salt FROM users WHERE email=?").bind(email).first();
    if (!row||await hashPassword(password,row.password_salt)!==row.password_hash) return json({error:"Email or password is incorrect."},401);
    const user={id:row.id,email:row.email,display_name:row.display_name};
    const token=await issueSession(user,env.SESSION_SECRET);
    return json({user},{headers:{"Set-Cookie":cookie(token)}});
  } catch(e) {
    console.error("NOVA Build login error",String(e?.message||e));
    return json({error:"Sign-in service encountered an error. Please retry shortly."},503);
  }
}
