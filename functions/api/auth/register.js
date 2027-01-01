import {body,json,cookie,issueSession,hashPassword,id} from "../../_lib/auth.js";

export async function onRequestPost({request,env}) {
  let stage = "configuration";
  try {
    if (!env.SESSION_SECRET) return json({error:"Account service is temporarily unavailable: secure session configuration is missing.",code:"SESSION_CONFIG_MISSING"},503);
    if (!env.NOVA_DB) return json({error:"Account database is not connected.",code:"DATABASE_BINDING_MISSING"},503);

    stage = "request";
    const data = await body(request);
    if (!data) return json({error:"Invalid request.",code:"INVALID_JSON"},400);

    const email = String(data.email||"").trim().toLowerCase();
    const password = String(data.password||"");
    const name = String(data.name||"").trim().slice(0,80);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({error:"Enter a valid email address."},400);
    if (password.length < 10) return json({error:"Use a password with at least 10 characters."},400);
    if (!name) return json({error:"Enter your name."},400);

    stage = "password_hash";
    const salt = id()+id();
    const pass = await hashPassword(password,salt);
    const userId = id();

    stage = "database_insert";
    try {
      await env.NOVA_DB.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt) VALUES(?,?,?,?,?)").bind(userId,email,name,pass,salt).run();
    } catch (e) {
      const message = String(e?.message||"");
      if (/unique|constraint/i.test(message)) return json({error:"An account with this email already exists. Sign in instead."},409);
      console.error("NOVA Build registration database error",message);
      return json({error:"The account could not be saved. Please retry shortly.",code:"DATABASE_INSERT_FAILED"},503);
    }

    stage = "session_signing";
    const user = {id:userId,email,display_name:name};
    const token = await issueSession(user,env.SESSION_SECRET);

    stage = "response";
    return json({user},{headers:{"Set-Cookie":cookie(token)}});
  } catch (e) {
    const detail = String(e?.message||e||"Unknown error").slice(0,240);
    console.error("NOVA Build registration failure",JSON.stringify({stage,detail}));
    return json({error:"Account creation failed at stage: "+stage+". Please contact support with code REGISTRATION_"+stage.toUpperCase()+".",code:"REGISTRATION_"+stage.toUpperCase()},500);
  }
}
