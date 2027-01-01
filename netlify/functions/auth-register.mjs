import { db, fail, hashPassword, hashToken, makeToken, originAllowed, sendVerificationEmail, validEmail, json } from "./_shared.mjs";

export default async (request) => {
  if (request.method !== "POST") return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const body = await request.json();
    const name = String(body.name || "").trim().slice(0, 80);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    if (name.length < 2) return fail("Enter your name.");
    if (!validEmail(email)) return fail("Enter a valid email address.");
    if (password.length < 10 || password.length > 128) return fail("Use a password between 10 and 128 characters.");
    const passwordHash = await hashPassword(password);
    const inserted = await db.sql`
      INSERT INTO nova_users (email, display_name, password_hash)
      VALUES (${email}, ${name}, ${passwordHash})
      ON CONFLICT (email) DO NOTHING
      RETURNING id
    `;
    if (!inserted[0]) return fail("An account with this email already exists. Try signing in instead.", 409);
    const token = makeToken();
    await db.sql`
      INSERT INTO nova_email_verification_tokens (token_hash, user_id, expires_at)
      VALUES (${hashToken(token)}, ${inserted[0].id}, NOW() + INTERVAL '30 minutes')
    `;
    try {
      await sendVerificationEmail(email, name, token, request);
    } catch (error) {
      await db.sql`DELETE FROM nova_users WHERE id = ${inserted[0].id}`;
      console.error("NOVA verification email failed:", error.message);
      return fail("We could not send your verification email. Please try again later.", 503);
    }
    return json({ ok: true, message: "Account created. Check your inbox for the verification link." }, 201);
  } catch (error) {
    console.error("NOVA registration error:", error);
    return fail("Registration is temporarily unavailable.", 500);
  }
};
