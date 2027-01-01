function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
export async function onRequestGet({request,env,params}) {
 const p=await env.NOVA_DB.prepare("SELECT id,name,description,html,status,updated_at FROM projects WHERE id=?").bind(params.id).first();
 if(!p||p.status!=="published"||!p.html)return new Response("This NOVA Build website is not published.",{status:404,headers:{"Content-Type":"text/plain; charset=utf-8","X-Robots-Tag":"noindex"}});
 const url=new URL(request.url),canonical=url.origin+"/sites/"+encodeURIComponent(p.id);
 const title=esc(p.name||"Website created with NOVA Build"),description=esc((p.description||"A website created with NOVA Build by NOVA TECH.").slice(0,250));
 let html=p.html;
 const meta='<title>'+title+'</title><meta name="description" content="'+description+'"><link rel="canonical" href="'+canonical+'"><meta name="robots" content="index,follow,max-image-preview:large"><meta property="og:type" content="website"><meta property="og:title" content="'+title+'"><meta property="og:description" content="'+description+'"><meta property="og:url" content="'+canonical+'"><meta name="twitter:card" content="summary">';
 if(/<\/head>/i.test(html)) html=html.replace(/<\/head>/i,meta+"</head>");
 else html=meta+html;
 return new Response(html,{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"public, max-age=60, s-maxage=300","X-Content-Type-Options":"nosniff","Referrer-Policy":"strict-origin-when-cross-origin","Content-Security-Policy":"sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation; default-src https: data: blob: 'unsafe-inline' 'unsafe-eval'; frame-ancestors 'none'","X-Robots-Tag":"index,follow"}});
}