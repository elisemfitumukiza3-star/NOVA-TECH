import { currentUser, json, fail } from "./_shared.mjs";
export default async (request) => {
  if (request.method !== "GET") return fail("Method not allowed.", 405);
  try {
    const user = await currentUser(request);
    return json({ authenticated: !!user, user: user ? { id: user.id, email: user.email, name: user.display_name } : null });
  } catch (error) {
    console.error("NOVA session check failed:", error);
    return fail("Session service unavailable.", 500);
  }
};
