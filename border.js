import{KINDS}from'./records.js';
const ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
const LABEL={passport:'Passport',visitor:'Visitor visa',business:'Business visa',diplomatic:'Diplomatic visa',work:'Work visa',resident:'Resident permit',citizen:'National identity card',driver:'Driver licence',boat:'Boat licence',air:'Air licence'};
const DOCS=['driver','boat','air'];

async function lookup(DB,raw){
 const full=String(raw||'').toUpperCase().trim();
 if(!full)throw Error('Type a document code');
 if(full.length>40)throw Error('That code is too long');
 const passport=full.endsWith('-P'),code=passport?full.slice(0,-2):full,now=Date.now();
 const row=await DB.prepare('SELECT data FROM apps WHERE code=?').bind(code).first();
 if(row){const a=JSON.parse(row.data),until=passport?(a.passportUntil||0):(a.expires||0),
  valid=a.status==='Approved'&&(passport?until>now:!until||until>now);
  return{full,code,type:passport?'passport':a.type,label:LABEL[passport?'passport':a.type]||'Document',name:a.name||'',status:a.status,until,valid,found:true}}
 const r=await DB.prepare('SELECT data FROM records WHERE code=?').bind(code).first();
 if(r){const x=JSON.parse(r.data);if(!DOCS.includes(x.kind))throw Error('This is not a travel document');
  return{full,code,type:x.kind,label:LABEL[x.kind],name:x.fields.title||'',status:x.status,lclass:x.fields.lclass||'',until:0,valid:x.status===KINDS[x.kind].good,found:true}}
 return{full,code,type:'',label:'Unknown document',name:'',status:'',until:0,valid:false,found:false};
}

export async function border({p,q,u,b,s,DB,cfg,has,king,send,log,env}){
 if(!king&&!has('border')&&!has('immigration'))return send(403,{error:'Border officers only'});
 if(!cfg.features.border)throw Error('Border checks are closed');
 await DB.prepare('CREATE TABLE IF NOT EXISTS travel(code TEXT PRIMARY KEY, doc TEXT, open INTEGER, data TEXT)').run();
 const hist=async doc=>{const{results}=await DB.prepare('SELECT data FROM travel WHERE doc=? ORDER BY rowid DESC LIMIT 10').bind(doc).all();return results.map(x=>JSON.parse(x.data))};

 if(q.method==='GET'){
  if(p==='/api/border/log'){const{results}=await DB.prepare('SELECT data,open FROM travel ORDER BY rowid DESC LIMIT 40').all();
   return send(200,results.map(x=>({...JSON.parse(x.data),open:!!x.open})))}
  if(p==='/api/border'){const raw=String(u.searchParams.get('code')||'').toUpperCase().trim();
   if(!raw)throw Error('Type a document or entry code');
   if(raw.startsWith('EE-ENT-')){const row=await DB.prepare('SELECT data,open FROM travel WHERE code=?').bind(raw).first();
    if(!row)return send(404,{error:'No such entry code'});
    const e=JSON.parse(row.data);return send(200,{entry:e,doc:null,open:row.open===1,history:await hist(e.doc)})}
   const doc=await lookup(DB,raw),row=await DB.prepare('SELECT data FROM travel WHERE doc=? AND open=1').bind(doc.full).first();
   return send(200,{doc,entry:row?JSON.parse(row.data):null,history:await hist(doc.full)})}
  return send(404,{error:'Not found'})}

 if(p==='/api/border/entry'){const doc=await lookup(DB,b.code);
  if(!doc.valid)throw Error(doc.found?'This document is not valid. Entry refused.':'Document not found. Entry refused.');
  const old=await DB.prepare('SELECT data FROM travel WHERE doc=? AND open=1').bind(doc.full).first();
  if(old)throw Error('This person is already inside. Open entry code: '+JSON.parse(old.data).code);
  let code;for(let i=0;i<5&&!code;i++){const c='EE-ENT-'+[...crypto.getRandomValues(new Uint8Array(6))].map(x=>ABC[x%32]).join('');
   if(!await DB.prepare('SELECT 1 FROM travel WHERE code=?').bind(c).first())code=c}
  if(!code)throw Error('Could not make an entry code. Try again.');
  const e={code,doc:doc.full,type:doc.type,label:doc.label,name:doc.name,at:Date.now(),by:s.name,exit:null};
  await DB.prepare('INSERT INTO travel VALUES(?,?,?,?)').bind(code,doc.full,1,JSON.stringify(e)).run();
  await log(env,s.name,`Border entry: ${doc.full} (${code})`);return send(200,{entry:e})}

 if(p==='/api/border/exit'){const full=String(b.code||'').toUpperCase().trim();
  if(!full)throw Error('Type an entry code or document code');
  const row=full.startsWith('EE-ENT-')?await DB.prepare('SELECT code,data FROM travel WHERE code=? AND open=1').bind(full).first():await DB.prepare('SELECT code,data FROM travel WHERE doc=? AND open=1').bind(full).first();
  if(!row)throw Error('No open entry for this code');
  const e=JSON.parse(row.data);e.exit={at:Date.now(),by:s.name};
  await DB.prepare('UPDATE travel SET open=0,data=? WHERE code=?').bind(JSON.stringify(e),e.code).run();
  await log(env,s.name,'Border exit: '+e.code);return send(200,{entry:e})}

 return send(404,{error:'Not found'});
}
