import {currentUser,json,body,id} from "../_lib/auth.js";
export async function onRequestPost({request,env}){
 const user=await currentUser(request,env);if(!user)return json({error:"Sign in required."},401);
 const data=await body(request);const prompt=String(data?.prompt||"").trim().slice(0,12000);if(prompt.length<12)return json({error:"Describe the website in a little more detail."},400);
 const monthStart=new Date();monthStart.setUTCDate(1);monthStart.setUTCHours(0,0,0,0);
 const usage=await env.NOVA_DB.prepare("SELECT COUNT(*) AS total FROM generations WHERE user_id=? AND created_at>=?").bind(user.id,monthStart.toISOString().slice(0,19).replace("T"," ")).first();
 if((usage?.total||0)>=10)return json({error:"You have used your 10 free website generations for this month. Your free credits will renew next month."},429);
 let projectId=String(data?.projectId||"");let project;
 if(projectId){project=await env.NOVA_DB.prepare("SELECT id,name,html,files FROM projects WHERE id=? AND user_id=?").bind(projectId,user.id).first();if(!project)return json({error:"Project not found."},404);}
 else{projectId=id();project={id:projectId,name:prompt.slice(0,64),html:"",files:"{}"};await env.NOVA_DB.prepare("INSERT INTO projects(id,user_id,name,description,html,files) VALUES(?,?,?,?,?,?)").bind(projectId,user.id,project.name,prompt,"","{}").run();}
 try{
  const upstream=await env.NOVA_AI.fetch("https://nova-ai/generate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,existingHtml:String(project.html||"").slice(0,30000),existingFiles:project.files||"{}"})});
  const result=await upstream.json();if(!upstream.ok||!result.html)return json({error:result.error||"The AI builder could not complete this request."},502);
  const html=String(result.html).slice(0,600000);const files=result.files&&typeof result.files==="object"?result.files:{"index.html":html};
  const safeFiles={};for(const [path,content] of Object.entries(files)){if(typeof path==="string"&&path.length<180&&typeof content==="string"&&content.length<600000&& !path.startsWith("/")&&!path.split("/").includes(".."))safeFiles[path]=content;}
  if(!safeFiles["index.html"])safeFiles["index.html"]=html;
  const serialized=JSON.stringify(safeFiles).slice(0,1800000);
  await env.NOVA_DB.prepare("UPDATE projects SET html=?,files=?,status='generated',updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id=?").bind(html,serialized,projectId,user.id).run();
  await env.NOVA_DB.prepare("INSERT INTO generations(id,project_id,user_id,prompt) VALUES(?,?,?,?)").bind(id(),projectId,user.id,prompt).run();
  return json({project:{id:projectId,name:project.name},html,files:safeFiles,model:result.model||"NOVA Build AI"});
 }catch(e){return json({error:"AI service is not ready yet. Please retry shortly."},503);}
}
