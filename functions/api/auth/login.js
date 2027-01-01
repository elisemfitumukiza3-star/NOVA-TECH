import {body,json,cookie,issueSession,hashPassword} from "../../_lib/auth.js";

export async function onRequestPost({request,env}) {
  let stage = "configuration";
  try {
    if (!env.SESSION_SECRET) {
      return json({error:"Account service is temporarily unavailable: secure session configuration is missing.",code:"SESSION_CONFIG_MISSING"},503);
    }
    if (!env.NOVA_DB || typeof env.NOVA_DB.prepare !== "function") {
      return json({error:"Account database is not connected.",code:"DATABASE_BINDING_MISSING"},503);
    }

    stage = "request";
    const data = await body(request);
    if (!data) return json({error:"Invalid sign-in request.",code:"INVALID_JSON"},400);

    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!email || !password) return json({error:"Enter your email and password.",code:"CREDENTIALS_REQUIRED"},400);

    stage = "database_lookup";
    const row = await env.NOVA_DB
      .prepare("SELECT id,email,display_name,password_hash,password_salt FROM users WHERE email=?")
      .bind(email)
      .first();

    if (!row) return json({error:"Email or password is incorrect."},401);

    stage = "password_verification";
    if (!row.password_hash || !row.password_salt) {
      console.error("NOVA Build login account record is incomplete", JSON.stringify({hasHash:!!row.password_hash,hasSalt:!!row.password_salt}));
      return json({error:"This account needs a password reset before sign-in.",code:"ACCOUNT_CREDENTIAL_RECORD_INCOMPLETE"},409);
    }
    const calculatedHash = await hashPassword(password,row.password_salt);
    if (calculatedHash !== row.password_hash) {
      return json({error:"Email or password is incorrect."},401);
    }

    stage = "session_signing";
    const user = {id:row.id,email:row.email,display_name:row.display_name};
    const token = await issueSession(user,env.SESSION_SECRET);

    stage = "response";
    return json({user},{headers:{"Set-Cookie":cookie(token)}});
  } catch (e) {
    const detail = String(e?.message || e || "Unknown error").slice(0,240);
    console.error("NOVA Build login failure",JSON.stringify({stage,detail}));
    return json({
      error:"Sign-in failed during " + stage.replaceAll("_"," ") + ". Please retry.",
      code:"LOGIN_" + stage.toUpperCase()
    },503);
  }
}
