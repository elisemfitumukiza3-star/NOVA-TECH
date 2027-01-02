const encoder = new TextEncoder();

const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = value => {
  const normalized = String(value).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
};

export const json = (data, status = 200, extraHeaders = {}) => {
  if (status && typeof status === "object") {
    extraHeaders = status.headers || status;
    status = Number(status.status) || 200;
  }
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, max-age=0",
      "Pragma": "no-cache",
      ...extraHeaders
    }
  });
};

export async function body(request) {
  try { return await request.json(); } catch { return null; }
}

export function id() {
  return crypto.randomUUID();
}

export async function hashPassword(password, salt) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({
    name: "PBKDF2",
    salt: encoder.encode(salt),
    iterations: 100000,
    hash: "SHA-256"
  }, material, 256);
  return b64(bits);
}

async function ensureSessions(db) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS nova_sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`).run();
}

async function digest(token) {
  return b64(await crypto.subtle.digest("SHA-256", encoder.encode(token)));
}

export function cookie(token, maxAge = 604800) {
  return "nova_session=" + token + "; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=" + maxAge;
}

export async function issueSession(user, env) {
  if (!env?.NOVA_DB) throw new Error("NOVA_DB binding is unavailable");
  await ensureSessions(env.NOVA_DB);
  const token = crypto.randomUUID() + "." + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  await env.NOVA_DB.prepare(
    "INSERT INTO nova_sessions(token_hash,user_id,expires_at) VALUES(?,?,?)"
  ).bind(await digest(token), user.id, expiresAt).run();
  return token;
}

export async function currentUser(request, env) {
  try {
    if (!env?.NOVA_DB) return null;
    const cookieHeader = request.headers.get("Cookie") || "";
    const pair = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith("nova_session="));
    const token = pair ? pair.slice("nova_session=".length) : "";
    if (!token || token.length > 200) return null;
    await ensureSessions(env.NOVA_DB);
    return await env.NOVA_DB.prepare(
      "SELECT u.id,u.email,u.display_name,u.created_at FROM nova_sessions s INNER JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>strftime('%Y-%m-%dT%H:%M:%fZ','now') LIMIT 1"
    ).bind(await digest(token)).first();
  } catch (error) {
    console.error("NOVA Build session lookup failed", String(error?.message || error).slice(0, 180));
    return null;
  }
}

export async function revokeSession(request, env) {
  try {
    if (!env?.NOVA_DB) return;
    const cookieHeader = request.headers.get("Cookie") || "";
    const pair = cookieHeader.split(";").map(part => part.trim()).find(part => part.startsWith("nova_session="));
    const token = pair ? pair.slice("nova_session=".length) : "";
    if (!token || token.length > 200) return;
    await ensureSessions(env.NOVA_DB);
    await env.NOVA_DB.prepare("DELETE FROM nova_sessions WHERE token_hash=?").bind(await digest(token)).run();
  } catch (error) {
    console.error("NOVA Build logout failed", String(error?.message || error).slice(0, 180));
  }
}
