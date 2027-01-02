import { body, json } from "../../_lib/auth.js";

export async function onRequestPost({ request, env }) {
  const data = await body(request);
  const email = String(data?.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return json({ error: "Enter a valid email address.", code: "RESET_EMAIL_INVALID" }, 400);
  }

  // No verified transactional-email sender is currently bound to this Pages
  // project. Never create a reset token that cannot be delivered securely.
  if (!env?.EMAIL) {
    return json({
      error: "Password reset email delivery is not configured yet. Your account is safe and unchanged. Contact NOVA TECH support to recover access.",
      code: "RESET_EMAIL_NOT_CONFIGURED"
    }, 503);
  }

  return json({
    error: "The configured email binding is not yet connected to the NOVA password-reset sender.",
    code: "RESET_SENDER_NOT_IMPLEMENTED"
  }, 503);
}
