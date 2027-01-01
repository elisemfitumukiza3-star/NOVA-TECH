export async function onRequestGet({request}) {
 const origin=new URL(request.url).origin;
 return new Response("User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /build/\nSitemap: "+origin+"/sitemap.xml\n",{headers:{"Content-Type":"text/plain; charset=utf-8","Cache-Control":"public, max-age=3600"}});
}