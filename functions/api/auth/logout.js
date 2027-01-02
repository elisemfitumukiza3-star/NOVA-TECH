import { json, cookie, revokeSession } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  await revokeSession(request, env);
  return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
}
