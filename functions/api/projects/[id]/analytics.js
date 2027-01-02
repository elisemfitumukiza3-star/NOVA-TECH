import { currentUser, json } from "../../../_lib/auth.js";

const ensureAnalytics = env => env.NOVA_DB.prepare(`CREATE TABLE IF NOT EXISTS site_analytics_daily (
  project_id TEXT NOT NULL,
  day TEXT NOT NULL,
  page_views INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (project_id, day)
)`).run();

export async function onRequestGet({ request, env, params }) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in required." }, 401);
  try {
    const project = await env.NOVA_DB.prepare(
      "SELECT id,name,status FROM projects WHERE id=? AND user_id=?"
    ).bind(params.id, user.id).first();
    if (!project) return json({ error: "Project not found." }, 404);
    await ensureAnalytics(env);
    const result = await env.NOVA_DB.prepare(
      "SELECT day,page_views FROM site_analytics_daily WHERE project_id=? AND day>=date('now','-29 days') ORDER BY day ASC"
    ).bind(project.id).all();
    const daily = result.results || [];
    const totalViews = daily.reduce((sum, row) => sum + Number(row.page_views || 0), 0);
    return json({
      project: { id: project.id, name: project.name, status: project.status },
      period: "30 days",
      totalViews,
      daily,
      uniqueVisitors: null,
      uptime: null,
      tracking: "Page views only. No visitor IP addresses or personal identifiers are stored."
    });
  } catch (error) {
    console.error("NOVA analytics query failed", String(error?.message || error).slice(0, 180));
    return json({ error: "Website analytics are temporarily unavailable." }, 500);
  }
}
