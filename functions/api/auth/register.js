import {body,json,cookie,issueSession,hashPassword,id} from "../../_lib/auth.js";
export async function onRequestPost({request,env}) {
  try {
    if (!env.SESSION_SECRET) return json({error:"Account service is temporarily unavailable: secure session configuration is missing."},503);
    if (!env.NOVA_DB) return json({error:"Account database is not connected."},503);
    const data=await body(request);
    if (!data) return json({error:"Invalid request."},400);
    const email=String(data.email||"").trim().toLowerCase();
    const password=String(data.password||"");
    const name=String(data.name||"").trim().slice(0,80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({error:"Enter a valid email address."},400);
    if (password.length<10) return json({error:"Use a password with at least 10 characters."},400);
    if (!name) return json({error:"Enter your name."},400);
    const salt=id()+id(), pass=await hashPassword(password,salt), userId=id();
    try {
      await env.NOVA_DB.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt) VALUES(?,?,?,?,?)").bind(userId,email,name,pass,salt).run();
    } catch (e) {
      const message=String(e?.message||"");
      if (/unique|constraint/i.test(message)) return json({error:"An account with this email already exists. Sign in instead."},409);
      console.error("NOVA Build registration database error",message);
      return json({error:"The account could not be saved. Please retry shortly."},503);
    }
    const user={id:userId,email,display_name:name};
    const token=await issueSession(user,env.SESSION_SECRET);
    return json({user},{headers:{"Set-Cookie":cookie(token)}});
  } catch (e) {
    console.error("NOVA Build registration error",String(e?.message||e));
    return json({error:"Account creation failed unexpectedly. Please retry."},500);
  }
}
