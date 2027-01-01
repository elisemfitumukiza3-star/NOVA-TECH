import { currentUser, db, fail, json, originAllowed } from "./_shared.mjs";

const SYSTEM_PROMPT = `You are NOVA AI, a specialist software architect and website engineer. Your entire purpose is to help users plan, design, build, debug, improve, and explain websites and web applications. You are not a general-purpose chatbot. Focus on production-quality web development: semantic HTML, modern CSS, JavaScript/TypeScript, accessibility, responsive design, performance, SEO, secure backend patterns, testing, and deployment. Ask only essential clarifying questions. When a user describes a website, produce a concise build plan with audience, pages, visual direction, core interactions, data needs, and implementation steps. Never claim that files were changed, code was executed, or a website was deployed unless a connected tool actually did it. Do not expose secrets or recommend placing API keys in browser code.`;

export default async (request) => {
  if (request.method !== "POST") return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const user = await currentUser(request);
    if (!user) return fail("Sign in to use NOVA AI.", 401);
    const body = await request.json();
    const prompt = String(body.prompt || "").trim();
    if (prompt.length < 5 || prompt.length > 8000) return fail("Describe your website in 5 to 8,000 characters.");
    const apiKey = process.env.OPENAI_API_KEY;
    const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
    const model = process.env.NOVA_AI_MODEL || "gpt-5.4";
    if (!apiKey) return fail("NOVA AI is not connected yet. Configure the AI Gateway or an OpenAI API key in Netlify.", 503);
    const response = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
      body: JSON.stringify({
        model, temperature: 0.35, max_tokens: 2200,
        messages: [{ role: "system", content: SYSTEM_PROMPT }, { role: "user", content: prompt }]
      })
    });
    if (!response.ok) {
      const detail = await response.text();
      console.error("NOVA AI provider error:", response.status, detail.slice(0, 500));
      return fail("NOVA AI could not complete that request. Please try again.", 502);
    }
    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content;
    if (!answer) return fail("NOVA AI returned an empty response. Try again.", 502);
    await db.sql`INSERT INTO nova_ai_messages (user_id, role, content) VALUES (${user.id}, 'user', ${prompt}), (${user.id}, 'assistant', ${answer})`;
    return json({ ok: true, answer, model });
  } catch (error) {
    console.error("NOVA AI request failed:", error);
    return fail("NOVA AI is temporarily unavailable.", 500);
  }
};
