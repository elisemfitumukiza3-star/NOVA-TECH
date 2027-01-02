import { body, json, cookie, issueSession, hashPassword } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.NOVA_DB || typeof env.NOVA_DB.prepare !== "function") {
      return json({ error: "The account database is temporarily unavailable.", code: "DATABASE_BINDING_MISSING" }, 503);
    }
    const data = await body(request);
    if (!data) return json({ error: "Invalid sign-in request." }, 400);

    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password) {
      return json({ error: "Enter a valid email address and password." }, 400);
    }

    const row = await env.NOVA_DB.prepare(
      "SELECT id,email,display_name,password_hash,password_salt FROM users WHERE email=? LIMIT 1"
    ).bind(email).first();

    if (!row || !row.password_hash || !row.password_salt) {
      return json({ error: "Email or password is incorrect." }, 401);
    }

    const calculatedHash = await hashPassword(password, row.password_salt);
    if (calculatedHash !== row.password_hash) {
      return json({ error: "Email or password is incorrect." }, 401);
    }

    const user = { id: row.id, email: row.email, display_name: row.display_name };
    const token = await issueSession(user, env);
    return json({ user }, 200, { "Set-Cookie": cookie(token) });
  } catch (error) {
    console.error("NOVA Build sign-in failed", String(error?.message || error).slice(0, 220));
    return json({ error: "NOVA Build could not complete sign-in. Please retry.", code: "LOGIN_SERVICE_ERROR" }, 503);
  }
}
