import { currentUser, db, fail, json, originAllowed } from "./_shared.mjs";

export default async (request) => {
  if (!["GET", "POST", "PATCH", "DELETE"].includes(request.method)) return fail("Method not allowed.", 405);
  if (!originAllowed(request)) return fail("Request origin rejected.", 403);
  try {
    const user = await currentUser(request);
    if (!user) return fail("Sign in to manage projects.", 401);

    if (request.method === "GET") {
      const id = new URL(request.url).searchParams.get("id");
      if (id) {
        const rows = await db.sql`SELECT id, name, description, status, created_at, updated_at FROM nova_projects WHERE id = ${id} AND user_id = ${user.id} LIMIT 1`;
        if (!rows[0]) return fail("Project not found.", 404);
        const files = await db.sql`SELECT path, content, updated_at FROM nova_project_files WHERE project_id = ${id} ORDER BY path`;
        return json({ ok: true, project: rows[0], files });
      }
      const projects = await db.sql`SELECT id, name, description, status, created_at, updated_at FROM nova_projects WHERE user_id = ${user.id} ORDER BY updated_at DESC LIMIT 100`;
      return json({ ok: true, projects });
    }

    const body = await request.json();
    if (request.method === "POST") {
      const name = String(body.name || "").trim().slice(0, 100);
      const description = String(body.description || "").trim().slice(0, 2000);
      if (name.length < 2) return fail("Project name must contain at least 2 characters.");
      const rows = await db.sql`INSERT INTO nova_projects (user_id, name, description) VALUES (${user.id}, ${name}, ${description}) RETURNING id, name, description, status, created_at, updated_at`;
      return json({ ok: true, project: rows[0] }, 201);
    }

    const id = String(body.id || "");
    if (!id) return fail("Project ID is required.");
    const owned = await db.sql`SELECT id FROM nova_projects WHERE id = ${id} AND user_id = ${user.id} LIMIT 1`;
    if (!owned[0]) return fail("Project not found.", 404);

    if (request.method === "PATCH") {
      const name = String(body.name || "").trim().slice(0, 100);
      const description = String(body.description || "").trim().slice(0, 2000);
      const status = ["draft", "building", "ready", "published", "archived"].includes(body.status) ? body.status : "draft";
      if (name.length < 2) return fail("Project name must contain at least 2 characters.");
      const rows = await db.sql`UPDATE nova_projects SET name = ${name}, description = ${description}, status = ${status}, updated_at = NOW() WHERE id = ${id} AND user_id = ${user.id} RETURNING id, name, description, status, created_at, updated_at`;
      return json({ ok: true, project: rows[0] });
    }

    await db.sql`DELETE FROM nova_projects WHERE id = ${id} AND user_id = ${user.id}`;
    return json({ ok: true });
  } catch (error) {
    console.error("NOVA projects error:", error);
    return fail("Projects are temporarily unavailable.", 500);
  }
};
