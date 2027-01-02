import { body, json, cookie, issueSession, hashPassword, id } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  let stage = "request_validation";
  let accountCreated = false;
  try {
    if (!env.NOVA_DB || typeof env.NOVA_DB.prepare !== "function") {
      return json({ error: "The account database is temporarily unavailable.", code: "DATABASE_BINDING_MISSING" }, 503);
    }
    const data = await body(request);
    if (!data) return json({ error: "Invalid registration request.", code: "REGISTER_INVALID_REQUEST" }, 400);

    const name = String(data.name || "").trim().replace(/\\s+/g, " ").slice(0, 80);
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!name) return json({ error: "Enter your name to create an account.", code: "REGISTER_NAME_REQUIRED" }, 400);
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) return json({ error: "Enter a valid email address.", code: "REGISTER_EMAIL_INVALID" }, 400);
    if (password.length < 10) return json({ error: "Use a password with at least 10 characters.", code: "REGISTER_PASSWORD_TOO_SHORT" }, 400);

    stage = "account_lookup";
    const existing = await env.NOVA_DB.prepare("SELECT id FROM users WHERE email=? LIMIT 1").bind(email).first();
    if (existing) return json({ error: "An account with this email already exists. Switch to Sign in.", code: "REGISTER_EMAIL_EXISTS" }, 409);

    stage = "password_hash";
    const salt = id() + id();
    const passwordHash = await hashPassword(password, salt);
    const user = { id: id(), email, display_name: name };

    stage = "account_creation";
    try {
      await env.NOVA_DB.prepare(
        "INSERT INTO users(id,email,display_name,password_hash,password_salt) VALUES(?,?,?,?,?)"
      ).bind(user.id, user.email, user.display_name, passwordHash, salt).run();
      accountCreated = true;
    } catch (error) {
      if (/unique|constraint/i.test(String(error?.message || error))) {
        return json({ error: "An account with this email already exists. Switch to Sign in.", code: "REGISTER_EMAIL_EXISTS" }, 409);
      }
      throw error;
    }

    stage = "session_creation";
    const token = await issueSession(user, env);
    return json({ user }, 201, { "Set-Cookie": cookie(token) });
  } catch (error) {
    console.error("NOVA Build registration failed at " + stage, String(error?.message || error).slice(0, 220));
    const codes = { account_lookup: "REGISTER_DATABASE_QUERY_FAILED", password_hash: "REGISTER_PASSWORD_HASH_FAILED", account_creation: "REGISTER_ACCOUNT_CREATE_FAILED", session_creation: "REGISTER_SESSION_CREATE_FAILED", request_validation: "REGISTER_REQUEST_FAILED" };
    const code = codes[stage] || "REGISTER_SERVICE_ERROR";
    const message = accountCreated
      ? "Your account was created, but the secure session could not start. Switch to Sign in and use the same email and password."
      : "Account creation failed during " + stage.replace(/_/g, " ") + ". Please retry.";
    return json({ error: message, code }, 503);
  }
}
