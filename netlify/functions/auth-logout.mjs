import { db, cookieValue, hashToken, clearSessionCookie, json, fail, originAllowed } from "./_shared.mjs";
export default async (request) => {
  if (request.method !== "POST") return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const token = cookieValue(request, "nova_session");
    if (token) await db.sql`DELETE FROM nova_sessions WHERE token_hash = ${hashToken(token)}`;
    return json({ ok: true }, 200, { "set-cookie": clearSessionCookie(request) });
  } catch (error) {
    console.error("NOVA logout error:", error);
    return fail("Could not sign out cleanly.", 500);
  }
};
