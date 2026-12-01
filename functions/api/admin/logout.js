import {sameOrigin} from './_auth.js';
export async function onRequestPost({request}){if(!sameOrigin(request))return new Response('Forbidden',{status:403});return new Response(JSON.stringify({ok:true}),{headers:{'content-type':'application/json','cache-control':'no-store','set-cookie':'ja_admin=; HttpOnly; Secure; SameSite=Strict; Path=/api/admin; Max-Age=0'}})}
