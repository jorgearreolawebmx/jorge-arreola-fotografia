import {valid,json,sameOrigin} from './_auth.js';
const seed=[['wedding','Bodas','bodas'],['fifteen','XV años','xv-anos'],['portraits','Retratos','retratos'],['lingerie','Lencería','lenceria'],['maternity','Maternidad','maternidad'],['babies','Bebés','bebes'],['advertising','Comercial','publicidad'],['gastronomy','Gastronomía','gastronomia'],['corporate','Corporativo','corporativo'],['muertos','Día de Muertos','dia-de-muertos']];
const validYT=u=>/^https?:\/\/(www\.)?(youtube\.com|youtu\.be)\//i.test(u||'');
export async function onRequest({request,env}) {
 if(!await valid(request,env.SESSION_SECRET))return json({error:'No autorizado'},401);
 if(!env.DB)return json({error:'D1 no está enlazada'},503);
 const method=request.method,url=new URL(request.url),path=url.pathname.split('/').pop();
 if(!['GET','HEAD'].includes(method)&&!sameOrigin(request))return json({error:'Origen no permitido'},403);
 try{
  if(path==='categories'){
   if(method==='GET'){let r=await env.DB.prepare('SELECT * FROM categories ORDER BY sort_order,id').all();if(!r.results.length){await env.DB.batch(seed.map(([id,name,slug],i)=>env.DB.prepare('INSERT OR IGNORE INTO categories(id,name,slug,sort_order,visible) VALUES(?,?,?,?,1)').bind(id,name,slug,i)));r=await env.DB.prepare('SELECT * FROM categories ORDER BY sort_order,id').all()}return json(r.results)}
   if(method==='POST'){const b=await request.json();if(!/^[a-z0-9-]{2,40}$/.test(b.id||'')||!b.name)return json({error:'Identificador y nombre válidos obligatorios'},400);await env.DB.prepare('INSERT INTO categories(id,name,slug,sort_order,visible) VALUES(?,?,?,?,1)').bind(b.id,b.name,b.id,Number.MAX_SAFE_INTEGER).run();return json({ok:true},201)}
   if(method==='PUT'){const b=await request.json();if(!b.id||!b.name)return json({error:'Datos incompletos'},400);await env.DB.prepare('UPDATE categories SET name=?,sort_order=?,visible=? WHERE id=?').bind(b.name,Number(b.sort_order)||0,b.visible?1:0,b.id).run();return json({ok:true})}
  }
  if(path==='subsections'){
   if(method==='GET'){const c=url.searchParams.get('category');if(!c)return json({error:'Categoría requerida'},400);return json((await env.DB.prepare('SELECT * FROM subsections WHERE category_id=? ORDER BY sort_order,name').bind(c).all()).results)}
   if(method==='POST'){const b=await request.json();if(!b.name||!b.category_id)return json({error:'Nombre y categoría obligatorios'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO subsections(id,category_id,name,drive_folder_id,sort_order,visible) VALUES(?,?,?,NULL,COALESCE((SELECT MAX(sort_order)+1 FROM subsections WHERE category_id=?),0),1)').bind(id,b.category_id,b.name,b.category_id).run();return json({id,ok:true},201)}
   if(method==='PUT'){const b=await request.json();if(!b.id)return json({error:'ID requerido'},400);await env.DB.prepare('UPDATE subsections SET name=COALESCE(?,name),drive_folder_id=?,sort_order=COALESCE(?,sort_order),visible=COALESCE(?,visible) WHERE id=?').bind(b.name||null,b.drive_folder_id||null,b.sort_order==null?null:Number(b.sort_order),b.visible==null?null:(b.visible?1:0),b.id).run();return json({ok:true})}
   if(method==='DELETE'){const id=url.searchParams.get('id');if(!id)return json({error:'ID requerido'},400);await env.DB.prepare('DELETE FROM subsections WHERE id=?').bind(id).run();return json({ok:true})}
  }
  if(path==='photos'){
   if(method==='GET'){const id=url.searchParams.get('subsection');if(!id)return json({error:'Subsección requerida'},400);return json((await env.DB.prepare('SELECT id,subsection_id,filename,thumbnail_reference AS thumbnail_url,alt_text,sort_order,crop_x,crop_y,zoom,visible FROM photos WHERE subsection_id=? ORDER BY sort_order,filename').bind(id).all()).results)}
   if(method==='PUT'){const b=await request.json();if(!b.id)return json({error:'ID requerido'},400);await env.DB.prepare('UPDATE photos SET alt_text=?,sort_order=?,crop_x=?,crop_y=?,zoom=?,visible=? WHERE id=?').bind(b.alt_text||'',Number(b.sort_order)||0,Math.max(0,Math.min(100,Number(b.crop_x)||50)),Math.max(0,Math.min(100,Number(b.crop_y)||50)),Math.max(1,Math.min(3,Number(b.zoom)||1)),b.visible?1:0,b.id).run();return json({ok:true})}
   if(method==='DELETE'){const id=url.searchParams.get('id');if(!id)return json({error:'ID requerido'},400);await env.DB.prepare('DELETE FROM photos WHERE id=?').bind(id).run();return json({ok:true,drive_file_deleted:false})}
  }
  if(path==='videos'){
   if(method==='GET')return json((await env.DB.prepare('SELECT * FROM videos ORDER BY sort_order,id').all()).results);
   if(method==='POST'){const b=await request.json();if(!b.title||!validYT(b.youtube_url))return json({error:'Título y URL válida de YouTube obligatorios'},400);const id=crypto.randomUUID();await env.DB.prepare('INSERT INTO videos(id,title,description,youtube_url,sort_order,visible) VALUES(?,?,?,?,COALESCE((SELECT MAX(sort_order)+1 FROM videos),0),1)').bind(id,b.title,b.description||'',b.youtube_url).run();return json({id,ok:true},201)}
   if(method==='PUT'){const b=await request.json();if(!b.id||!b.title||!validYT(b.youtube_url))return json({error:'Datos o URL de YouTube inválidos'},400);await env.DB.prepare('UPDATE videos SET title=?,description=?,youtube_url=?,sort_order=?,visible=? WHERE id=?').bind(b.title,b.description||'',b.youtube_url,Number(b.sort_order)||0,b.visible?1:0,b.id).run();return json({ok:true})}
   if(method==='DELETE'){const id=url.searchParams.get('id');if(!id)return json({error:'ID requerido'},400);await env.DB.prepare('DELETE FROM videos WHERE id=?').bind(id).run();return json({ok:true})}
  }
  return json({error:'Ruta no encontrada'},404);
 }catch(e){return json({error:'Error de base de datos: '+(e.message||'operación no completada')},500)}
}
