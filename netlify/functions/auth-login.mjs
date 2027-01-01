import { db, fail, hashToken, makeToken, originAllowed, sessionCookie, verifyPassword, validEmail, json } from "./_shared.mjs";

export default async (request) => {
  if (request.method !== "POST") return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const body = await request.json();
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (!validEmail(email) || !password || password.length > 128) return fail("Email or password is incorrect.", 401);
    const rows = await db.sql`SELECT id, email, display_name, password_hash, email_verified_at FROM nova_users WHERE email = ${email} LIMIT 1`;
    const user = rows[0];
    if (!user || !(await verifyPassword(password, user.password_hash))) return fail("Email or password is incorrect.", 401);
    if (!user.email_verified_at) return fail("Please verify your email before signing in.", 403);
    const token = makeToken();
    await db.sql`
      INSERT INTO nova_sessions (token_hash, user_id, expires_at)
      VALUES (${hashToken(token)}, ${user.id}, NOW() + INTERVAL '30 days')
    `;
    return json({ ok: true, user: { id: user.id, email: user.email, name: user.display_name } }, 200, { "set-cookie": sessionCookie(token, request) });
  } catch (error) {
    console.error("NOVA login error:", error);
    return fail("Sign in is temporarily unavailable.", 500);
  }
};
