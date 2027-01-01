const MIME={html:"text/html; charset=utf-8",htm:"text/html; charset=utf-8",css:"text/css; charset=utf-8",js:"text/javascript; charset=utf-8",mjs:"text/javascript; charset=utf-8",json:"application/json; charset=utf-8",svg:"image/svg+xml",png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",webp:"image/webp",ico:"image/x-icon",txt:"text/plain; charset=utf-8",xml:"application/xml; charset=utf-8"};
export async function onRequestGet({request,env,params}){
 const id=params.id;let path=Array.isArray(params.path)?params.path.join("/"):String(params.path||"");
 try{path=decodeURIComponent(path)}catch{return new Response("Invalid path",{status:400})}
 path=path.replace(/^\/+|\/+$/g,"");if(!path)path="index.html";
 if(path.split("/").some(x=>!x||x==="."||x===".."||x.includes("\\")||x.startsWith(".")))return new Response("Not found",{status:404});
 const p=await env.NOVA_DB.prepare("SELECT files,status FROM projects WHERE id=?").bind(id).first();
 if(!p||p.status!=="published")return new Response("This NOVA Build website is not published.",{status:404});
 let files={};try{files=JSON.parse(p.files||"{}")}catch{}
 const content=files[path];if(typeof content!=="string")return new Response("Page or asset not found.",{status:404,headers:{"X-Robots-Tag":"noindex"}});
 const ext=(path.split(".").pop()||"txt").toLowerCase(),type=MIME[ext]||"application/octet-stream";
 return new Response(content,{headers:{"Content-Type":type,"Cache-Control":"public, max-age=60, s-maxage=300","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","X-Robots-Tag":ext==="html"?"index,follow":"noindex"}});
}