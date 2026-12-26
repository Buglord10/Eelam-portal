// Experience Eelam: places stored in D1, images in the FILES KV bucket
const MAXIMG=5*1024*1024,IDRE=/^t_[0-9a-f-]{36}\.(jpg|png|webp)$/,TYPE={jpg:'image/jpeg',png:'image/png',webp:'image/webp'};
const ready=new WeakMap();
const pick=r=>r&&{id:r.id,slug:r.slug,name:r.name,region:r.region||'',summary:r.summary||'',body:r.body||'',cover:r.cover||'',images:JSON.parse(r.images||'[]'),at:r.at,by:r.by};
const slugify=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60)||'place';
const SEEDS=[
 ['colombo-castle','Colombo Castle','Colombo','The national landmark at the heart of the capital.',"# Colombo Castle\n\nThe castle has watched over the capital for centuries. Its walls, towers and gardens are the symbol of the Kingdom of Eelam.\n\n## Visiting\n\n- Walk the outer walls and the main gate.\n- See the royal hall and the gardens.\n- Works near the castle need the King's consent.\n\n> Please keep the grounds clean for everyone."],
 ['waterfront-and-marina','Waterfront and Marina','Colombo','Planned promenade, lighthouse and hotel.',"# Waterfront and Marina\n\nThe planned waterfront brings together a long promenade, a lighthouse and a hotel by the sea.\n\n## What is planned\n\n- A walking promenade along the coast.\n- A lighthouse open to visitors.\n- A hotel with rooms facing the harbour.\n\nAsk at the Planning desk for land and building rules near the waterfront."],
 ['national-museum-and-gallery','National Museum and Gallery','Colombo','Planned home of the nation\u2019s story.',"# National Museum and Gallery\n\nThe planned museum and gallery will hold the story of Eelam: its people, its crafts and its art.\n\n## What will be inside\n\n- Rooms on the island's early history.\n- A gallery for Eelam artists.\n- A space for school visits and talks."],
 ['national-stadium','National Stadium','Colombo','Planned venue for the National Games.',"# National Stadium\n\nThe planned stadium will host the National Games and other large events.\n\n## What is planned\n\n- A main field and stands for a full crowd.\n- Training grounds for local clubs.\n- Space for community sport on open days."],
];
function ensure(DB){
 if(!ready.has(DB))ready.set(DB,(async()=>{
  const had=await DB.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='sites'").first();
  await DB.prepare('CREATE TABLE IF NOT EXISTS sites(id INTEGER PRIMARY KEY AUTOINCREMENT, slug TEXT UNIQUE, name TEXT, region TEXT, summary TEXT, body TEXT, cover TEXT, images TEXT, at INTEGER, by TEXT)').run();
  const seeded=had&&await DB.prepare("SELECT seq FROM sqlite_sequence WHERE name='sites'").first();
  if(!seeded){const now=Date.now();for(let i=0;i<SEEDS.length;i++){const[s,name,region,summary,body]=SEEDS[i];
   await DB.prepare('INSERT OR IGNORE INTO sites(slug,name,region,summary,body,cover,images,at,by) VALUES(?,?,?,?,?,?,?,?,?)').bind(s,name,region,summary,body,'','[]',now-i,'Eelam Government').run()}}
 })().catch(e=>{ready.delete(DB);throw e}));
 return ready.get(DB);
}
async function rmImages(env,ids){for(const id of ids)if(IDRE.test(id))await env.FILES.delete(id).catch(()=>{})}

export async function tourismList({u,DB,cfg,send}){
 if(!cfg.features.tourism)return send(200,{sites:[],closed:true});
 await ensure(DB);
 const slug=u.searchParams.get('slug');
 if(slug){const row=await DB.prepare('SELECT * FROM sites WHERE slug=?').bind(slug).first();if(!row)return send(404,{error:'Place not found'});return send(200,{site:pick(row)})}
 const{results}=await DB.prepare('SELECT * FROM sites ORDER BY at DESC, id DESC').all();
 return send(200,{sites:results.map(r=>{const s=pick(r);return{id:s.id,slug:s.slug,name:s.name,region:s.region,summary:s.summary,cover:s.cover,at:s.at}})});
}

export async function tourismImage(env,id,send){
 if(!IDRE.test(id))return new Response('Image not found',{status:404});
 const{value,metadata}=await env.FILES.getWithMetadata(id,{type:'stream'});
 if(!value)return new Response('Image not found',{status:404});
 const ext=id.split('.').pop();
 return new Response(value,{headers:{'Content-Type':TYPE[ext]||'application/octet-stream','Cache-Control':'public, max-age=31536000, immutable','X-Content-Type-Options':'nosniff','Content-Disposition':`inline; filename="${(metadata&&metadata.name)||id}"`}});
}

export async function tourismPost({p,q,u,env,s,DB,cfg,king,manage,send,log}){
 if(p==='/api/tourism/image'){
  if(!king&&!manage)return send(403,{error:'Only the King can add images'});
  if(!cfg.features.tourism)return send(403,{error:'Tourism is closed'});
  if(Number(q.headers.get('content-length'))>MAXIMG)throw Error('Images can be up to 5 MB each');
  const data=await q.arrayBuffer(),b=new Uint8Array(data),hdr=String.fromCharCode(...b.slice(0,12));
  if(b.byteLength>MAXIMG)throw Error('Images can be up to 5 MB each');
  let ext;
  if(b[0]===0xff&&b[1]===0xd8&&b[2]===0xff)ext='jpg';
  else if(b[0]===0x89&&b[1]===0x50&&b[2]===0x4e&&b[3]===0x47)ext='png';
  else if(hdr.startsWith('RIFF')&&hdr.slice(8,12)==='WEBP')ext='webp';
  else throw Error('Use a JPEG, PNG or WebP image');
  const name=String(u.searchParams.get('name')||'image').replace(/[^\w .()-]/g,'_').slice(-80)||'image';
  const id='t_'+crypto.randomUUID()+'.'+ext;
  await env.FILES.put(id,data,{metadata:{name,ext,site:1,at:Date.now()}});
  return send(200,{id});
 }
 if(!king&&!manage)return send(403,{error:'Only the King can edit places'});
 if(!cfg.features.tourism)return send(403,{error:'Tourism is closed'});
 if(q.method!=='POST')return send(404,{error:'Not found'});
 const raw=await q.text();
 if(raw.length>40000)throw Error('That is too long');
 const b=JSON.parse(raw);
 await ensure(DB);
 if(p==='/api/tourism/save'){
  const str=(v,label,max)=>{if(typeof v!=='string'&&v!=null)throw Error('Check '+label);const t=String(v??'').trim();if(!t)throw Error('Fill in '+label);if(t.length>max)throw Error(label+' is too long ('+max+' characters)');return t};
  const name=str(b.name,'a name',120),summary=str(b.summary,'a summary',200),body=str(b.body,'a description',6000);
  const reg=String(b.region??'').trim();if(reg.length>60)throw Error('Region is too long (60 characters)');
  const cover=String(b.cover||'').trim();if(cover&&!IDRE.test(cover))throw Error('Check the cover image');
  if(b.images!=null&&!Array.isArray(b.images))throw Error('Check the gallery images');
  if((b.images||[]).length>12)throw Error('Up to 12 gallery images');
  const images=[...new Set((b.images||[]).map(x=>String(x).trim()))];if(images.some(x=>!IDRE.test(x)))throw Error('Check the gallery images');
  const old=b.id?await DB.prepare('SELECT * FROM sites WHERE id=?').bind(Number(b.id)).first():null;
  if(b.id&&!old)return send(404,{error:'Place not found'});
  if(old){
   const kept=new Set([cover,...images].filter(Boolean)),was=[old.cover,...JSON.parse(old.images||'[]')].filter(Boolean);
   await DB.prepare('UPDATE sites SET name=?,region=?,summary=?,body=?,cover=?,images=?,at=?,by=? WHERE id=?').bind(name,reg,summary,body,cover,JSON.stringify(images),Date.now(),s.name,old.id).run();
   await rmImages(env,was.filter(x=>!kept.has(x)));
   await log(env,s.name,'Edited place: '+name);
   return send(200,{id:old.id,slug:old.slug});
  }
  const base=slugify(name);let slug=base;
  for(let i=2;await DB.prepare('SELECT id FROM sites WHERE slug=?').bind(slug).first();i++)slug=base+'-'+i;
  const{meta}=await DB.prepare('INSERT INTO sites(slug,name,region,summary,body,cover,images,at,by) VALUES(?,?,?,?,?,?,?,?,?)').bind(slug,name,reg,summary,body,cover,JSON.stringify(images),Date.now(),s.name).run();
  await log(env,s.name,'Added place: '+name);
  return send(200,{id:meta.last_row_id,slug});
 }
 if(p==='/api/tourism/delete'){
  const row=await DB.prepare('SELECT * FROM sites WHERE id=?').bind(Number(b.id)).first();if(!row)return send(404,{error:'Place not found'});
  await DB.prepare('DELETE FROM sites WHERE id=?').bind(row.id).run();
  await rmImages(env,[row.cover,...JSON.parse(row.images||'[]')]);
  await log(env,s.name,'Deleted place: '+row.name);
  return send(200,{});
 }
 return send(404,{error:'Not found'});
}
