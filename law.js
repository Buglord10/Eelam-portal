import{attachment}from'./files.js';
const DAY=864e5,rand=p=>`EE-${p}-`+[...crypto.getRandomValues(new Uint8Array(6))].map(x=>'23456789ABCDEFGHJKLMNPQRSTUVWXYZ'[x%32]).join('');
export async function law({p,q,u,s,DB,cfg,has,king,send,text,log,notify,env,BASE}){
 const member=!!s&&has('parliament'),all=async(sql,...v)=>(await DB.prepare(sql).bind(...v).all()).results,one=(sql,...v)=>DB.prepare(sql).bind(...v).first();
 const citizenSql="FROM apps WHERE json_extract(data,'$.type')='citizen' AND json_extract(data,'$.status')='Approved'";
 const citizen=!!s&&!!await one(`SELECT 1 ${citizenSql} AND who=?`,s.id);
 const need=Math.max(1,Math.ceil((await one(`SELECT COUNT(DISTINCT who) AS n ${citizenSql}`)).n/5));
 const on=k=>k==='bill'?cfg.features.parliament:k==='petition'?cfg.features.petitions:k==='law';
 if(q.method==='GET'){const kind=u.searchParams.get('kind');if(!on(kind))return send(200,{items:[]});
  const items=(await all('SELECT data FROM docs WHERE kind=?',kind)).map(x=>JSON.parse(x.data)).sort((a,b)=>b.at-a.at);
  for(const d of items){if(kind==='law')continue;const marks=await all('SELECT who,name,value FROM marks WHERE code=?',d.code);
   d.mine=marks.find(m=>m.who===s?.id)?.value;
   if(kind==='bill'){d.votes=marks.map(m=>({name:m.name,value:m.value}));d.talk=await all('SELECT name,body,at FROM talk WHERE code=? ORDER BY at',d.code)}else d.count=marks.length;delete d.who}
  return send(200,{items,member,king,citizen,need})}
 if(!s)return send(401,{error:'Sign in first'});
 if(q.headers.get('origin')!==new URL(BASE).origin)return send(403,{error:'Blocked'});
 const raw=await q.text();if(raw.length>12000)throw Error('Too long');const b=JSON.parse(raw),now=Date.now(),act=p.split('/').pop(),deny=()=>send(403,{error:'You do not have permission'});
 const save=d=>DB.prepare('INSERT OR REPLACE INTO docs VALUES(?,?,?)').bind(d.code,d.kind,JSON.stringify(d)).run();
 const enact=async(type,title,body,at)=>{const year=new Date().getFullYear(),n=(await one("SELECT COUNT(*) AS n FROM docs WHERE kind='law' AND json_extract(data,'$.type')=?",type)).n+1;
  await save({code:rand('LAW'),kind:'law',type,number:`${type} ${n} of ${year}`,title,body,...at,at:now})};
 if(act==='new'){if(!on(b.kind))throw Error('This is closed');const title=text(b.title,150),at=b.kind==='petition'?{}:await attachment(env,b),body=at.file||at.link?String(b.body||'').slice(0,6000):text(b.body,6000);
  if(b.kind==='law'){if(!king)return deny();await enact('Decree',title,body,at);await log(env,s.name,'Royal Decree: '+title);await notify(cfg,'parliament','New Royal Decree: '+title);return send(200,{})}
  if(b.kind==='bill'){if(!member&&!king)return deny()}else{if(!citizen)throw Error('Only citizens can start a petition');
   if((await one("SELECT COUNT(*) AS n FROM docs WHERE kind='petition' AND json_extract(data,'$.who')=? AND json_extract(data,'$.status')!='Answered'",s.id)).n>=2)throw Error('You already have two open petitions')}
  const d={code:rand(b.kind==='bill'?'BIL':'PET'),kind:b.kind,title,body,...at,by:s.name,who:s.id,at:now,since:now,status:b.kind==='bill'?'First reading':'Open'};
  await save(d);await notify(cfg,'parliament',(b.kind==='bill'?'New Bill: ':'New petition: ')+title);return send(200,{})}
 const row=await one('SELECT data FROM docs WHERE code=?',String(b.code));if(!row)return send(404,{error:'Not found'});const d=JSON.parse(row.data);if(!on(d.kind))throw Error('This is closed');
 const move=async status=>{d.status=status;d.since=now;await save(d);await log(env,s.name,d.code+': '+status);await notify(cfg,'parliament',d.title+': '+status)};
 if(act==='comment'){if(d.kind!=='bill'||!['First reading','Debate'].includes(d.status))throw Error('Comments are closed');if(!member&&!citizen&&!king)throw Error('Only citizens and Members can comment');
  if((await one('SELECT COUNT(*) AS n FROM talk WHERE code=? AND who=?',d.code,s.id)).n>=20)throw Error('Comment limit reached');
  await DB.prepare('INSERT INTO talk(code,who,name,body,at) VALUES(?,?,?,?,?)').bind(d.code,s.id,s.name,text(b.body,1000),now).run();return send(200,{})}
 if(act==='advance'){if(d.kind!=='bill'||!member&&!king)return deny();
  if(d.status==='First reading'){if(now<d.since+cfg.commentDays*DAY)throw Error(`The comment period lasts ${cfg.commentDays} days`);await move('Debate')}
  else if(d.status==='Debate'){await DB.prepare('DELETE FROM marks WHERE code=?').bind(d.code).run();await move('Voting')}
  else if(d.status==='Voting'){if(now<d.since+cfg.voteHours*36e5)throw Error(`Voting stays open for ${cfg.voteHours} hours`);
   const v=await all('SELECT value FROM marks WHERE code=?',d.code),yes=v.filter(x=>x.value==='Yes').length,no=v.filter(x=>x.value==='No').length;
   if(v.length<cfg.quorum)throw Error(`Quorum is ${cfg.quorum} Members`);await move(yes>no?'Awaiting royal approval':'Rejected')}
  else throw Error('Nothing to move on');return send(200,{})}
 if(act==='amend'){if(d.status!=='Debate'||!member)return deny();const next=await attachment(env,b);Object.assign(d,next);d.body=d.file||d.link?String(b.body||'').slice(0,6000):text(b.body,6000);await save(d);await log(env,s.name,d.code+': amended');return send(200,{})}
 if(act==='vote'){if(d.status!=='Voting'||!member)return deny();if(!['Yes','No','Abstain'].includes(b.value))throw Error('Choose a vote');
  await DB.prepare('INSERT OR REPLACE INTO marks VALUES(?,?,?,?)').bind(d.code,s.id,s.name,b.value).run();return send(200,{})}
 if(act==='royal'){if(!king||d.status!=='Awaiting royal approval')return deny();
  if(b.decision==='Approve'){await enact('Act',d.title,d.body,{...(d.file&&{file:d.file,name:d.name}),...(d.link&&{link:d.link})});await move('Enacted')}
  else if(['Return','Decline'].includes(b.decision)){d.note=text(b.note,1000);await move(b.decision==='Return'?'Debate':'Declined')}else throw Error('Unknown decision');return send(200,{})}
 if(act==='sign'){if(d.kind!=='petition'||!citizen||d.status==='Answered')throw Error('Only citizens can sign open petitions');
  await DB.prepare('INSERT OR REPLACE INTO marks VALUES(?,?,?,?)').bind(d.code,s.id,s.name,'Signed').run();
  if(d.status==='Open'&&(await one('SELECT COUNT(*) AS n FROM marks WHERE code=?',d.code)).n>=need)await move('Before Parliament');return send(200,{})}
 if(act==='respond'){if(d.kind!=='petition'||d.status!=='Before Parliament'||!member&&!king)return deny();d.note=text(b.note,2000);await move('Answered');return send(200,{})}
 return send(404,{error:'Not found'})}
