const T={visitor:['VIS',14],business:['VIS',30],diplomatic:['VIS',180],work:['WRK',90],resident:['RES',90],citizen:['CIT',0]};
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const send=(code,body)=>Response.json(body,{status:code,headers:{'Cache-Control':'no-store'}});
const text=(v,max=600)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Fill in every field');return v.trim()};
const ua=base=>`DiscordBot (${base}, 1.0)`;

export default{async fetch(q,env){try{
 const baseUrl=new URL(env.BASE_URL);baseUrl.hostname=baseUrl.hostname.toLowerCase();const BASE=baseUrl.origin,DB=env.DB,u=new URL(q.url),p=u.pathname;
 const c=Object.fromEntries((q.headers.get('cookie')||'').split(';').map(x=>x.trim().split('=')));
 const cookie=(n,v,age)=>`${n}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
 const go=(to,set)=>new Response(null,{status:302,headers:{Location:to,'Set-Cookie':set}});
 const api=(path,token)=>fetch('https://discord.com/api/v10'+path,{headers:{Authorization:'Bearer '+token,'User-Agent':ua(BASE)}});

 if(p==='/login'){const state=hex(24);return go('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,response_type:'code',redirect_uri:BASE+'/callback',scope:'identify guilds.members.read',state}),cookie('state',state,600))}
 if(p==='/callback'){const code=u.searchParams.get('code');if(!code||!c.state||c.state!==u.searchParams.get('state'))return go(BASE+'/',cookie('state','',0));
  const t=await fetch('https://discord.com/api/v10/oauth2/token',{method:'POST',headers:{'User-Agent':ua(BASE)},body:new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code,redirect_uri:BASE+'/callback'})});
  if(!t.ok)throw Error('Discord sign-in failed');const{access_token:token}=await t.json();
  const me=await(await api('/users/@me',token)).json();if(!me.id)throw Error('Discord sign-in failed');
  const sid=hex(32);
  await DB.batch([DB.prepare('DELETE FROM sessions WHERE until<?').bind(Date.now()),
   DB.prepare('INSERT INTO sessions VALUES(?,?,?,?,0,0,?)').bind(sid,me.id,me.username,token,Date.now()+12*36e5)]);
  return go(BASE+'/',cookie('sid',sid,43200))}

 const s=await DB.prepare('SELECT * FROM sessions WHERE sid=? AND until>?').bind(c.sid||'',Date.now()).first();
 if(!s)return send(401,{error:'Sign in first'});
 if(q.method==='POST'&&q.headers.get('origin')!==new URL(BASE).origin)return send(403,{error:'Blocked'});
 // roles are re-read at most once a minute
 let admin=!!s.admin;
 if(Date.now()-s.checked>60000){const r=await api(`/users/@me/guilds/${env.GUILD_ID}/member`,s.token),roles=env.ADMIN_ROLE_IDS.split(',').map(x=>x.trim());
  admin=r.ok&&(await r.json()).roles.some(id=>roles.includes(id));
  await DB.prepare('UPDATE sessions SET admin=?,checked=? WHERE sid=?').bind(admin?1:0,Date.now(),s.sid).run()}

 if(p==='/api/me')return send(200,{id:s.id,name:s.name,admin});
 if(p==='/api/apps'&&q.method==='GET'){const all=u.searchParams.get('all')&&admin;
  const{results}=await(all?DB.prepare('SELECT data FROM apps'):DB.prepare('SELECT data FROM apps WHERE who=?').bind(s.id)).all();
  return send(200,results.map(x=>JSON.parse(x.data)))}
 if(q.method!=='POST')return send(404,{error:'Not found'});
 const raw=await q.text();if(raw.length>10000)throw Error('Too long');const b=JSON.parse(raw);

 if(p==='/api/apps'){if(!T[b.type])throw Error('Unknown type');
  const{n}=await DB.prepare("SELECT COUNT(*) AS n FROM apps WHERE who=? AND json_extract(data,'$.status') NOT IN ('Approved','Refused')").bind(s.id).first();
  if(n>=5)throw Error('You already have five open applications');
  const abc='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',code=`EE-${T[b.type][0]}-`+[...crypto.getRandomValues(new Uint8Array(6))].map(x=>abc[x%32]).join('');
  const a={code,who:s.id,discord:s.name,type:b.type,name:text(b.name,80),nation:text(b.nation,80),purpose:text(b.purpose),extra:text(b.extra),status:'Received',sent:Date.now(),history:[]};
  await DB.prepare('INSERT INTO apps VALUES(?,?,?)').bind(code,s.id,JSON.stringify(a)).run();return send(200,{code})}

 const row=await DB.prepare('SELECT data FROM apps WHERE code=?').bind(String(b.code)).first();
 if(!row)return send(404,{error:'No such application'});
 const a=JSON.parse(row.data);
 const save=()=>DB.prepare('UPDATE apps SET data=? WHERE code=?').bind(JSON.stringify(a),a.code).run();
 if(p==='/api/reply'){if(a.who!==s.id)return send(403,{error:'Not yours'});
  const review=a.status==='Refused'&&Date.now()<a.decidedAt+14*864e5;if(!review&&a.status!=='More information needed')throw Error('A reply is not open');
  a.reply=text(b.reply);a.status=review?'Review requested':'Received';a.replied=Date.now();a.history.push({at:a.replied,by:s.name,action:review?'Review requested':'Replied'});await save();return send(200,{})}
 if(p==='/api/decide'){if(!admin)return send(403,{error:'Officers only'});
  if(a.who===s.id)throw Error('You cannot decide your own application');
  if(a.status==='Review requested'&&a.decidedBy===s.id)throw Error('A different officer must decide a review');
  if(!['Approved','Refused','More information needed'].includes(b.status))throw Error('Unknown decision');
  const note=b.status==='Approved'?String(b.note||'').slice(0,600):text(b.note),days=T[a.type][1];
  Object.assign(a,{status:b.status,note,decidedAt:Date.now(),decidedBy:s.id,expires:b.status==='Approved'&&days?Date.now()+days*864e5:0});
  a.history.push({at:a.decidedAt,by:s.name,action:b.status});await save();return send(200,{})}
 return send(404,{error:'Not found'});
}catch(e){console.error(e);return send(400,{error:e.message})}}};
