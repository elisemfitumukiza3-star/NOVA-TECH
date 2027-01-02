import {currentUser,json,id} from "../../../_lib/auth.js";

const ensureDeployments=env=>env.NOVA_DB.prepare(`CREATE TABLE IF NOT EXISTS deployments (
 id TEXT PRIMARY KEY,
 project_id TEXT NOT NULL,
 user_id TEXT NOT NULL,
 version INTEGER NOT NULL,
 files TEXT NOT NULL,
 html TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'published',
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)`).run();

export async function onRequestPost({request,env,params}){
 const user=await currentUser(request,env);
 if(!user)return json({error:"Sign in required."},401);
 const p=await env.NOVA_DB.prepare("SELECT id,name,html,files FROM projects WHERE id=? AND user_id=?").bind(params.id,user.id).first();
 if(!p)return json({error:"Project not found."},404);
 let files={};
 try{files=JSON.parse(p.files||"{}")}catch{return json({error:"Project files are corrupted. Regenerate or repair the project before publishing."},422);}
 if(!files||typeof files!=="object"||Array.isArray(files))return json({error:"Project files are invalid."},422);
 if(!files["index.html"]&&p.html)files["index.html"]=p.html;
 if(typeof files["index.html"]!=="string"||files["index.html"].length<50)return json({error:"A valid index.html file is required before publishing."},400);
 const entries=Object.entries(files);
 if(entries.length>250)return json({error:"This project contains too many files to publish (maximum 250)."},413);
 let total=0;
 for(const [path,content] of entries){
  if(!path||path.length>180||path.startsWith("/")||path.split("/").some(x=>!x||x==="."||x===".."||x.startsWith("."))||typeof content!=="string")return json({error:"Invalid project file path or content: "+String(path).slice(0,80)},422);
  total+=content.length;
 }
 if(total>1800000)return json({error:"Project is larger than the current hosting limit (1.8 MB of text assets)."},413);
 try{
  await ensureDeployments(env);
  const row=await env.NOVA_DB.prepare("SELECT COALESCE(MAX(version),0)+1 AS version FROM deployments WHERE project_id=?").bind(p.id).first();
  const deploymentId=id(),version=Number(row?.version||1);
  const serialized=JSON.stringify(files);
  await env.NOVA_DB.prepare("INSERT INTO deployments(id,project_id,user_id,version,files,html,status) VALUES(?,?,?,?,?,?,'published')").bind(deploymentId,p.id,user.id,version,serialized,files["index.html"]).run();
  await env.NOVA_DB.prepare("UPDATE projects SET html=?,files=?,status='published',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").bind(files["index.html"],serialized,p.id,user.id).run();
  const url=new URL("/s/"+encodeURIComponent(p.id.slice(0,8))+"/",request.url).toString();
  return json({ok:true,url,deployment:{id:deploymentId,version,status:"published",files:entries.length}});
 }catch(e){return json({error:"Deployment could not be saved. Please retry. "+String(e?.message||"").slice(0,160)},500);}
}
