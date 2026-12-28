// Extra pages: public statistics and the My documents page.
// Loaded after gov.js. It adds the Statistics page and extends My documents.
if(!$('stats')){const m=document.querySelector('main');m&&m.append(el('section',{id:'stats',hidden:true}))}
if(!ids.includes('stats'))ids.push('stats');
let faceImg=null;
const FACE_KEY='eelam-face';
async function loadFace(online){
 try{const s=JSON.parse(localStorage.getItem(FACE_KEY)||'null');faceImg=s&&s.img||null}catch{faceImg=null}
 if(!online)return;
 try{const r=await fetch('/api/mc/face');
  if(r.ok){const b=await r.blob();faceImg=await new Promise((ok,no)=>{const f=new FileReader();f.onload=()=>ok(f.result);f.onerror=no;f.readAsDataURL(b)});try{localStorage.setItem(FACE_KEY,JSON.stringify({at:Date.now(),img:faceImg}))}catch{}}
  else if(r.status===404){faceImg=null;try{localStorage.removeItem(FACE_KEY)}catch{}}
 }catch{}
}
function saveCardImage(title,name,code,until,extra){
 const qr=qrcode(0,'M');qr.addData(location.origin+'/?check='+code);qr.make();
 const load=src=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src});
 return Promise.all([load(qr.createDataURL(8)),load(document.querySelector('header img').src),faceImg?load(faceImg).catch(()=>null):null]).then(([q,f,p])=>{
  const W=1000,H=660,cv=document.createElement('canvas');cv.width=W;cv.height=H;const g=cv.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,W,H);g.strokeStyle='#d9a91f';g.lineWidth=10;g.strokeRect(22,22,W-44,H-44);g.lineWidth=2;g.strokeRect(38,38,W-76,H-76);
  const fw=Math.min(300,f.naturalWidth*(84/f.naturalHeight));g.drawImage(f,64,64,fw,84);
  g.fillStyle='#8D153A';g.font='600 30px Georgia,serif';g.textAlign='right';g.fillText('EELAM',W-64,110);g.textAlign='left';
  g.fillStyle='#222';g.font='600 34px Georgia,serif';g.fillText('Kingdom of Eelam: '+title,64,215,620);
  g.font='32px "Source Sans 3",Arial,sans-serif';g.fillText(name,64,272,620);
  if(extra){g.font='26px "Source Sans 3",Arial,sans-serif';g.fillText(extra,64,318,620)}
  g.strokeStyle='#e7e3d9';g.lineWidth=2;g.beginPath();g.moveTo(64,350);g.lineTo(W-64,350);g.stroke();
  g.fillStyle='#8D153A';g.font='700 36px "Source Sans 3",Arial,sans-serif';g.fillText(code,64,410,620);
  g.fillStyle='#222';g.font='24px "Source Sans 3",Arial,sans-serif';g.fillText('Issued '+day(until.at)+(until.until?', expires '+day(until.until):''),64,460,620);
  g.fillStyle='#6b6d75';g.font='22px "Source Sans 3",Arial,sans-serif';g.textAlign='center';g.fillText('Scan to verify',W-180,630);g.textAlign='left';
  g.drawImage(q,W-290,400,220,220);
  const px=736,py=146,pw=200,ph=232;
  g.fillStyle='#f3f1ec';g.fillRect(px,py,pw,ph);g.strokeStyle='#d9a91f';g.lineWidth=2;g.strokeRect(px,py,pw,ph);
  g.save();g.beginPath();g.rect(px+2,py+2,pw-4,ph-4);g.clip();
  if(p)g.drawImage(p,px+1,py+15,pw-2,pw-2);else{g.fillStyle='#6b6d75';g.font='700 24px "Source Sans 3",Arial,sans-serif';g.textAlign='center';g.fillText('PHOTO',px+pw/2,py+ph/2+8);g.textAlign='left'}
  g.restore();
  cv.toBlob(b=>{if(!b){say('Could not make the image.');return}const u=URL.createObjectURL(b),a=el('a',{href:u,download:code+'.png'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);say('Saved '+code+'.png')},'image/png');
 });
}

const addHomeTile=()=>{const sec=$('home'),h=sec.querySelector('h2');
 if(h&&!sec.querySelector('.stats-link'))sec.insertBefore(el('button',{type:'button',className:'link stats-link',onclick:()=>{tab='stats';say('');draw();scrollTo(0,0)}},'Government in numbers',el('span',{},'Public counts of citizens, laws, permits and border crossings')),h)};
{
 const home0=pages.home;
 pages.home=function(){home0();addHomeTile()};
}
addHomeTile();
// Settings section in the account dropdown: colours (Light, Dark or Auto).
const THEME_OPTS=[['light','Light'],['dark','Dark'],['','Auto']];
function syncThemeSeg(){const cur=window.eelamTheme?window.eelamTheme.get():'';for(const b of document.querySelectorAll('.acct-seg button'))b.setAttribute('aria-checked',String(b.dataset.v===cur))}
function addMenuSettings(menu){
 if(!menu||menu.querySelector('.acct-set'))return;
 const seg=el('div',{className:'acct-seg',role:'group','aria-label':'Colours'});
 for(const [v,l] of THEME_OPTS)seg.append(el('button',{type:'button',role:'menuitemradio','aria-checked':'false','data-v':v,onclick:e=>{e.stopPropagation();if(window.eelamTheme)window.eelamTheme.set(v);syncThemeSeg()}},l));
 menu.append(el('div',{className:'acct-set',role:'group','aria-label':'Settings'},el('span',{className:'acct-set-h'},'Settings'),el('span',{className:'acct-set-row'},'Colours'),seg));
 syncThemeSeg()}
function menuSettings(){const menu=document.querySelector('#account .acct-menu'),tb=$('themeBtn');
 if(menu){addMenuSettings(menu);if(tb)tb.hidden=true}else if(tb)tb.hidden=false}
if($('account')){new MutationObserver(menuSettings).observe($('account'),{childList:true,subtree:true});menuSettings()}
pages.cards=async function cards(){
 const out=[],L={driver:'Driver licence',boat:'Boat licence',air:'Air licence'};let saved=null,offline=false,recs;faceImg=null;
 const store=(apps,rs)=>{try{localStorage.setItem('eelam-wallet',JSON.stringify({at:Date.now(),apps:apps.map(a=>({status:'Approved',type:a.type,name:a.name,code:a.code,decidedAt:a.decidedAt,expires:a.expires,passportUntil:a.passportUntil})),recs:rs.map(r=>({status:'Approved',kind:r.kind,code:r.code,decidedAt:r.decidedAt,sent:r.sent,fields:{title:r.fields.title,lclass:r.fields.lclass||''}}))}))}catch{}};
 try{await load();try{me=await call('/api/me')}catch{}recs=await call('/api/records');store(list.filter(x=>x.status==='Approved'),recs.filter(x=>x.status==='Approved'&&L[x.kind]));await loadFace(true)}
 catch(e){offline=true;try{saved=JSON.parse(localStorage.getItem('eelam-wallet')||'null')}catch{}if(!saved)throw e;list=saved.apps||[];recs=saved.recs||[];await loadFace(false)}
 const make=(title,name,code,until,extra)=>{const qr=qrcode(0,'M');qr.addData(location.origin+'/?check='+code);qr.make();
  const c=el('div',{className:'card'},el('div',{className:'doc-head'},el('img',{src:document.querySelector('header img').src,alt:'National flag of Eelam',className:'doc-flag'}),el('div',{className:'seal','aria-hidden':'true'},'EELAM')),el('div',{className:'doc-main'},el('div',{className:'doc-info'},el('strong',{},'Kingdom of Eelam: '+title),el('div',{},name),extra&&el('div',{},extra),el('div',{className:'code'},code),el('div',{},`Issued ${day(until.at)}`+(until.until?`, expires ${day(until.until)}`:''))),el('div',{className:'doc-side'},el('div',{className:'doc-photo'},faceImg?el('img',{src:faceImg,alt:'Player photo'}):el('span',{},'PHOTO')),el('div',{className:'doc-qr'},el('img',{src:qr.createDataURL(5),alt:'Verification code'}),el('span',{},'Scan to verify')))));
  const acts=el('div',{className:'doc-btns'},button('Save image',()=>saveCardImage(title,name,code,until,extra)));
  c.append(acts);return c};
 const pickPhoto=()=>{if(offline||!me)return;const edition=el('select',{'aria-label':'Minecraft edition'},el('option',{value:'java'},'Java'),el('option',{value:'bedrock'},'Bedrock'));if(me.mc&&me.mc.edition==='bedrock')edition.value='bedrock';
  const name=el('input',{value:me.mc&&me.mc.name||'',placeholder:'Java name or Xbox gamertag',maxLength:20,'aria-label':'Minecraft name'});
  return el('div',{className:'item mc-photo'},el('strong',{},'Player photo'),el('p',{className:'mu'},'Your Minecraft face shows on all your documents. Java players: type your Java name. Bedrock players: type your Xbox gamertag and pick Bedrock.'),el('label',{},'Minecraft name',name),el('label',{},'Edition',edition),el('div',{className:'row'},button('Save photo',async()=>{await call('/api/mc',{name:name.value,edition:edition.value});say('Photo saved.');await pages.cards()},'go')))};
 for(const a of list.filter(x=>x.status==='Approved')){
  out.push(make(a.type==='citizen'?'National identity card':T[a.type][0],a.name,a.code,{at:a.decidedAt,until:a.expires}));
  if(a.type==='citizen'){if(a.passportUntil>Date.now())out.push(make('Passport',a.name,a.code+'-P',{at:a.decidedAt,until:a.passportUntil}));else if(!offline)out.push(button('Issue my passport',async()=>{await call('/api/passport',{code:a.code});await pages.cards()}))}
 }
 for(const r of recs.filter(x=>x.status==='Approved'&&L[x.kind]))out.push(make(L[r.kind],r.fields.title,r.code,{at:r.decidedAt||r.sent},r.fields.lclass&&('Class: '+r.fields.lclass)));
 const docs=out.filter(Boolean),pb=pickPhoto();
 head('cards','My documents',...(offline?[el('p',{className:'mu'},'Offline. Showing the documents saved on this device'+(saved&&saved.at?' on '+day(saved.at):'')+'.')]:[]),pb,...(docs.length?[...docs,...(offline?[]:[button('Print or save as PDF',()=>print())])]:[el('p',{},'Documents appear here once an application or licence is approved.')]))};
pages.stats=async function stats(){const s=await call('/api/stats'),tiles=[['Citizens','citizens','Approved citizenship applications'],['Residents','residents','Approved resident permits'],['Applications received','applications','All visa, permit and citizenship applications'],['Laws and decrees','laws','Acts and Royal Decrees in the register'],['Petitions','petitions','Started by citizens'],['Elections called','elections','All elections so far'],['Registered businesses','businesses','Approved business registrations'],['Permits approved','permits','Land claims and building permits'],['Licences issued','licences','Driver, boat and air licences'],['Border entries this month','crossings','Entries logged this calendar month'],['Places in Experience Eelam','places','Places in the tourism guide'],['News items','news','Government announcements']];
 head('stats','Government in numbers',el('p',{className:'mu'},'Public counts from the live records. No names or personal details are shown.'),el('div',{className:'stats-grid'},...tiles.map(([label,k,note])=>el('div',{className:'stat'},el('b',{},Number(s[k]||0).toLocaleString('en-GB')),el('span',{className:'stat-l'},label),el('span',{className:'mu'},note)))))};
// Settings page: one webhook for each notification section.
pages.settings=async function settings(){const s=await call('/api/settings'),text=(l,v,ph)=>{const i=el('input',{value:v,placeholder:ph||''});return[el('label',{},l,i),i]};
 const tick=(label,on)=>{const i=el('input',{type:'checkbox',checked:on,style:'width:auto'});return[el('label',{},i,' '+label),i]};
 const[gl,guild]=text('Discord server ID',s.guild),roles=['citizen','resident','king','immigration','border','revenue','planning','police','electoral','parliament'].map(d=>[d,...text(d[0].toUpperCase()+d.slice(1)+' role IDs',s.roles[d]||'','commas between roles')]),hooks=[['news','News and announcements'],['applications','Applications'],['parliament','Parliament, Bills and petitions'],['elections','Elections'],['records','Business, permits and licences']].map(([k,l])=>{const saved=!!s.webhooks[k],t=text(l,'',saved?'Saved. Paste a new address to replace it':'Paste a channel webhook address');if(!saved)return[k,...t,null,null];const[rl,rm]=tick('Remove',false);return[k,...t,rl,rm]});
 const feats=Object.entries(s.features).map(([k,v])=>[k,...tick({applications:'Accept applications',idcards:'ID cards and passports',news:'News',tourism:'Tourism guide',business:'Business registration',permits:'Land and building permits',police:'Police reports',driver:'Driver licences',boat:'Boat licences',air:'Air licences',border:'Border checks',parliament:'Parliament and Bills',petitions:'Petitions',elections:'Elections'}[k],v)]),[rl,remove]=tick('Remove all saved webhooks',false);
 const rules=[['quorum','Members needed for a vote'],['commentDays','Days of public comment'],['voteHours','Hours voting stays open']].map(([k,l])=>[k,...text(l,s[k])]);
 const fold=(title,...k)=>el('details',{className:'item'},el('summary',{},title),...k);
 const run=async(act,data)=>{const r=await call('/api/bot/'+act,data);await pages.settings();say(r.message)},person=el('input',{placeholder:'Discord username','aria-label':'Username'}),dept=el('select',{'aria-label':'Department'},...['immigration','border','revenue','planning','police','electoral','parliament'].map(d=>el('option',{value:d},d[0].toUpperCase()+d.slice(1))));
 head('settings','Settings',fold('Discord bot',el('div',{className:'row'},button('Create missing roles',()=>run('setup',{}),'go'),button('Sync roles now',()=>run('sync',{}))),el('h2',{},'Appoint an officer'),person,dept,el('div',{className:'row'},button('Give role',()=>run('appoint',{username:person.value,dept:dept.value})),button('Remove role',()=>run('appoint',{username:person.value,dept:dept.value,remove:true})))),fold('Discord server',gl),fold('Department roles',...roles.map(r=>r[1])),fold('Parliament rules',...rules.map(r=>r[1])),fold('Notifications',...hooks.flatMap(h=>h[3]?[h[1],h[3]]:[h[1]]),rl),fold('Features',...feats.map(f=>f[1])),el('div',{className:'row'},button('Save',async()=>{try{await call('/api/settings',{guild:guild.value,roles:Object.fromEntries(roles.map(r=>[r[0],r[2].value])),features:Object.fromEntries(feats.map(f=>[f[0],f[2].checked])),webhooks:Object.fromEntries(hooks.filter(h=>h[2].value.trim()).map(h=>[h[0],h[2].value.trim()])),clearWebhooks:hooks.filter(h=>h[4]&&h[4].checked).map(h=>h[0]),removeWebhooks:remove.checked,rules:Object.fromEntries(rules.map(r=>[r[0],Number(r[2].value)]))});me=await call('/api/me');pub=await call('/api/public');await draw();say('Saved.')}catch(e){say(e.message)}},'go'),button('Send test message',async()=>{try{await call('/api/test',{});say('Sent.')}catch(e){say(e.message)}})))};