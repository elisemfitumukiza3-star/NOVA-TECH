import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getDatabase } from "@netlify/database";

const scrypt = promisify(scryptCallback);
export const db = getDatabase();
export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers }
});
export const fail = (message, status = 400) => json({ error: message }, status);
export const hashToken = (token) => createHash("sha256").update(token).digest("hex");
export const makeToken = () => randomBytes(32).toString("base64url");
export async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const derived = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${Buffer.from(derived).toString("hex")}`;
}
export async function verifyPassword(password, stored) {
  const [scheme, salt, expected] = String(stored || "").split(":");
  if (scheme !== "scrypt" || !salt || !expected) return false;
  const actual = Buffer.from(await scrypt(password, salt, 64));
  const wanted = Buffer.from(expected, "hex");
  return actual.length === wanted.length && timingSafeEqual(actual, wanted);
}
export function cookieValue(request, name) {
  const raw = request.headers.get("cookie") || "";
  const item = raw.split(";").map(v => v.trim()).find(v => v.startsWith(name + "="));
  return item ? decodeURIComponent(item.slice(name.length + 1)) : "";
}
export function sessionCookie(token, request, maxAge = 60 * 60 * 24 * 30) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `nova_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`;
}
export const clearSessionCookie = (request) => sessionCookie("", request, 0);
export async function currentUser(request) {
  const token = cookieValue(request, "nova_session");
  if (!token) return null;
  const tokenHash = hashToken(token);
  const rows = await db.sql`
    SELECT u.id, u.email, u.display_name
    FROM nova_sessions s
    JOIN nova_users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.expires_at > NOW()
      AND u.email_verified_at IS NOT NULL
    LIMIT 1
  `;
  if (!rows[0]) return null;
  await db.sql`UPDATE nova_sessions SET last_seen_at = NOW() WHERE token_hash = ${tokenHash}`;
  return rows[0];
}
export function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}
export function originAllowed(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}
export async function sendVerificationEmail(email, name, token, request) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOVA_FROM_EMAIL;
  if (!apiKey || !from) throw new Error("Email delivery is not configured. Add RESEND_API_KEY and NOVA_FROM_EMAIL in Netlify environment variables.");
  const verifyUrl = new URL("/.netlify/functions/auth-verify?token=" + encodeURIComponent(token), request.url).toString();
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
    body: JSON.stringify({
      from, to: [email], subject: "Verify your NOVA TECH account",
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#171717"><h1>Welcome to NOVA TECH, ${escapeHtml(name)}.</h1><p>Confirm your email address to activate your private NOVA workspace.</p><p><a href="${verifyUrl}" style="display:inline-block;background:#d6ad58;color:#101010;padding:14px 22px;text-decoration:none;font-weight:bold">Verify my email</a></p><p>This link expires in 30 minutes. If you did not create this account, you can ignore this email.</p></div>`
    })
  });
  if (!response.ok) throw new Error("Email provider rejected the verification email.");
}
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
}
