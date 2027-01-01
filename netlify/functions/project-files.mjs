import { currentUser, db, fail, json, originAllowed } from "./_shared.mjs";

const validPath = (value) => {
  const path = String(value || "").replace(/\\/g, "/").trim();
  return path && path.length <= 240 && !path.startsWith("/") && !path.split("/").some(part => !part || part === "." || part === "..") && /^[a-zA-Z0-9._/-]+$/.test(path);
};

export default async (request) => {
  if (!["GET", "PUT", "DELETE"].includes(request.method)) return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const user = await currentUser(request);
    if (!user) return fail("Sign in to access project files.", 401);
    const url = new URL(request.url);
    const projectId = url.searchParams.get("project_id");
    if (!projectId) return fail("Project ID is required.");
    const owned = await db.sql`SELECT id FROM nova_projects WHERE id = ${projectId} AND user_id = ${user.id} LIMIT 1`;
    if (!owned[0]) return fail("Project not found.", 404);

    if (request.method === "GET") {
      const rows = await db.sql`SELECT path, content, updated_at FROM nova_project_files WHERE project_id = ${projectId} ORDER BY path`;
      return json({ ok: true, files: rows });
    }

    const body = await request.json();
    const path = String(body.path || "");
    if (!validPath(path)) return fail("Use a relative file path without traversal segments.");
    if (request.method === "DELETE") {
      await db.sql`DELETE FROM nova_project_files WHERE project_id = ${projectId} AND path = ${path}`;
      return json({ ok: true });
    }
    const content = String(body.content ?? "");
    if (content.length > 524288) return fail("Each project file is limited to 512 KB.");
    const rows = await db.sql`INSERT INTO nova_project_files (project_id, path, content) VALUES (${projectId}, ${path}, ${content}) ON CONFLICT (project_id, path) DO UPDATE SET content = EXCLUDED.content, updated_at = NOW() RETURNING path, content, updated_at`;
    await db.sql`UPDATE nova_projects SET updated_at = NOW() WHERE id = ${projectId}`;
    return json({ ok: true, file: rows[0] });
  } catch (error) {
    console.error("NOVA project files error:", error);
    return fail("Project files are temporarily unavailable.", 500);
  }
};
