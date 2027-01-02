import {currentUser,json,body,id} from "../../../_lib/auth.js";

const ensureDeployments=env=>env.NOVA_DB.prepare(`CREATE TABLE IF NOT EXISTS deployments (
 id TEXT PRIMARY KEY, project_id TEXT NOT NULL, user_id TEXT NOT NULL,
 version INTEGER NOT NULL, files TEXT NOT NULL, html TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'published', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`).run();

export async function onRequestGet({request,env,params}){
 const user=await currentUser(request,env);
 if(!user)return json({error:"Sign in required."},401);
 const project=await env.NOVA_DB.prepare("SELECT id FROM projects WHERE id=? AND user_id=?").bind(params.id,user.id).first();
 if(!project)return json({error:"Project not found."},404);
 try{await ensureDeployments(env);const result=await env.NOVA_DB.prepare("SELECT id,version,status,created_at FROM deployments WHERE project_id=? AND user_id=? ORDER BY version DESC LIMIT 50").bind(params.id,user.id).all();return json({deployments:result.results||[]});}
 catch{return json({error:"Deployment history is temporarily unavailable."},500);}
}

export async function onRequestPost({request,env,params}){
 const user=await currentUser(request,env);
 if(!user)return json({error:"Sign in required."},401);
 const data=await body(request);
 const target=String(data?.deploymentId||"");
 if(!target)return json({error:"Choose a deployment to restore."},400);
 const project=await env.NOVA_DB.prepare("SELECT id,name FROM projects WHERE id=? AND user_id=?").bind(params.id,user.id).first();
 if(!project)return json({error:"Project not found."},404);
 try{
  await ensureDeployments(env);
  const previous=await env.NOVA_DB.prepare("SELECT files,html FROM deployments WHERE id=? AND project_id=? AND user_id=?").bind(target,params.id,user.id).first();
  if(!previous)return json({error:"Deployment version not found."},404);
  const row=await env.NOVA_DB.prepare("SELECT COALESCE(MAX(version),0)+1 AS version FROM deployments WHERE project_id=?").bind(params.id).first();
  const version=Number(row?.version||1),deploymentId=id();
  await env.NOVA_DB.prepare("INSERT INTO deployments(id,project_id,user_id,version,files,html,status) VALUES(?,?,?,?,?,?,'published')").bind(deploymentId,params.id,user.id,version,previous.files,previous.html).run();
  await env.NOVA_DB.prepare("UPDATE projects SET files=?,html=?,status='published',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").bind(previous.files,previous.html,params.id,user.id).run();
  const url=new URL("/s/"+encodeURIComponent(params.id.slice(0,8))+"/",request.url).toString();
  return json({ok:true,url,restoredFrom:target,deployment:{id:deploymentId,version,status:"published"}});
 }catch{return json({error:"Rollback could not be completed. Please retry."},500);}
}
