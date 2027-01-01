const encoder=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64=s=>Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")),c=>c.charCodeAt(0));
async function key(secret){return crypto.subtle.importKey("raw",encoder.encode(secret),"HMAC",{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);}
export async function issueSession(user,secret){const payload=b64(encoder.encode(JSON.stringify({sub:user.id,email:user.email,exp:Date.now()+7*86400000})));const sig=b64(await crypto.subtle.sign("HMAC",await key(secret),encoder.encode(payload)));return payload+"."+sig;}
export async function currentUser(request,env){try{const cookie=request.headers.get("Cookie")||"";const token=cookie.split(";").map(x=>x.trim()).find(x=>x.startsWith("nova_session="))?.slice(13);if(!token||!env.SESSION_SECRET)return null;const [payload,sig]=token.split(".");if(!payload||!sig||!await crypto.subtle.verify("HMAC",await key(env.SESSION_SECRET),unb64(sig),encoder.encode(payload)))return null;const data=JSON.parse(new TextDecoder().decode(unb64(payload)));if(data.exp<Date.now())return null;return await env.NOVA_DB.prepare("SELECT id,email,display_name,created_at FROM users WHERE id=?").bind(data.sub).first();}catch{return null;}}
export const cookie=(token,maxAge=604800)=>"nova_session="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+maxAge;
export const json=(data,status=200,headers={})=>{if(status&&typeof status==="object"){headers=status.headers||status;status=Number(status.status)||200;}return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store",...headers}});};
export async function body(request){try{return await request.json()}catch{return null}}
export async function hashPassword(password,salt){const material=await crypto.subtle.importKey("raw",encoder.encode(password),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:encoder.encode(salt),iterations:100000,hash:"SHA-256"},material,256);return b64(bits);}
export function id(){return crypto.randomUUID();}
