let pub={news:[],features:{}},cam;
const head=(id,title,...k)=>$(id).replaceChildren(el('h2',{},title),...k);
const button=(label,fn,cls)=>el('button',{type:'button',className:cls||'',onclick:async()=>{try{await fn()}catch(e){say(e.message)}}},label);
const stop=()=>{cam?.getTracks().forEach(t=>t.stop());cam=null};
const pages={
home(){head('home','Government news',...(pub.features.news&&pub.news.length?pub.news.map(n=>el('div',{className:'item'},el('strong',{},n.title),el('div',{className:'mu'},day(n.at)),el('div',{style:'white-space:pre-wrap'},n.body))):[el('p',{},'No news has been published yet.')]))},
tourism(){head('tourism','Visit Eelam',...[['Colombo Castle','The national landmark at the heart of the capital.'],['Waterfront and Marina','Planned promenade, lighthouse and hotel.'],['National Museum and Gallery','Planned home of the nation’s story.'],['National Stadium','Planned venue for the National Games.']].map(([a,b])=>el('div',{className:'item'},el('strong',{},a),el('div',{},b))))},
async cards(){await load();const out=[];for(const a of list.filter(x=>x.status==='Approved')){
  const make=(title,code,until)=>{const qr=qrcode(0,'M');qr.addData(location.origin+'/?check='+code);qr.make();return el('div',{className:'card'},el('img',{src:document.querySelector('header img').src,alt:'Flag',style:'max-width:90px'}),el('strong',{},'Kingdom of Eelam: '+title),el('div',{},a.name),el('div',{className:'code'},code),el('div',{},`Issued ${day(a.decidedAt)}`+(until?`, expires ${day(until)}`:'')),el('img',{src:qr.createDataURL(5),alt:'Verification code'}))};
  out.push(make(a.type==='citizen'?'National identity card':T[a.type][0],a.code,a.expires));
  if(a.type==='citizen')out.push(a.passportUntil>Date.now()?make('Passport',a.code+'-P',a.passportUntil):button('Issue my passport',async()=>{await call('/api/passport',{code:a.code});await pages.cards()}))}
 head('cards','My documents',...(out.length?[...out,button('Print or save as PDF',()=>print())]:[el('p',{},'Documents appear here once an application is approved.')]))},
check(code){const input=el('input',{placeholder:'EE-CIT-XXXXXX','aria-label':'Document code',value:code||''}),out=el('div'),video=el('video',{playsInline:true,muted:true,hidden:true});
 const run=async()=>{const r=await call('/api/check?code='+encodeURIComponent(input.value));out.replaceChildren(el('div',{className:'item'},el('h2',{},r.valid?'✔ Valid':'✘ Not valid'),el('div',{className:'code'},r.code),r.type&&el('div',{},({passport:'Passport',business:'Registered business',permit:'Approved permit'})[r.type]||T[r.type][0]),r.name&&el('div',{},`${r.name}: ${r.status}`)))};
 const scan=async()=>{stop();cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});video.srcObject=cam;video.hidden=false;await video.play();const cv=document.createElement('canvas'),g=cv.getContext('2d',{willReadFrequently:true});
  const tick=()=>{if(!cam)return;if(video.videoWidth){cv.width=video.videoWidth;cv.height=video.videoHeight;g.drawImage(video,0,0);const hit=jsQR(g.getImageData(0,0,cv.width,cv.height).data,cv.width,cv.height),m=hit?.data.match(/EE-[A-Z]{3}-[A-Z0-9]{6}(-P)?/);if(m){stop();video.hidden=true;input.value=m[0];run();return}}requestAnimationFrame(tick)};tick()};
 head('check','Check a document',input,el('div',{className:'row'},button('Check',run,'go'),button('Scan with camera',scan)),video,out);if(code)run()},
news(){const f=el('form',{},field('Headline','title'),el('label',{},'Announcement',el('textarea',{name:'body',required:true,maxLength:3000,rows:6})),el('div',{className:'row'},el('button',{className:'go'},'Publish')));
 f.onsubmit=async e=>{e.preventDefault();try{await call('/api/news',Object.fromEntries(new FormData(f)));f.reset();pub=await call('/api/public');say('Published.')}catch(e){say(e.message)}};head('news','Publish news',f)},
async audit(){head('audit','Audit log',...(await call('/api/audit')).map(x=>el('div',{className:'item'},`${day(x.at)}: ${x.who}. ${x.action}`)))},
async settings(){const s=await call('/api/settings'),text=(l,v,ph)=>{const i=el('input',{value:v,placeholder:ph||''});return[el('label',{},l,i),i]};
 const[gl,guild]=text('Discord server ID',s.guild),roles=['king','immigration','revenue','planning','police','electoral','parliament'].map(d=>[d,...text(d[0].toUpperCase()+d.slice(1)+' role IDs',s.roles[d]||'','commas between roles')]),[hl,hook]=text('Notification webhook','',s.webhook?'Saved. Paste to replace':'Paste a channel webhook address');
 const tick=(label,on)=>{const i=el('input',{type:'checkbox',checked:on,style:'width:auto'});return[el('label',{},i,' '+label),i]};
 const feats=Object.entries(s.features).map(([k,v])=>[k,...tick({applications:'Accept applications',idcards:'ID cards and passports',news:'News',tourism:'Tourism guide',business:'Business registration',permits:'Land and building permits',police:'Police reports',parliament:'Parliament and Bills',petitions:'Petitions',elections:'Elections'}[k],v)]),[rl,remove]=tick('Remove the saved webhook',false);
 const rules=[['quorum','Members needed for a vote'],['commentDays','Days of public comment'],['voteHours','Hours voting stays open']].map(([k,l])=>[k,...text(l,s[k])]);
 const fold=(title,...k)=>el('details',{className:'item'},el('summary',{},title),...k);
 head('settings','Settings',fold('Discord server',gl),fold('Department roles',...roles.map(r=>r[1])),fold('Parliament rules',...rules.map(r=>r[1])),fold('Notifications',hl,rl),fold('Features',...feats.map(f=>f[1])),el('div',{className:'row'},button('Save',async()=>{await call('/api/settings',{guild:guild.value,roles:Object.fromEntries(roles.map(r=>[r[0],r[2].value])),features:Object.fromEntries(feats.map(f=>[f[0],f[2].checked])),webhook:hook.value,rules:Object.fromEntries(rules.map(r=>[r[0],Number(r[2].value)])),removeWebhook:remove.checked});say('Saved.');me=await call('/api/me');pub=await call('/api/public');draw()},'go'),button('Send test message',async()=>{await call('/api/test',{});say('Sent.')})))}
};
const ids=['elections','bills','laws','petitions','hub','services','offices','home','tourism','apply','mine','cards','check','desk','news','audit','settings'];
const groups=()=>{const f=pub.features,m=me||{},list=a=>a.filter(x=>x[0]).map(x=>x.slice(1));return{
 services:['Services',list([[me&&f.applications,'apply','Visas and citizenship','Apply to visit, live, work or become a citizen'],[me,'services','Business, permits and police','Register, request or report'],[true,'check','Check a document','Type a code or scan it'],[f.tourism,'tourism','Visit Eelam','Castle, culture and attractions']])],
 law:['Parliament',list([[f.elections,'elections','Elections','Stand, vote and see results'],[f.parliament,'bills','Bills','Debate, vote and royal approval'],[true,'laws','Laws and decrees','The official register'],[f.petitions,'petitions','Petitions','Raise an issue with Parliament']])],
 me:['Account',list([[me,'mine','My applications','Track decisions and reply'],[me&&f.idcards,'cards','My documents','ID, passport, visas and permits']])],
 staff:['Staff',list([[m.admin,'desk','Immigration desk','Review applications'],[m.desks?.length,'offices','Department desks','Business, permits and police'],[(m.king||m.manage)&&f.news,'news','Publish news','Post a government announcement'],[m.king||m.manage,'audit','Audit log','Who did what'],[m.king||m.manage,'settings','Settings','Discord roles and features']])]}};
draw=async function(arg){stop();const G=groups(),parent=Object.keys(G).find(k=>G[k][1].some(x=>x[0]===tab)),section=tab.startsWith('g:')?tab.slice(2):parent||'home';
 const go=k=>{tab=k;say('');draw();scrollTo(0,0)};
 $('nav').replaceChildren(...[['home','Home'],...Object.entries(G).filter(([,v])=>v[1].length).map(([k,v])=>['g:'+k,v[0]])].map(([k,l])=>el('button',{'aria-pressed':String(k===(section==='home'?'home':'g:'+section)),onclick:()=>go(k)},l)));
 $('account').replaceChildren(me?el('span',{className:'mu'},me.name):button('Sign in',()=>{location.href='/login'},'go'));
 $('back').hidden=!parent;if(parent){$('back').textContent='‹ '+G[parent][0];$('back').onclick=()=>go('g:'+parent)}
 const view=tab.startsWith('g:')?'hub':tab;for(const k of ids)$(k).hidden=k!==view;
 try{if(view==='hub')head('hub',G[section][0],...G[section][1].map(([k,title,desc])=>el('button',{type:'button',className:'link',onclick:()=>go(k)},title,el('span',{},desc))));
  else if(tab==='mine'){await load();mine()}else if(tab==='desk'){await load();desk()}else if(tab!=='apply')await pages[tab](arg)}catch(e){say(e.message)}};
(async()=>{try{pub=await call('/api/public')}catch{say('The site could not load. Refresh to try again.')}try{me=await call('/api/me');form()}catch{}
 const code=new URLSearchParams(location.search).get('check');tab=code?'check':'home';draw(code)})();
