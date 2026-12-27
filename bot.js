const NAMES={citizen:'Citizen',resident:'Resident',immigration:'Immigration Officer',border:'Border Officer',revenue:'Revenue Officer',planning:'Planning Officer',police:'Police',electoral:'Electoral Commission',parliament:'Member of Parliament'};
const first=(cfg,k)=>(cfg.roles[k]||'').split(',')[0].trim();
const api=(env,path,method,body)=>fetch('https://discord.com/api/v10'+path,{method,headers:{Authorization:'Bot '+env.DISCORD_BOT_TOKEN,'Content-Type':'application/json','User-Agent':'DiscordBot (eelam-portal, 1.0)'},body:body&&JSON.stringify(body)});

// gives and removes only the roles this site manages; hand-given roles are left alone
export async function sync(env,cfg){
 const out={added:0,removed:0,failed:0};if(!env.DISCORD_BOT_TOKEN)return out;
 const all=async sql=>(await env.DB.prepare(sql).all()).results,want=new Map();
 const add=(who,kind)=>{const role=first(cfg,kind);if(role)want.set(who+' '+role,[who,role])};
 for(const{data}of await all('SELECT data FROM apps')){const a=JSON.parse(data);if(a.status==='Approved'&&(!a.expires||a.expires>Date.now())&&(a.type==='citizen'||a.type==='resident'))add(a.who,a.type)}
 const m=await env.DB.prepare("SELECT v FROM settings WHERE k='mps'").first();for(const who of m?JSON.parse(m.v):[])add(who,'parliament');
 const have=new Map((await all('SELECT who,role FROM granted')).map(x=>[x.who+' '+x.role,[x.who,x.role]]));
 const jobs=[...[...want].filter(([k])=>!have.has(k)).map(([,v])=>['PUT',...v]),...[...have].filter(([k])=>!want.has(k)).map(([,v])=>['DELETE',...v])].slice(0,20);
 for(const[method,who,role]of jobs){const r=await api(env,`/guilds/${cfg.guild}/members/${who}/roles/${role}`,method);
  if(!r.ok&&!(method==='DELETE'&&r.status===404)){out.failed++;continue}
  await env.DB.prepare(method==='PUT'?'INSERT OR REPLACE INTO granted VALUES(?,?)':'DELETE FROM granted WHERE who=? AND role=?').bind(who,role).run();out[method==='PUT'?'added':'removed']++}
 return out}

export async function bot({p,b,s,DB,env,cfg,king,manage,send,log}){
 if(!king&&!manage)return send(403,{error:'Only the King or a server administrator'});
 if(!env.DISCORD_BOT_TOKEN)throw Error('Add the DISCORD_BOT_TOKEN secret in Cloudflare first');
 if(p==='/api/bot/setup'){const r=await api(env,`/guilds/${cfg.guild}/roles`,'GET');if(!r.ok)throw Error('The bot cannot see your server. Invite it first.');
  const existing=await r.json(),roles={...cfg.roles};let made=0;
  for(const[k,name]of Object.entries(NAMES)){if(existing.some(x=>x.id===first(cfg,k)))continue;
   let role=existing.find(x=>x.name===name&&x.permissions==='0');
   if(!role){const c=await api(env,`/guilds/${cfg.guild}/roles`,'POST',{name,permissions:'0'});if(!c.ok)throw Error('Could not create roles. The bot needs Manage Roles.');role=await c.json();made++}
   roles[k]=role.id}
  await DB.prepare("INSERT OR REPLACE INTO settings VALUES('roles',?)").bind(JSON.stringify(roles)).run();await DB.prepare('UPDATE logins SET checked=0').run();
  await log(env,s.name,'Set up Discord roles');return send(200,{message:`${made} roles created.`})}
 if(p==='/api/bot/sync'){const o=await sync(env,cfg);return send(200,{message:`${o.added} given, ${o.removed} removed, ${o.failed} failed.`})}
 if(p==='/api/bot/appoint'){if(!NAMES[b.dept]||b.dept==='citizen'||b.dept==='resident')throw Error('Choose a department');
  const name=String(b.username).trim().replace(/^@/,'').toLowerCase();
  const user=await DB.prepare("SELECT id FROM logins WHERE lower(name)=? UNION SELECT who FROM apps WHERE lower(json_extract(data,'$.discord'))=?").bind(name,name).first();
  if(!user)throw Error('That person needs to sign in to the website once');const role=first(cfg,b.dept);if(!role)throw Error('Create the roles first');
  const r=await api(env,`/guilds/${cfg.guild}/members/${user.id}/roles/${role}`,b.remove?'DELETE':'PUT');
  if(!r.ok)throw Error('Discord refused. Check they are in the server and the bot’s role is above this one.');
  await DB.prepare('UPDATE logins SET checked=0').run();await log(env,s.name,`${b.remove?'Removed':'Appointed'} ${name}: ${b.dept}`);return send(200,{message:b.remove?'Removed.':'Appointed.'})}
 return send(404,{error:'Not found'})}
