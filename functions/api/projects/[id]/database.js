import { currentUser, json, body, id } from "../../../_lib/auth.js";

const ensure = env => env.NOVA_DB.prepare(`CREATE TABLE IF NOT EXISTS nova_project_tables (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  columns_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(project_id, table_name)
)`).run().then(() => env.NOVA_DB.prepare(`CREATE TABLE IF NOT EXISTS nova_project_rows (
  id TEXT PRIMARY KEY,
  table_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  row_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`).run());

const safeName = value => /^[A-Za-z][A-Za-z0-9_]{0,39}$/.test(String(value || ""));
const parseColumns = value => Array.isArray(value) && value.length > 0 && value.length <= 24 &&
  value.every(x => safeName(x)) && new Set(value).size === value.length;

export async function onRequestGet({ request, env, params }) {
  const user = await currentUser(request, env);
  if (!user) return json({ error: "Sign in required." }, 401);
  const project = await env.NOVA_DB.prepare("SELECT id FROM projects WHERE id=? AND user_id=?").bind(params.id, user.id).first();
  if (!project) return json({ error: "Project not found." }, 404);
  try {
    await ensure(env);
    const url = new URL(request.url);
    const tableName = url.searchParams.get("table");
    if (!tableName) {
      const result = await env.NOVA_DB.prepare("SELECT id,table_name,columns_json,created_at FROM nova_project_tables WHERE project_id=? AND user_id=? ORDER BY table_name").bind(params.id, user.id).all();
      return json({ tables: (result.results || []).map(x => ({ id:x.id, name:x.table_name, columns:JSON.parse(x.columns_json), createdAt:x.created_at })) });
    }
    const table = await env.NOVA_DB.prepare("SELECT id,table_name,columns_json FROM nova_project_tables WHERE project_id=? AND user_id=? AND table_name=?").bind(params.id,user.id,tableName).first();
    if (!table) return json({ error:"Table not found." },404);
    const result = await env.NOVA_DB.prepare("SELECT id,row_json,created_at,updated_at FROM nova_project_rows WHERE table_id=? AND project_id=? AND user_id=? ORDER BY created_at DESC LIMIT 100").bind(table.id,params.id,user.id).all();
    return json({ table:{id:table.id,name:table.table_name,columns:JSON.parse(table.columns_json)}, rows:(result.results||[]).map(x=>({id:x.id,data:JSON.parse(x.row_json),createdAt:x.created_at,updatedAt:x.updated_at})), limit:100 });
  } catch (error) {
    console.error("NOVA project database read failed",String(error?.message||error).slice(0,160));
    return json({ error:"Project database is temporarily unavailable." },500);
  }
}

export async function onRequestPost({ request, env, params }) {
  const user = await currentUser(request, env);
  if (!user) return json({ error:"Sign in required." },401);
  const project = await env.NOVA_DB.prepare("SELECT id FROM projects WHERE id=? AND user_id=?").bind(params.id,user.id).first();
  if (!project) return json({ error:"Project not found." },404);
  const data = await body(request);
  if (!data || !["create_table","insert_row"].includes(data.action)) return json({ error:"Unsupported database action." },400);
  try {
    await ensure(env);
    if (data.action === "create_table") {
      const name=String(data.name||"").trim();
      const columns=data.columns;
      if (!safeName(name)) return json({ error:"Use a table name starting with a letter and containing only letters, numbers or underscores (maximum 40 characters)." },400);
      if (!parseColumns(columns)) return json({ error:"Provide 1–24 unique column names using letters, numbers and underscores." },400);
      const exists=await env.NOVA_DB.prepare("SELECT id FROM nova_project_tables WHERE project_id=? AND user_id=? AND table_name=?").bind(params.id,user.id,name).first();
      if (exists) return json({ error:"A table with that name already exists." },409);
      const tableId=id();
      await env.NOVA_DB.prepare("INSERT INTO nova_project_tables(id,project_id,user_id,table_name,columns_json) VALUES(?,?,?,?,?)").bind(tableId,params.id,user.id,name,JSON.stringify(columns)).run();
      return json({ ok:true, table:{id:tableId,name,columns} },201);
    }
    const tableName=String(data.table||"");
    const table=await env.NOVA_DB.prepare("SELECT id,columns_json FROM nova_project_tables WHERE project_id=? AND user_id=? AND table_name=?").bind(params.id,user.id,tableName).first();
    if (!table) return json({ error:"Table not found." },404);
    const columns=JSON.parse(table.columns_json);
    const row=data.row;
    if (!row || typeof row!=="object" || Array.isArray(row) || Object.keys(row).some(k=>!columns.includes(k))) return json({ error:"Row data must be an object using only the table's defined columns." },400);
    const clean={};for(const column of columns){const value=row[column];if(value!==undefined&&value!==null&&typeof value!=="string"&&typeof value!=="number"&&typeof value!=="boolean")return json({error:"Each cell must be text, a number, a boolean or empty."},400);clean[column]=value??null;}
    const rowId=id();
    await env.NOVA_DB.prepare("INSERT INTO nova_project_rows(id,table_id,project_id,user_id,row_json) VALUES(?,?,?,?,?)").bind(rowId,table.id,params.id,user.id,JSON.stringify(clean)).run();
    return json({ok:true,row:{id:rowId,data:clean}},201);
  } catch (error) {
    console.error("NOVA project database write failed",String(error?.message||error).slice(0,160));
    return json({ error:"Database change could not be saved." },500);
  }
}
