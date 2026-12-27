// Experience Eelam: a separate tourism site inside the portal
(function(){
 const P='/api/tourism',IMG=P+'/image/';
 const canEdit=()=>!!(me&&(me.king||me.manage));
 const E=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n in e?e[n]=v:e.setAttribute(n,v);e.append(...k.filter(x=>x!=null&&x!==false&&x!==''));return e};
 let root,view,open=false,flash='',renderToken=0,routeToken=0,introEl=null,introShownAt=0,introOutTimer=0;
 const INTRO_MIN=900,INTRO_OUT=450,LOAD_DELAY=260,LOAD_MAX=12000,CALL_MAX=10000;
 const callT=(u,d)=>{let t;return Promise.race([call(u,d),new Promise((_,rej)=>{t=setTimeout(()=>rej(Error('The site is taking too long to load. Check your connection and try again.')),CALL_MAX)})]).finally(()=>clearTimeout(t))};

 function logo(){
  return E('a',{className:'ex-brand',href:'#/tourism','aria-label':'Experience Eelam home'},
   E('img',{className:'ex-logo-light',src:'/tourism/experience-eelam-light.png',alt:'Experience Eelam',width:2667,height:1269}),
   E('img',{className:'ex-logo-dark',src:'/tourism/experience-eelam-dark.png',alt:'',width:2667,height:1269}));
 }
 function build(){
  root=E('div',{id:'experience'});
  const back=E('button',{type:'button',className:'ex-gov-btn',onclick:()=>{location.hash=''}},'\u2190 Back to Eelam-Gov');
  view=E('div',{className:'ex-wrap',id:'exMain'});
  root.append(E('header',{className:'ex-top'},logo(),back),view,E('footer',{className:'ex-foot'},'Experience Eelam \u00b7 Kingdom of Eelam'));
  document.body.append(root);
 }
 function note(t){flash=t}
 function showNote(t){const n=root.querySelector('.ex-note');if(n)n.textContent=t;if(t){n&&n.scrollIntoView({block:'nearest'});}flash=''}
 function cover(src,cls,alt){return src?E('div',{className:cls||'ex-cover'},E('img',{src:IMG+src,alt:alt||'',loading:'lazy'})):E('div',{className:'ex-cover plain','aria-hidden':'true'},'EE')}
 function card(s){
  return E('a',{className:'ex-card',href:'#/tourism/'+encodeURIComponent(s.slug)},
   cover(s.cover,'ex-cover',s.name),
   E('div',{className:'ex-card-body'},s.region&&E('span',{className:'ex-chip'},s.region),E('h3',{},s.name),s.summary&&E('p',{},s.summary)));
 }

 async function home(){
  view.replaceChildren(E('div',{className:'ex-note',role:'status'}),E('p',{className:'ex-lead'},'Loading\u2026'));
  let d;try{d=await callT(P)}catch(e){view.replaceChildren(E('div',{className:'ex-note',role:'status'},e.message));return}
  if(d.closed){view.replaceChildren(E('div',{className:'ex-note'},'Experience Eelam is closed at the moment.'));return}
  const sites=d.sites||[];
  view.replaceChildren(E('div',{className:'ex-note',role:'status'}),
   E('section',{className:'ex-hero'},E('p',{className:'ex-kicker'},'The Kingdom of Eelam'),E('h1',{},'Feel the island for yourself.'),E('p',{className:'ex-lead'},'Historic landmarks, waterfront plans and the places that tell Eelam\u2019s story.')),
   E('div',{className:'ex-head-row'},E('h2',{className:'ex-h2'},'Places to visit'),canEdit()&&E('a',{className:'ex-btn go',href:'#/tourism/~new'},'+ Add place')),
   sites.length?E('div',{className:'ex-grid'},...sites.map(card)):E('p',{className:'ex-empty'},canEdit()?'No places yet. Choose Add place to write the first one.':'No places have been added yet.'));
  showNote(flash);
 }

 async function place(slug){
  view.replaceChildren(E('div',{className:'ex-note',role:'status'}),E('p',{className:'ex-lead'},'Loading\u2026'));
  let d;try{d=await callT(P+'?slug='+encodeURIComponent(slug))}catch(e){return notFound(e.message==='Place not found'?undefined:e.message)}
  const s=d.site;
  const kids=[
   E('div',{className:'ex-note',role:'status'}),
   E('a',{className:'ex-crumb',href:'#/tourism'},'\u2190 All places'),
   s.cover&&E('div',{className:'ex-place-hero'},E('img',{src:IMG+s.cover,alt:s.name})),
   E('div',{className:'ex-place-head'},s.region&&E('span',{className:'ex-chip'},s.region),E('h1',{},s.name),s.summary&&E('p',{className:'ex-place-summary'},s.summary)),
   E('div',{className:'fmt ex-body'},formatText(s.body)),
   s.images&&s.images.length?E('div',{},E('h2',{className:'ex-h2'},'Gallery'),E('div',{className:'ex-gallery'},...s.images.map(id=>E('a',{href:IMG+id,target:'_blank',rel:'noopener'},E('img',{src:IMG+id,alt:s.name+' photo',loading:'lazy'}))))):null,
   canEdit()&&E('div',{className:'ex-actions'},E('a',{className:'ex-btn ghost',href:'#/tourism/~edit/'+encodeURIComponent(s.slug)},'Edit place'),E('button',{type:'button',className:'ex-btn danger',onclick:async e=>{if(!confirm('Delete this place and its images?'))return;try{await callT(P+'/delete',{id:s.id});note('Place deleted.');location.hash='#/tourism'}catch(e){alert(e.message)}}},'Delete place'))];
  view.replaceChildren(...kids.filter(x=>x!=null&&x!==false));
  showNote(flash);
 }
 function notFound(msg){
  view.replaceChildren(E('div',{className:'ex-note',role:'status'}),
   E('a',{className:'ex-crumb',href:'#/tourism'},'\u2190 Experience Eelam'),
   E('h1',{},'Place not found'),
   E('p',{className:'ex-lead'},msg||'We could not find that place. It may have been removed.'),
   E('div',{className:'ex-actions'},E('a',{className:'ex-btn go',href:'#/tourism'},'Back to Experience Eelam')));
 }

 async function editor(slug){
  if(!canEdit()){note('Only the King can edit places.');location.hash='#/tourism';return}
  let s={id:null,slug:'',name:'',region:'',summary:'',body:'',cover:'',images:[]};
  if(slug){view.replaceChildren(E('p',{className:'ex-lead'},'Loading\u2026'));try{const d=await callT(P+'?slug='+encodeURIComponent(slug));s=d.site}catch(e){return notFound(e.message==='Place not found'?undefined:e.message)}}
  let cur=renderToken;
  const editing=!!slug;
  const cover={id:s.cover||'',file:null,url:s.cover?IMG+s.cover:''};
  const gallery=(s.images||[]).map(id=>({id,url:IMG+id}));
  const name=E('input',{name:'name',maxLength:120,required:true,value:s.name,placeholder:'e.g. Colombo Castle'}),
   region=E('input',{name:'region',maxLength:60,value:s.region||'',placeholder:'e.g. Colombo (optional)'}),
   summary=E('input',{name:'summary',maxLength:200,value:s.summary||'',placeholder:'One short line for the place card'}),
   body=E('textarea',{name:'body',maxLength:6000,rows:12,value:s.body,placeholder:'Tell visitors about this place\u2026'}),
   preview=E('div',{className:'ex-preview-box fmt',live:true}),
   coverBox=E('div',{className:'ex-media-row'}),
   galleryBox=E('div',{className:'ex-media-row'});
  const paint=()=>{preview.replaceChildren(formatText(body.value))};
  body.oninput=paint;paint();
  const paintMedia=()=>{
   coverBox.replaceChildren(...(cover.url?[E('div',{className:'ex-thumb'},E('img',{src:cover.url,alt:'Cover image'}),E('button',{type:'button',title:'Remove cover',onclick:()=>{cover.id='';cover.file=null;cover.url='';paintMedia()}},'\u00d7'))]:[]));
   galleryBox.replaceChildren(...gallery.map((g,i)=>E('div',{className:'ex-thumb'},E('img',{src:g.url,alt:'Gallery image '+(i+1)}),E('button',{type:'button',title:'Remove image',onclick:()=>{gallery.splice(i,1);paintMedia()}},'\u00d7'))));
  };
  paintMedia();
  const fileInput=(multiple,onPick)=>{const i=E('input',{type:'file',accept:'image/jpeg,image/png,image/webp',multiple});if(multiple)i.multiple=true;i.onchange=()=>{const files=[...i.files];if(files.length){onPick(files);i.value=''}};return i};
  const coverInput=fileInput(false,([f])=>{const err=checkImage(f);if(err){alert(err);return}cover.file=f;cover.id='';cover.url=URL.createObjectURL(f);paintMedia()});
  const galleryInput=fileInput(true,files=>{for(const f of files){const err=checkImage(f);if(err){alert(f.name+': '+err);continue}if(gallery.length>=12){alert('Up to 12 gallery images');break}gallery.push({id:'',file:f,url:URL.createObjectURL(f)})}paintMedia()});
  const BT=String.fromCharCode(96);
  const hint=E('p',{className:'ex-hint'},'Format: ',E('code',{},'**bold**'),' ',E('code',{},'*italic*'),' ',E('code',{},'__underline__'),' ',E('code',{},'~~strike~~'),' ',E('code',{},BT+'code'+BT),' ',E('code',{},BT.repeat(3)+' block '+BT.repeat(3)),' ',E('code',{},'> quote'),' ',E('code',{},'- list'),' ',E('code',{},'# heading'),' ',E('code',{},'## heading'),' ',E('code',{},'### heading'),' ',E('code',{},'[label](https://\u2026)'));
  const saveBtn=E('button',{type:'button',className:'ex-btn go'},editing?'Save changes':'Publish place');
  const msg=E('span',{className:'ex-hint',role:'status'});
  saveBtn.onclick=async()=>{
   if(!name.value.trim()||!summary.value.trim()||!body.value.trim()){msg.textContent='Fill in the name, summary and description.';return}
   saveBtn.disabled=true;msg.textContent='Saving\u2026';
   try{
    let coverId=cover.id;if(cover.file)coverId=await uploadImage(cover.file);
    const imgs=[];for(const g of gallery)imgs.push(g.id||await uploadImage(g.file));
    const r=await callT(P+'/save',{id:s.id||undefined,name:name.value,region:region.value,summary:summary.value,body:body.value,cover:coverId,images:imgs});
    note(editing?'Place saved.':'Place published.');location.hash='#/tourism/'+encodeURIComponent(r.slug);
   }catch(e){msg.textContent=e.message;saveBtn.disabled=false}
  };
  if(cur!==renderToken)return;
  view.replaceChildren(E('div',{className:'ex-note',role:'status'}),
   E('a',{className:'ex-crumb',href:editing?'#/tourism/'+encodeURIComponent(s.slug):'#/tourism'},'\u2190 Cancel'),
   E('div',{className:'ex-form'},
    E('h1',{},editing?'Edit place':'Add a place'),
    E('label',{},'Name',name),
    E('div',{className:'ex-split'},E('div',{},E('label',{},'Region or tag (optional)',region)),E('div',{},E('label',{},'Short summary',summary))),
    E('label',{},'Description',body),hint,
    E('span',{className:'ex-preview-label'},'Live preview'),preview,
    E('span',{className:'ex-preview-label'},'Cover image'),coverBox,E('div',{className:'ex-file'},'Upload a JPEG, PNG or WebP image (up to 5 MB).',coverInput),
    E('span',{className:'ex-preview-label'},'Gallery images'),galleryBox,E('div',{className:'ex-file'},'Pick one or more images (up to 5 MB each, 12 in total).',galleryInput),
    E('div',{className:'ex-row'},saveBtn,E('a',{className:'ex-btn ghost',href:editing?'#/tourism/'+encodeURIComponent(s.slug):'#/tourism'},'Cancel'),msg)));
  showNote(flash);
 }
 function checkImage(f){
  if(!/^image\/(jpeg|png|webp)$/.test(f.type))return 'Use a JPEG, PNG or WebP image';
  if(f.size>5*1024*1024)return 'Images can be up to 5 MB each';
  return '';
 }
 async function uploadImage(file){
  const r=await fetch(P+'/image?name='+encodeURIComponent(file.name),{method:'POST',body:file}),j=await r.json();
  if(!r.ok)throw Error(j.error||'The image could not be uploaded');return j.id;
 }
 function render(){
  renderToken++;const h=location.hash||'',parts=h.replace(/^#\/tourism\/?/,'').split('/').filter(Boolean).map(x=>{try{return decodeURIComponent(x)}catch{return x}});
  if(!parts.length)return home();
  if(parts[0]==='~new')return editor(null);
  if(parts[0]==='~edit'&&parts[1])return editor(parts[1]);
  return place(parts[0]);
 }
 function showIntro(){
  if(introEl||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  clearTimeout(introOutTimer);introOutTimer=0;introShownAt=Date.now();
  introEl=E('div',{id:'exIntro','aria-hidden':'true'},
   E('div',{className:'ex-intro-mark'},
    E('img',{className:'ex-logo-light',src:'/tourism/experience-eelam-light.png',alt:'',width:2667,height:1269}),
    E('img',{className:'ex-logo-dark',src:'/tourism/experience-eelam-dark.png',alt:'',width:2667,height:1269}),
    E('span',{className:'ex-intro-line'}),
    E('span',{className:'ex-intro-load'},'Loading\u2026')));
  document.body.append(introEl);
 }
 function hideIntro(){
  if(!introEl)return;
  const o=introEl,wait=Math.max(0,INTRO_MIN-(Date.now()-introShownAt));
  clearTimeout(introOutTimer);
  const out=()=>{if(o.classList.contains('out'))return;o.classList.add('out');introOutTimer=setTimeout(()=>{o.remove();if(introEl===o)introEl=null;introOutTimer=0},INTRO_OUT)};
  if(wait)introOutTimer=setTimeout(out,wait);else out();
 }
 function dropIntro(){clearTimeout(introOutTimer);introOutTimer=0;if(introEl){introEl.remove();introEl=null}}
 function show(){if(!open)showIntro();document.body.classList.add('ex-open');open=true}
 function hide(){routeToken++;dropIntro();document.body.classList.remove('ex-open');open=false}
 async function route(){
  await (window.govReady||Promise.resolve());
  const h=location.hash||'',tour=h==='#/tourism'||h.startsWith('#/tourism/');
  if(tour){
   const first=!open;show();scrollTo(0,0);
   const tok=++routeToken;let delayed=false,delayTimer=0;
   if(!first&&introEl){if(introEl.classList.contains('out'))dropIntro();else{clearTimeout(introOutTimer);introOutTimer=0}}
   if(!first)delayTimer=setTimeout(()=>{if(tok===routeToken&&!introEl){delayed=true;showIntro()}},LOAD_DELAY);
   const maxTimer=setTimeout(()=>{if(tok===routeToken)hideIntro()},LOAD_MAX);
   try{await render()}finally{
    clearTimeout(delayTimer);clearTimeout(maxTimer);
    if(tok===routeToken&&(first||delayed||introEl))hideIntro();
   }
  }
  else if(open){hide();tab='home';say('');draw();scrollTo(0,0)}
 }
 build();
 window.addEventListener('hashchange',()=>{route()});
 route();
})();
