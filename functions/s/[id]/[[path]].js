const MIME={html:"text/html; charset=utf-8",htm:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",mjs:"text/javascript; charset=utf-8",json:"application/json; charset=utf-8",svg:"image/svg+xml",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",ico:"image/x-icon",txt:"text/plain; charset=utf-8",xml:"application/xml; charset=utf-8"};
export async function onRequestGet({env,params}){
 const short=String(params.id||"");if(!/^[a-f0-9]{8}$/i.test(short))return new Response("Not found",{status:404});
 let path=Array.isArray(params.path)?params.path.join("/"):String(params.path||"");try{path=decodeURIComponent(path)}catch{return new Response("Invalid path",{status:400})}
 path=path.replace(/^\/+|\/+$/g,"");if(!path)path="index.html";
 if(path.split("/").some(x=>!x||x==="."||x===".."||x.includes("\\")||x.startsWith(".")))return new Response("Not found",{status:404});
 const p=await env.NOVA_DB.prepare("SELECT id,files,status FROM projects WHERE substr(id,1,8)=? AND status='published' LIMIT 1").bind(short).first();
 if(!p)return new Response("This NOVA Build website is not published.",{status:404});
 let files={};try{files=JSON.parse(p.files||"{}")}catch{}
 const content=files[path];if(typeof content!=="string")return new Response("Page or asset not found.",{status:404,headers:{"X-Robots-Tag":"noindex"}});
 const ext=(path.split(".").pop()||"txt").toLowerCase();
 if(ext==="html"||ext==="htm"){
  try{
   await env.NOVA_DB.prepare("CREATE TABLE IF NOT EXISTS site_analytics_daily (project_id TEXT NOT NULL, day TEXT NOT NULL, page_views INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(project_id,day))").run();
   await env.NOVA_DB.prepare("INSERT INTO site_analytics_daily(project_id,day,page_views) VALUES(?,date('now'),1) ON CONFLICT(project_id,day) DO UPDATE SET page_views=page_views+1").bind(p.id).run();
  }catch(error){console.error("NOVA page-view counter failed",String(error?.message||error).slice(0,120));}
 }
 return new Response(content,{headers:{"Content-Type":MIME[ext]||"application/octet-stream","Cache-Control":ext==="html"||ext==="htm"?"public, max-age=0, must-revalidate":"public, max-age=3600, s-maxage=86400","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Robots-Tag":ext==="html"||ext==="htm"?"index,follow":"noindex"}});
}