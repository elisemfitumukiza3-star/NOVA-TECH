import { currentUser, json } from "../../../_lib/auth.js";

const MAX_FILES = 250;
const MAX_BYTES = 1800000;
const SAFE_EXTENSIONS = new Set(["html","htm","css","js","mjs","json","svg","png","jpg","jpeg","webp","gif","ico","woff","woff2","ttf","otf","txt","xml","webmanifest","map","pdf"]);

function cleanReference(value) {
  const raw = String(value || "").trim().replaceAll("&amp;", "&");
  if (!raw || raw.startsWith("#") || /^(?:https?:|data:|blob:|mailto:|tel:|javascript:)/i.test(raw) || raw.startsWith("//")) return null;
  try { return decodeURIComponent(raw.split(/[?#]/, 1)[0]).replace(/^\.\//, "").replace(/^\/+/, ""); }
  catch { return raw.split(/[?#]/, 1)[0].replace(/^\.\//, "").replace(/^\/+/, ""); }
}

export async function onRequestGet({ request, env, params }) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in required." }, 401);
  const project = await env.NOVA_DB.prepare(
    "SELECT id,name,html,files FROM projects WHERE id=? AND user_id=?"
  ).bind(params.id, user.id).first();
  if (!project) return json({ error: "Project not found." }, 404);

  let files = {};
  try { files = JSON.parse(project.files || "{}"); }
  catch { return json({ valid: false, errors: ["Project file data is not valid JSON."], warnings: [], checks: {} }, 200); }
  if ((!files || typeof files !== "object" || Array.isArray(files)) && project.html) files = { "index.html": project.html };
  if (!files || typeof files !== "object" || Array.isArray(files)) files = {};
  if (!files["index.html"] && project.html) files["index.html"] = project.html;

  const errors = [], warnings = [];
  const entries = Object.entries(files);
  const bytes = entries.reduce((sum, [, value]) => sum + (typeof value === "string" ? new TextEncoder().encode(value).length : 0), 0);
  if (!files["index.html"] || typeof files["index.html"] !== "string" || files["index.html"].length < 50) errors.push("A valid index.html file is required.");
  if (entries.length > MAX_FILES) errors.push("File limit exceeded: maximum " + MAX_FILES + ".");
  if (bytes > MAX_BYTES) errors.push("Project size exceeds the current 1.8 MB text-asset limit.");

  const known = new Set(entries.map(([path]) => path));
  for (const [path, value] of entries) {
    if (typeof value !== "string") { errors.push("File content must be text: " + String(path).slice(0, 90)); continue; }
    if (!path || path.length > 180 || path.startsWith("/") || path.split("/").some(part => !part || part === "." || part === ".." || part.startsWith("."))) {
      errors.push("Unsafe file path: " + String(path).slice(0, 90)); continue;
    }
    const ext = (path.split(".").pop() || "").toLowerCase();
    if (!SAFE_EXTENSIONS.has(ext)) warnings.push("Uncommon file type: " + path);
  }

  const missing = new Set();
  for (const [path, value] of entries) {
    if (typeof value !== "string") continue;
    const refs = [];
    if (/\.(?:html?|svg)$/i.test(path)) {
      for (const match of value.matchAll(/\b(?:src|href|poster)\s*=\s*["']([^"']+)["']/gi)) refs.push(match[1]);
    }
    if (/\.(?:html?|css|svg)$/i.test(path)) {
      for (const match of value.matchAll(/url\(\s*["']?([^"'\)]+)["']?\s*\)/gi)) refs.push(match[1]);
    }
    for (const reference of refs) {
      const target = cleanReference(reference);
      if (!target) continue;
      const resolved = target.startsWith("/") ? target.slice(1) : path.includes("/") ? path.slice(0, path.lastIndexOf("/") + 1) + target : target;
      if (!known.has(resolved) && !known.has(target) && !/^[a-z]+:/i.test(target)) missing.add(target);
    }
  }
  for (const path of [...missing].slice(0, 30)) warnings.push("Referenced local asset is not included: " + path);
  if (missing.size > 30) warnings.push((missing.size - 30) + " additional missing asset references.");

  if (!/<html[\s>]/i.test(files["index.html"] || "")) warnings.push("index.html does not contain an explicit html element.");
  if (!/<meta[^>]+name=["']description["']/i.test(files["index.html"] || "")) warnings.push("Add a meta description to improve search previews.");
  if (!/<title[^>]*>[^<]+<\/title>/i.test(files["index.html"] || "")) warnings.push("Add a descriptive page title.");

  return json({
    valid: errors.length === 0,
    project: { id: project.id, name: project.name },
    checks: { files: entries.length, bytes, entrypoint: Boolean(files["index.html"]), localReferences: "checked" },
    errors, warnings,
    message: errors.length ? "Fix the blocking issues before publishing." : warnings.length ? "Ready to publish, with warnings to review." : "All deployment checks passed."
  });
}
