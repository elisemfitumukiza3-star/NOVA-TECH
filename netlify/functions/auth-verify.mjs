import { db, fail, hashToken, makeToken, sessionCookie } from "./_shared.mjs";

export default async (request) => {
  if (request.method !== "GET") return fail("Method not allowed.", 405);
  const token = new URL(request.url).searchParams.get("token") || "";
  if (!token || token.length > 200) return new Response("Invalid verification link.", { status: 400 });
  try {
    const tokenHash = hashToken(token);
    const rows = await db.sql`
      UPDATE nova_email_verification_tokens
      SET consumed_at = NOW()
      WHERE token_hash = ${tokenHash}
        AND consumed_at IS NULL
        AND expires_at > NOW()
      RETURNING user_id
    `;
    if (!rows[0]) return new Response("This verification link is invalid or has expired. Please register again.", { status: 400 });
    await db.sql`UPDATE nova_users SET email_verified_at = NOW(), updated_at = NOW() WHERE id = ${rows[0].user_id}`;
    const sessionToken = makeToken();
    await db.sql`
      INSERT INTO nova_sessions (token_hash, user_id, expires_at)
      VALUES (${hashToken(sessionToken)}, ${rows[0].user_id}, NOW() + INTERVAL '30 days')
    `;
    return new Response(null, {
      status: 303,
      headers: {
        location: new URL("/workspace/?verified=1", request.url).toString(),
        "set-cookie": sessionCookie(sessionToken, request),
        "cache-control": "no-store"
      }
    });
  } catch (error) {
    console.error("NOVA verification error:", error);
    return new Response("Verification is temporarily unavailable.", { status: 500 });
  }
};
