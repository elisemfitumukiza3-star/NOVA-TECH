import { body, json, cookie, issueSession, hashPassword, id } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  try {
    if (!env.NOVA_DB || typeof env.NOVA_DB.prepare !== "function") {
      return json({ error: "The account database is temporarily unavailable.", code: "DATABASE_BINDING_MISSING" }, 503);
    }
    const data = await body(request);
    if (!data) return json({ error: "Invalid registration request." }, 400);

    const name = String(data.name || "").trim().replace(/\s+/g, " ").slice(0, 80);
    const email = String(data.email || "").trim().toLowerCase();
    const password = String(data.password || "");
    if (!name) return json({ error: "Enter your name to create an account." }, 400);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (password.length < 10) return json({ error: "Use a password with at least 10 characters." }, 400);

    const existing = await env.NOVA_DB.prepare("SELECT id FROM users WHERE email=? LIMIT 1").bind(email).first();
    if (existing) return json({ error: "An account with this email already exists. Sign in instead." }, 409);

    const salt = id() + id();
    const passwordHash = await hashPassword(password, salt);
    const user = { id: id(), email, display_name: name };

    try {
      await env.NOVA_DB.prepare(
        "INSERT INTO users(id,email,display_name,password_hash,password_salt) VALUES(?,?,?,?,?)"
      ).bind(user.id, user.email, user.display_name, passwordHash, salt).run();
    } catch (error) {
      if (/unique|constraint/i.test(String(error?.message || error))) {
        return json({ error: "An account with this email already exists. Sign in instead." }, 409);
      }
      throw error;
    }

    const token = await issueSession(user, env);
    return json({ user }, 201, { "Set-Cookie": cookie(token) });
  } catch (error) {
    console.error("NOVA Build registration failed", String(error?.message || error).slice(0, 220));
    return json({ error: "NOVA Build could not complete registration. Please retry.", code: "REGISTER_SERVICE_ERROR" }, 503);
  }
}
