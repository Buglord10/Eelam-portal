import{sync}from'./bot.js';
const DAY=864e5,hex=()=>[...crypto.getRandomValues(new Uint8Array(12))].map(x=>x.toString(16).padStart(2,'0')).join('');
const CIT="FROM apps WHERE json_extract(data,'$.type')='citizen' AND json_extract(data,'$.status')='Approved'";
export async function election({p,q,s,DB,cfg,has,king,send,text,log,notify,env,BASE}){
 const officer=!!s&&(king||has('electoral')),all=async(sql,...v)=>(await DB.prepare(sql).bind(...v).all()).results,one=(sql,...v)=>DB.prepare(sql).bind(...v).first();
 const citizen=!!s&&!!await one(`SELECT 1 ${CIT} AND who=?`,s.id),electors=(await one(`SELECT COUNT(DISTINCT who) AS n ${CIT}`)).n;
 const save=d=>DB.prepare('INSERT OR REPLACE INTO docs VALUES(?,?,?)').bind(d.code,'election',JSON.stringify(d)).run();
 const list=async()=>(await all("SELECT data FROM docs WHERE kind='election'")).map(x=>JSON.parse(x.data)).sort((a,b)=>b.at-a.at);
 if(!cfg.features.elections)return send(200,{items:[]});
 if(q.method==='GET'){const items=await list();
  for(const d of items){d.candidates=await all('SELECT who AS id,name,value AS statement FROM marks WHERE code=? ORDER BY name',d.code);
   d.turnout=(await one('SELECT COUNT(*) AS n FROM voters WHERE code=?',d.code)).n;d.voted=!!s&&!!await one('SELECT 1 FROM voters WHERE code=? AND who=?',d.code,s.id);
   d.standing=d.candidates.some(c=>c.id===s?.id);if(d.status!=='Certified'&&!(officer&&d.status==='Counting'))delete d.result;if(!officer)delete d.challenges}
  return send(200,{items,officer,citizen,electors})}
 if(!s)return send(401,{error:'Sign in first'});
 if(q.headers.get('origin')!==new URL(BASE).origin)return send(403,{error:'Blocked'});
 const raw=await q.text();if(raw.length>5000)throw Error('Too long');const b=JSON.parse(raw),act=p.split('/').pop(),now=Date.now(),deny=()=>send(403,{error:'You do not have permission'});
 const announce=async(d,msg)=>{await log(env,s.name,d.code+': '+msg);await notify(cfg,'elections',d.title+': '+msg+' '+BASE)};
 if(act==='call'){if(!officer)return deny();
  if((await list()).some(d=>d.status!=='Certified'))throw Error('An election is already running');
  const days=['nominations','campaign','voting'].map(k=>{const n=Number(b[k]);if(!Number.isInteger(n)||n<0||n>30)throw Error('Each period is 0 to 30 days');return n});
  const d={code:'EE-ELE-'+hex().slice(0,6).toUpperCase(),title:text(b.title,100),at:now,since:now,status:'Nominations',days,seats:electors<30?5:electors<60?7:electors<100?9:11,challenges:[]};
  await save(d);await announce(d,'nominations are open');return send(200,{})}
 const row=await one("SELECT data FROM docs WHERE code=? AND kind='election'",String(b.code));if(!row)return send(404,{error:'Not found'});const d=JSON.parse(row.data);
 if(act==='stand'){if(d.status!=='Nominations'||!citizen)throw Error('Only citizens can stand while nominations are open');if(has('electoral'))throw Error('Electoral Commissioners may not stand');
  await DB.prepare('INSERT OR REPLACE INTO marks VALUES(?,?,?,?)').bind(d.code,s.id,s.name,text(b.statement,600)).run();return send(200,{})}
 if(act==='vote'){if(d.status!=='Voting'||!citizen)throw Error('Only citizens can vote while voting is open');
  const ids=(await all('SELECT who FROM marks WHERE code=?',d.code)).map(x=>x.who),choices=[...new Set(b.choices)].filter(x=>ids.includes(x));if(!choices.length)throw Error('Choose at least one candidate');
  if(await one('SELECT 1 FROM voters WHERE code=? AND who=?',d.code,s.id))throw Error('You have already voted');
  // the voter list and ballots are stored apart, with nothing linking them
  await DB.batch([DB.prepare('INSERT INTO voters VALUES(?,?)').bind(d.code,s.id),DB.prepare('INSERT INTO ballots VALUES(?,?,?)').bind(hex(),d.code,JSON.stringify(choices))]);return send(200,{})}
 if(act==='challenge'){if(d.status!=='Counting'||!citizen)throw Error('Challenges are only open to citizens during the count');
  if(d.challenges.some(c=>c.who===s.id))throw Error('You have already challenged');d.challenges.push({who:s.id,by:s.name,reason:text(b.reason,600)});await save(d);await log(env,s.name,d.code+': challenge lodged');return send(200,{})}
 if(!officer)return deny();
 if(act==='resolve'){const c=d.challenges[b.index];if(!c)throw Error('No such challenge');c.answer=text(b.answer,600);await save(d);await log(env,s.name,d.code+': challenge answered');return send(200,{})}
 if(act==='advance'){const i=['Nominations','Campaign','Voting'].indexOf(d.status);if(i<0)throw Error('Nothing to move on');
  if(now<d.since+d.days[i]*DAY)throw Error(`This period lasts ${d.days[i]} days`);
  const cands=await all('SELECT who,name FROM marks WHERE code=?',d.code);if(!cands.length)throw Error('There are no candidates yet');
  d.status=['Campaign','Voting','Counting'][i];d.since=now;
  if(d.status==='Counting'){const tally=Object.fromEntries(cands.map(c=>[c.who,0]));for(const x of await all('SELECT choices FROM ballots WHERE code=?',d.code))for(const id of JSON.parse(x.choices))tally[id]++;
   d.result=cands.map(c=>({id:c.who,name:c.name,votes:tally[c.who]})).sort((a,b)=>b.votes-a.votes);
   const cut=d.result[d.seats]?.votes,tied=cut!==undefined&&d.result[d.seats-1].votes===cut;
   d.result.forEach((r,n)=>r.outcome=tied&&r.votes===cut?'Tied':n<d.seats?'Elected':'Not elected')}
  await save(d);await announce(d,d.status==='Counting'?'voting has closed':d.status.toLowerCase()+' has begun');return send(200,{})}
 if(act==='certify'){if(d.status!=='Counting')throw Error('Not ready');if(d.challenges.some(c=>!c.answer))throw Error('Answer every challenge first');
  d.status='Certified';await save(d);
  const m=d.runoff?await one("SELECT v FROM settings WHERE k='mps'"):null,mps=[...(m?JSON.parse(m.v):[]),...d.result.filter(r=>r.outcome==='Elected').map(r=>r.id)];
  await DB.prepare("INSERT OR REPLACE INTO settings VALUES('mps',?)").bind(JSON.stringify(mps)).run();await sync(env,cfg).catch(()=>{});await announce(d,'result certified and sent to the King');return send(200,{})}
 if(act==='runoff'){const tied=(d.result||[]).filter(r=>r.outcome==='Tied');if(d.status!=='Certified'||!tied.length||d.ranoff)return deny();
  const n={code:'EE-ELE-'+hex().slice(0,6).toUpperCase(),title:d.title+' run-off',runoff:true,at:now,since:now,status:'Voting',days:[0,0,d.days[2]],seats:d.seats-d.result.filter(r=>r.outcome==='Elected').length,challenges:[]};
  d.ranoff=true;await save(d);await save(n);
  for(const t of tied)await DB.prepare('INSERT INTO marks SELECT ?,who,name,value FROM marks WHERE code=? AND who=?').bind(n.code,d.code,t.id).run();
  await announce(n,'run-off voting is open');return send(200,{})}
 return send(404,{error:'Not found'})}
