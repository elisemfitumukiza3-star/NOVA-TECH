# NOVA TECH

NOVA TECH static corporate site and Netlify full-stack application.

## Current platform foundation
- Netlify Functions for server-side authentication and NOVA AI requests.
- Netlify Database (Postgres) for accounts, sessions, projects and AI conversation records.
- Email verification through Resend.
- Private workspace at /workspace/.
- Static assets are copied to dist/ so function source and database migrations are not published as public files.

## Netlify setup
1. Connect this repository to the NOVA TECH Netlify site and use the `development` branch for preview testing.
2. Use Node.js 22.12.0 or newer.
3. Ensure the account is on a credit-based Netlify plan and enable/create Netlify Database for the site. The committed SQL migration is applied by Netlify during deployment when the database package is installed.
4. Add these environment variables in Netlify (Functions runtime scope):
   - `RESEND_API_KEY`: Resend API key.
   - `NOVA_FROM_EMAIL`: a sender address verified in Resend, e.g. `NOVA TECH <accounts@your-verified-domain>`.
   - `OPENAI_API_KEY`: provided automatically by Netlify AI Gateway when enabled, or set your own provider key.
   - `OPENAI_BASE_URL`: set only if your AI provider/gateway requires a custom OpenAI-compatible base URL.
   - `NOVA_AI_MODEL`: optional model override; default is `gpt-6.1-sol`.
5. Deploy the development branch and inspect the deploy log for dependency installation, database provisioning and migration success.
6. Test registration, verification email, sign-in, workspace access, NOVA AI request, and sign-out on the preview URL.

## Security notes
- Passwords are hashed with Node.js scrypt; raw passwords are never stored.
- Sessions use random opaque tokens stored as SHA-256 hashes in the database and are delivered in HttpOnly, SameSite=Lax cookies.
- Email verification is required before sign-in.
- Project records and file APIs are owner-scoped. Live preview, automated testing and controlled publishing are still under development.
- Never place provider keys in browser JavaScript.
- Do not point the production branch at development until the preview is tested and approved.

## Important
The current NOVA AI endpoint uses the OpenAI-compatible Chat Completions API through Netlify AI Gateway (or a configured provider), with a website-engineering system instruction. It currently returns implementation guidance and code in chat; it is not yet the complete autonomous code editor, file writer, preview runner or one-click publisher. Those capabilities are the next build milestone.
