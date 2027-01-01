export async function onRequestGet({request,env}) {
 const {results=[]}=await env.NOVA_DB.prepare("SELECT id,updated_at FROM projects WHERE status='published' AND html<>'' ORDER BY updated_at DESC LIMIT 50000").all();
 const origin=new URL(request.url).origin;
 const urls=results.map(p=>'<url><loc>'+origin+'/sites/'+encodeURIComponent(p.id)+'</loc>'+(p.updated_at?'<lastmod>'+new Date(p.updated_at.replace(" ","T")+"Z").toISOString()+'</lastmod>':'')+'<changefreq>weekly</changefreq></url>').join("");
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls+'</urlset>';
 return new Response(xml,{headers:{"Content-Type":"application/xml; charset=utf-8","Cache-Control":"public, max-age=300"}});
}