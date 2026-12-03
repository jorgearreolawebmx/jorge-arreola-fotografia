const enc=new TextEncoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
async function key(secret){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);}
async function sign(value,secret){return b64(await crypto.subtle.sign('HMAC',await key(secret),enc.encode(value)));}
export async function issue(secret){const payload=b64(enc.encode(JSON.stringify({exp:Date.now()+8*60*60*1000,nonce:crypto.randomUUID()})));return payload+'.'+await sign(payload,secret);}
export async function valid(request,secret){const c=request.headers.get('Cookie')||'';const token=(c.match(/(?:^|;\s*)ja_admin=([^;]+)/)||[])[1];if(!token||!secret)return false;const [p,s]=token.split('.');if(!p||!s)return false;try{const sig=s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4);const bytes=Uint8Array.from(atob(sig),x=>x.charCodeAt(0));if(!await crypto.subtle.verify('HMAC',await key(secret),bytes,enc.encode(p)))return false;const payload=p.replace(/-/g,'+').replace(/_/g,'/');const data=JSON.parse(atob(payload+'='.repeat((4-payload.length%4)%4)));return data.exp>Date.now()}catch{return false}}
export function json(data,status=200){return new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})}
export function sameOrigin(request){const origin=request.headers.get('Origin');if(!origin)return false;try{return new URL(origin).host===new URL(request.url).host}catch{return false}}
