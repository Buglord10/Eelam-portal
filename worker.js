import{records,KINDS}from'./records.js';
import{border}from'./border.js';
import{law}from'./law.js';
import{election}from'./election.js';
import{bot,sync}from'./bot.js';
import{upload,download,attachment}from'./files.js';
import{tourismList,tourismImage,tourismPost}from'./tourism.js';
import{stats}from'./stats.js';
const T={visitor:['VIS',14],business:['VIS',30],diplomatic:['VIS',180],work:['WRK',90],resident:['RES',90],citizen:['CIT',0]};
const hex=n=>[...crypto.getRandomValues(new Uint8Array(n))].map(x=>x.toString(16).padStart(2,'0')).join('');
const send=(code,body)=>Response.json(body,{status:code,headers:{'Cache-Control':'no-store'}});
const text=(v,max=600)=>{if(typeof v!=='string'||!v.trim()||v.length>max)throw Error('Fill in every field');return v.trim()};
const ua=base=>`DiscordBot (${base}, 1.0)`;

const DEPTS=['citizen','resident','king','immigration','border','revenue','planning','police','electoral','parliament'],FEATURES=['applications','idcards','news','tourism','business','permits','police','driver','boat','air','border','parliament','petitions','elections'];
const HOOKS=['news','applications','parliament','elections','records'],HOOK_NAMES={news:'News and announcements',applications:'Applications',parliament:'Parliament, Bills and petitions',elections:'Elections',records:'Business, permits and licences'},HOOK_RE=/^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api(?:\/v\d+)?\/webhooks\/\d+\/[\w-]+\/?(?:\?.*)?$/i;
async function config(env){const{results}=await env.DB.prepare('SELECT k,v FROM settings').all(),s=Object.fromEntries(results.map(x=>[x.k,JSON.parse(x.v)]));
 const webhooks=Object.fromEntries(HOOKS.map(k=>[k,s.webhooks?.[k]||s.webhook||'']));
 return{guild:s.guild||env.GUILD_ID,roles:{immigration:env.ADMIN_ROLE_IDS||'',...s.roles},features:{applications:true,idcards:true,news:true,tourism:true,business:true,permits:true,police:true,driver:true,boat:true,air:true,border:true,parliament:true,petitions:true,elections:true,...s.features},webhooks,quorum:3,commentDays:5,voteHours:24,...s.rules}}
const notify=(cfg,section,content)=>{const url=cfg.webhooks[section];return url?fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({content,allowed_mentions:{parse:[]}})}).catch(()=>{}):null};
const log=(env,who,action)=>env.DB.prepare('INSERT INTO audit(at,who,action) VALUES(?,?,?)').bind(Date.now(),who,action).run();
const manages=async(api,token,guild)=>{const r=await api('/users/@me/guilds',token);if(!r.ok)return false;const g=(await r.json()).find(x=>x.id===guild);return!!g&&(g.owner||(BigInt(g.permissions)&8n)===8n)};

export default{async scheduled(e,env,ctx){ctx.waitUntil(config(env).then(cfg=>sync(env,cfg)))},
async fetch(q,env){try{
 const baseUrl=new URL(env.BASE_URL);baseUrl.hostname=baseUrl.hostname.toLowerCase();const BASE=baseUrl.origin,DB=env.DB,u=new URL(q.url),p=u.pathname;
 const c=Object.fromEntries((q.headers.get('cookie')||'').split(';').map(x=>x.trim().split('=')));
 const cookie=(n,v,age)=>`${n}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
 const go=(to,set)=>new Response(null,{status:302,headers:{Location:to,'Set-Cookie':set}});
 const api=(path,token)=>fetch('https://discord.com/api/v10'+path,{headers:{Authorization:'Bearer '+token,'User-Agent':ua(BASE)}});

 if(p==='/login'){const state=hex(24);return go('https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,response_type:'code',redirect_uri:BASE+'/callback',scope:'identify guilds guilds.members.read',state}),cookie('state',state,600))}
 if(p==='/callback'){const code=u.searchParams.get('code');if(!code||!c.state||c.state!==u.searchParams.get('state'))return go(BASE+'/',cookie('state','',0));
  const t=await fetch('https://discord.com/api/v10/oauth2/token',{method:'POST',headers:{'User-Agent':ua(BASE)},body:new URLSearchParams({client_id:env.DISCORD_CLIENT_ID,client_secret:env.DISCORD_CLIENT_SECRET,grant_type:'authorization_code',code,redirect_uri:BASE+'/callback'})});
  if(!t.ok)throw Error('Discord sign-in failed');const{access_token:token}=await t.json();
  const me=await(await api('/users/@me',token)).json();if(!me.id)throw Error('Discord sign-in failed');
  const sid=hex(32);
  await DB.batch([DB.prepare('DELETE FROM logins WHERE until<?').bind(Date.now()),
   DB.prepare('INSERT INTO logins VALUES(?,?,?,?,\'[]\',0,0,?)').bind(sid,me.id,me.username,token,Date.now()+12*36e5)]);
  return go(BASE+'/',cookie('sid',sid,43200))}

 if(p.startsWith('/api/file/'))return await download(env,p.slice(10));
 if(p.startsWith('/api/tourism/image/'))return await tourismImage(env,p.slice(19),send);
 const cfg=await config(env);
 const s=await DB.prepare('SELECT * FROM logins WHERE sid=? AND until>?').bind(c.sid||'',Date.now()).first();
 if(s&&Date.now()-s.checked>60000){const r=await api(`/users/@me/guilds/${cfg.guild}/member`,s.token);
  s.roles=JSON.stringify(r.ok?(await r.json()).roles:[]);s.manage=await manages(api,s.token,cfg.guild)?1:0;
  await DB.prepare('UPDATE logins SET roles=?,manage=?,checked=? WHERE sid=?').bind(s.roles,s.manage,Date.now(),s.sid).run()}
 const has=d=>!!s&&JSON.parse(s.roles).some(id=>(cfg.roles[d]||'').split(',').map(x=>x.trim()).includes(id));
 const king=has('king'),admin=king||has('immigration'),manage=king||(!!s&&!!s.manage);

 if(p==='/api/tourism'&&q.method==='GET')return await tourismList({u,DB,cfg,send});
 if(p==='/api/public'){const news=cfg.features.news?(await DB.prepare('SELECT news.*,f.file,f.name,f.link FROM news LEFT JOIN newsfiles f ON f.news=news.id ORDER BY at DESC LIMIT 20').all()).results:[];return send(200,{news,features:cfg.features})}
 if(p==='/api/stats'&&q.method==='GET')return await stats({DB,send});
 if(p==='/api/wallet'||p.startsWith('/api/wallet/'))return send(404,{error:'Not found'});
 if(p==='/api/check'){const full=String(u.searchParams.get('code')).toUpperCase().trim(),passport=full.endsWith('-P'),code=passport?full.slice(0,-2):full;
  const row=await DB.prepare('SELECT data FROM apps WHERE code=?').bind(code).first(),a=row&&JSON.parse(row.data);
  const until=a&&(passport?a.passportUntil:a.expires),valid=!!a&&a.status==='Approved'&&(passport?until>Date.now():!until||until>Date.now());
  const r=!a&&await DB.prepare('SELECT data FROM records WHERE code=?').bind(code).first(),x=r&&JSON.parse(r.data);
  if(x&&x.kind!=='report'){const ok=x.status===KINDS[x.kind].good;return send(200,{code:full,valid:ok,...(ok&&{type:x.kind})})}
  return send(200,{code:full,valid,...(valid&&{type:passport?'passport':a.type}),...(a&&admin&&{name:a.name,status:a.status,until})})}
 if(p==='/api/election'||p.startsWith('/api/election/'))return await election({p,q,s,DB,cfg,has,king,send,text,log,notify,env,BASE});
 if(p==='/api/law'||p.startsWith('/api/law/'))return await law({p,q,u,s,DB,cfg,has,king,send,text,log,notify,env,BASE});
 if(!s)return send(401,{error:'Sign in first'});
 if(q.method==='POST'&&q.headers.get('origin')!==new URL(BASE).origin)return send(403,{error:'Blocked'});
 if(p.startsWith('/api/tourism/'))return await tourismPost({p,q,u,env,s,DB,cfg,king,manage,send,log});

 if(p==='/api/me'){let mc=null;try{const f=await DB.prepare('SELECT name,edition FROM faces WHERE who=?').bind(s.id).first();if(f)mc={name:f.name,edition:f.edition}}catch{}return send(200,{id:s.id,name:s.name,admin,king,manage,border:!!(king||has('border')||has('immigration')),desks:['revenue','planning','police'].filter(d=>king||has(d)),mc})}
 if(p==='/api/mc/face'&&q.method==='GET'){const f=await DB.prepare('SELECT name,edition FROM faces WHERE who=?').bind(s.id).first().catch(()=>null);if(!f)return send(404,{error:'No photo'});
  const r=await fetch('https://api.mcheads.org/head/'+encodeURIComponent((f.edition==='bedrock'?'.':'')+f.name)+'/256'),ct=r.headers.get('content-type')||'';
  if(!r.ok||!ct.startsWith('image/'))return send(502,{error:'The photo service did not answer. Try again.'});
  return new Response(r.body,{headers:{'Content-Type':ct,'Cache-Control':'private, max-age=3600'}})}
 if(p==='/api/audit'){if(!manage&&!king)return send(403,{error:'Not allowed'});return send(200,(await DB.prepare('SELECT * FROM audit ORDER BY id DESC LIMIT 200').all()).results)}
 if(p==='/api/settings'&&q.method==='GET'){if(!manage)return send(403,{error:'Server administrators only'});return send(200,{...cfg,webhooks:Object.fromEntries(HOOKS.map(k=>[k,!!cfg.webhooks[k]]))})}
 if(p==='/api/apps'&&q.method==='GET'){const all=u.searchParams.get('all')&&admin;
  const{results}=await(all?DB.prepare('SELECT data FROM apps'):DB.prepare('SELECT data FROM apps WHERE who=?').bind(s.id)).all();
  return send(200,results.map(x=>JSON.parse(x.data)))}
 if(q.method==='GET'&&p==='/api/records')return records({p,q,u,s,DB,cfg,has,king,send});
 if(q.method==='GET'&&(p==='/api/border'||p==='/api/border/log'))return border({p,q,u,s,DB,cfg,has,king,send});
 if(q.method!=='POST')return send(404,{error:'Not found'});
 if(p==='/api/upload'){if(!king&&!manage&&!has('parliament'))return send(403,{error:'You cannot upload files'});return await upload({q,u,env,send})}
 const raw=await q.text();if(raw.length>10000)throw Error('Too long');const b=JSON.parse(raw);
 if(p==='/api/mc'){const edition=b.edition==='bedrock'?'bedrock':'java',name=String(b.name||'').trim();
  if(!(edition==='bedrock'?/^[A-Za-z0-9_ ]{1,20}$/:/^[A-Za-z0-9_]{1,16}$/).test(name))throw Error(edition==='bedrock'?'Check the Xbox gamertag':'Check the Java name');
  await DB.prepare('CREATE TABLE IF NOT EXISTS faces(who TEXT PRIMARY KEY,name TEXT,edition TEXT,at INTEGER)').run();
  await DB.prepare('INSERT OR REPLACE INTO faces VALUES(?,?,?,?)').bind(s.id,name,edition,Date.now()).run();await log(env,s.name,'Changed the player photo');return send(200,{name,edition})}
 const put=(k,v)=>DB.prepare('INSERT OR REPLACE INTO settings VALUES(?,?)').bind(k,JSON.stringify(v)).run();
 if(p.startsWith('/api/bot/'))return await bot({p,b,s,DB,env,cfg,king,manage,send,log});
 if(p.startsWith('/api/records'))return await records({p,q,u,b,s,DB,cfg,has,king,send,text,log,notify,env});
 if(p.startsWith('/api/border/'))return await border({p,q,u,b,s,DB,cfg,has,king,send,log,env});
 if(p==='/api/settings'){if(!manage)return send(403,{error:'Server administrators only'});
  const guild=String(b.guild).trim();if(!/^\d{15,22}$/.test(guild))throw Error('Server ID should be a long number');
  if(guild!==cfg.guild&&!await manages(api,s.token,guild))throw Error('You must be an administrator of the new server');
  const roles={};for(const d of DEPTS){roles[d]=String(b.roles[d]||'').replace(/\s/g,'');if(!/^(\d{15,22}(,\d{15,22})*)?$/.test(roles[d]))throw Error('Check the role IDs for '+d)}
  const clear=Array.isArray(b.clearWebhooks)?b.clearWebhooks:[],hooks={};for(const k of HOOKS){const v=String(b.webhooks?.[k]||'').trim();
   if(b.removeWebhooks||clear.includes(k)){hooks[k]='';continue}
   if(v){if(!HOOK_RE.test(v))throw Error('Check the webhook address for '+HOOK_NAMES[k]);hooks[k]=v.replace(/\/?(?:\?.*)?$/,'')}else hooks[k]=cfg.webhooks[k]||''}
  const rules={};for(const[k,min,max]of[['quorum',1,50],['commentDays',0,30],['voteHours',0,168]]){const n=Number(b.rules?.[k]);if(!Number.isInteger(n)||n<min||n>max)throw Error(`Check ${k}: ${min} to ${max}`);rules[k]=n}
  await put('rules',rules);await put('guild',guild);await put('roles',roles);await put('features',Object.fromEntries(FEATURES.map(f=>[f,!!b.features[f]])));await put('webhooks',hooks);await DB.prepare("DELETE FROM settings WHERE k='webhook'").run();
  await DB.prepare('UPDATE logins SET checked=0').run();await log(env,s.name,'Changed settings');return send(200,{})}
 if(p==='/api/test'){if(!manage)return send(403,{error:'Server administrators only'});const sent=await Promise.all(HOOKS.map(k=>notify(cfg,k,'Test message from the Eelam government website ('+k+').')));if(!sent.some(r=>r&&r.ok))throw Error('No message sent. Save a webhook first.');return send(200,{})}
 if(p==='/api/news'){if(!king&&!manage)return send(403,{error:'Not allowed'});const title=text(b.title,120);
  const at=await attachment(env,b),body=at.file||at.link?String(b.body||'').slice(0,3000):text(b.body,3000);
  const{meta}=await DB.prepare('INSERT INTO news(title,body,at) VALUES(?,?,?)').bind(title,body,Date.now()).run();
  if(at.file||at.link)await DB.prepare('INSERT OR REPLACE INTO newsfiles VALUES(?,?,?,?)').bind(meta.last_row_id,at.file||null,at.name||null,at.link||null).run();await log(env,s.name,'Published news: '+title);await notify(cfg,'news','Government news: '+title+' '+BASE);return send(200,{})}

 if(p==='/api/apps'){if(!cfg.features.applications)throw Error('Applications are closed');if(!T[b.type])throw Error('Unknown type');
  const{n}=await DB.prepare("SELECT COUNT(*) AS n FROM apps WHERE who=? AND json_extract(data,'$.status') NOT IN ('Approved','Refused')").bind(s.id).first();
  if(n>=5)throw Error('You already have five open applications');
  const abc='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',code=`EE-${T[b.type][0]}-`+[...crypto.getRandomValues(new Uint8Array(6))].map(x=>abc[x%32]).join('');
  const a={code,who:s.id,discord:s.name,type:b.type,name:text(b.name,80),nation:text(b.nation,80),purpose:text(b.purpose),extra:text(b.extra),status:'Received',sent:Date.now(),history:[]};
  await DB.prepare('INSERT INTO apps VALUES(?,?,?)').bind(code,s.id,JSON.stringify(a)).run();await notify(cfg,'applications','New application received: '+code);return send(200,{code})}

 const row=await DB.prepare('SELECT data FROM apps WHERE code=?').bind(String(b.code)).first();
 if(!row)return send(404,{error:'No such application'});
 const a=JSON.parse(row.data);
 const save=()=>DB.prepare('UPDATE apps SET data=? WHERE code=?').bind(JSON.stringify(a),a.code).run();
 if(p==='/api/passport'){if(a.who!==s.id||a.type!=='citizen'||a.status!=='Approved'||!cfg.features.idcards)return send(403,{error:'Passports are for approved citizens'});
  if(!(a.passportUntil>Date.now())){a.passportUntil=Date.now()+182*864e5;await save();await log(env,s.name,'Passport issued: '+a.code)}return send(200,{})}
 if(p==='/api/reply'){if(a.who!==s.id)return send(403,{error:'Not yours'});
  const review=a.status==='Refused'&&Date.now()<a.decidedAt+14*864e5;if(!review&&a.status!=='More information needed')throw Error('A reply is not open');
  a.reply=text(b.reply);a.status=review?'Review requested':'Received';a.replied=Date.now();a.history.push({at:a.replied,by:s.name,action:review?'Review requested':'Replied'});await save();return send(200,{})}
 if(p==='/api/decide'){if(!admin)return send(403,{error:'Officers only'});
  if(a.who===s.id&&!king)throw Error('You cannot decide your own application');
  if(a.status==='Review requested'&&a.decidedBy===s.id&&!king)throw Error('A different officer must decide a review');
  if(!['Approved','Refused','More information needed'].includes(b.status))throw Error('Unknown decision');
  const note=b.status==='Approved'?String(b.note||'').slice(0,600):text(b.note),days=T[a.type][1];
  Object.assign(a,{status:b.status,note,decidedAt:Date.now(),decidedBy:s.id,expires:b.status==='Approved'&&days?Date.now()+days*864e5:0});
  a.history.push({at:a.decidedAt,by:s.name,action:b.status});await save();await log(env,s.name,b.status+': '+a.code);await notify(cfg,'applications','Application '+a.code+': '+b.status);await sync(env,cfg).catch(()=>{});return send(200,{})}
 return send(404,{error:'Not found'});
}catch(e){console.error(e);return send(400,{error:e.message})}}};