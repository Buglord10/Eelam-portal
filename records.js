export const KINDS={business:{prefix:'BUS',dept:'revenue',feature:'business',good:'Registered',statuses:['Registered','Refused','More information needed'],fields:['title','activity','place','owners']},
 permit:{prefix:'PER',dept:'planning',feature:'permits',good:'Approved',statuses:['Approved','Refused','More information needed'],fields:['title','ptype','heritage','place','size','detail']},
 report:{prefix:'POL',dept:'police',feature:'police',statuses:['Under investigation','Resolved','Closed, no action','More information needed'],fields:['title','place','detail']},
 driver:{prefix:'DRV',dept:'police',feature:'driver',good:'Approved',statuses:['Approved','Refused','More information needed'],fields:['title','lclass','place','detail']},
 boat:{prefix:'BOT',dept:'police',feature:'boat',good:'Approved',statuses:['Approved','Refused','More information needed'],fields:['title','lclass','place','detail']},
 air:{prefix:'AIR',dept:'planning',feature:'air',good:'Approved',statuses:['Approved','Refused','More information needed'],fields:['title','lclass','place','detail']}};
const reviewable=a=>['Refused','Closed, no action'].includes(a.status)&&Date.now()<a.decidedAt+14*864e5;

export async function records({p,q,u,b,s,DB,cfg,has,king,send,text,log,notify,env}){
 const can=k=>king||has(KINDS[k].dept);
 if(q.method==='GET'){const desk=u.searchParams.get('desk');
  const{results}=await(desk?DB.prepare('SELECT data FROM records'):DB.prepare('SELECT data FROM records WHERE who=?').bind(s.id)).all();
  return send(200,results.map(x=>JSON.parse(x.data)).filter(a=>!desk||can(a.kind)).sort((x,y)=>y.sent-x.sent))}
 if(p==='/api/records'){const k=KINDS[b.kind];if(!k||!cfg.features[k.feature])throw Error('This service is closed');
  const{n}=await DB.prepare("SELECT COUNT(*) AS n FROM records WHERE who=? AND kind=? AND json_extract(data,'$.status') IN ('Received','More information needed','Review requested')").bind(s.id,b.kind).first();
  if(n>=5)throw Error('You already have five of these waiting');
  const abc='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',code=`EE-${k.prefix}-`+[...crypto.getRandomValues(new Uint8Array(6))].map(x=>abc[x%32]).join('');
  const a={code,kind:b.kind,who:s.id,discord:s.name,status:'Received',sent:Date.now(),fields:Object.fromEntries(k.fields.map(f=>[f,text(b[f],f==='detail'?1500:200)])),history:[]};
  await DB.prepare('INSERT INTO records VALUES(?,?,?,?)').bind(code,b.kind,s.id,JSON.stringify(a)).run();await notify(cfg,'records','New '+b.kind+' submission: '+code);return send(200,{code})}
 const row=await DB.prepare('SELECT data FROM records WHERE code=?').bind(String(b.code)).first();if(!row)return send(404,{error:'Not found'});
 const a=JSON.parse(row.data),k=KINDS[a.kind],now=Date.now();
 const save=async action=>{a.history.push({at:now,by:s.name,action});await DB.prepare('UPDATE records SET data=? WHERE code=?').bind(JSON.stringify(a),a.code).run()};
 if(p==='/api/records/reply'){if(a.who!==s.id)return send(403,{error:'Not yours'});const review=reviewable(a);
  if(!review&&a.status!=='More information needed')throw Error('A reply is not open');
  a.reply=text(b.reply);a.status=review?'Review requested':'Received';await save(review?'Review requested':'Replied');return send(200,{})}
 if(p==='/api/records/decide'){if(!can(a.kind))return send(403,{error:'Not your department'});
  if(a.who===s.id&&!king)throw Error('You cannot decide your own submission');
  if(a.status==='Review requested'&&a.decidedBy===s.id&&!king)throw Error('A different officer must decide a review');
  if(a.fields.heritage==='Yes'&&b.status==='Approved'&&!king)throw Error('Work near Colombo Castle needs the King’s consent');
  if(!k.statuses.includes(b.status))throw Error('Unknown decision');
  const note=b.status===k.good?String(b.note||'').slice(0,600):text(b.note);
  Object.assign(a,{status:b.status,note,decidedAt:now,decidedBy:s.id});await save(b.status);
  await log(env,s.name,b.status+': '+a.code);await notify(cfg,'records',a.code+': '+b.status);return send(200,{})}
 return send(404,{error:'Not found'})}
