// Web app setup: manifest link, Apple tags and the service worker.
(function(){
 const h=document.head,add=(tag,attrs,key)=>{if(!h.querySelector(key))h.append(Object.assign(document.createElement(tag),attrs))};
 add('meta',{name:'theme-color',content:'#8D153A'},'meta[name="theme-color"]');
 add('meta',{name:'mobile-web-app-capable',content:'yes'},'meta[name="mobile-web-app-capable"]');
 add('meta',{name:'apple-mobile-web-app-capable',content:'yes'},'meta[name="apple-mobile-web-app-capable"]');
 add('meta',{name:'apple-mobile-web-app-title',content:'Eelam-Gov'},'meta[name="apple-mobile-web-app-title"]');
 add('meta',{name:'apple-mobile-web-app-status-bar-style',content:'default'},'meta[name="apple-mobile-web-app-status-bar-style"]');
 add('link',{rel:'manifest',href:'/manifest.webmanifest'},'link[rel="manifest"]');
 add('link',{rel:'apple-touch-icon',sizes:'180x180',href:'/apple-touch-icon.png'},'link[rel="apple-touch-icon"]');
 add('link',{rel:'icon',type:'image/png',sizes:'192x192',href:'/icons/icon-192.png'},'link[rel="icon"]');
 add('link',{rel:'stylesheet',href:'/extra.css'},'link[rel="stylesheet"][href="/extra.css"]');
 if(document.readyState==='loading')document.write('<scr'+'ipt src="/extra.js"><\/scr'+'ipt>');else{const s=document.createElement('script');s.src='/extra.js';document.head.append(s)}
 if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
})();
// Colour theme: light or dark for the whole portal. The choice is saved on the device.
(function(){
 const root=document.documentElement,key='eelam-theme',m=window.matchMedia?matchMedia('(prefers-color-scheme: dark)'):{matches:false};
 const get=()=>{try{const v=localStorage.getItem(key);return v==='dark'||v==='light'?v:''}catch{return ''}};
 const apply=()=>{const v=get();if(v)root.dataset.theme=v;else delete root.dataset.theme;
  const dark=(v||(m.matches?'dark':'light'))==='dark',b=document.getElementById('themeBtn');
  if(b){b.textContent=dark?'\u2600':'\u263e';b.setAttribute('aria-label',dark?'Switch to light colours':'Switch to dark colours');b.title=b.getAttribute('aria-label')}
  const tc=document.querySelector('meta[name="theme-color"]');if(tc)tc.content=dark?'#141113':'#8D153A'};
 const set=v=>{try{if(v==='dark'||v==='light')localStorage.setItem(key,v);else localStorage.removeItem(key)}catch{}apply()};
 const header=document.querySelector('header');
 if(header&&!document.getElementById('themeBtn')){const b=document.createElement('button');b.id='themeBtn';b.type='button';b.className='theme-btn';
  b.onclick=()=>{const dark=((get()||(m.matches?'dark':'light'))==='dark');set(dark?'light':'dark')};
  const acct=document.getElementById('account');header.insertBefore(b,acct&&acct.parentElement===header?acct:null)}
 if(m.addEventListener)m.addEventListener('change',apply);
 window.eelamTheme={get,set,apply};
 apply();
})();
// Safe Discord-style text formatter. Builds DOM nodes, never raw HTML.
(function(){
 const mk=(t,a={},...k)=>{const e=document.createElement(t);for(const[n,v]of Object.entries(a))n in e?e[n]=v:e.setAttribute(n,v);e.append(...k.filter(x=>x!=null&&x!==false&&x!==''));return e};
 const LINK=/^\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/,WRAPS=[['**','strong'],['__','u'],['~~','del'],['*','em']];
 function inline(text,parent){
  let buf='',i=0;
  const flush=()=>{if(buf){parent.append(document.createTextNode(buf));buf=''}};
  while(i<text.length){
   const rest=text.slice(i);
   if(text[i]==='`'){const e=text.indexOf('`',i+1);if(e>i+1){flush();parent.append(mk('code',{},text.slice(i+1,e)));i=e+1;continue}}
   if(text[i]==='['){const m=LINK.exec(rest);if(m){flush();parent.append(mk('a',{href:m[2],target:'_blank',rel:'noopener noreferrer'},m[1]));i+=m[0].length;continue}}
   let hit=false;
   for(const[mark,tag]of WRAPS){
    if(rest.startsWith(mark)){const e=text.indexOf(mark,i+mark.length);if(e>i+mark.length){flush();const n=mk(tag);inline(text.slice(i+mark.length,e),n);parent.append(n);i=e+mark.length;hit=true;break}}
   }
   if(hit)continue;
   buf+=text[i++];
  }
  flush();
 }
 function format(src){
  const out=document.createDocumentFragment(),lines=String(src??'').replace(/\r\n?/g,'\n').split('\n');
  let i=0;
  while(i<lines.length){
   const ln=lines[i];
   if(/^```/.test(ln)){const buf=[];i++;while(i<lines.length&&!/^```/.test(lines[i]))buf.push(lines[i++]);if(i<lines.length)i++;out.append(mk('pre',{},mk('code',{},buf.join('\n'))));continue}
   if(!ln.trim()){i++;continue}
   const h=/^(#{1,3})\s+(.+)$/.exec(ln);
   if(h){const n=mk({1:'h3',2:'h4',3:'h5'}[h[1].length]);inline(h[2],n);out.append(n);i++;continue}
   if(/^>\s?/.test(ln)){const q=mk('blockquote');let k=0;while(i<lines.length&&/^>\s?/.test(lines[i])){if(k++)q.append(mk('br'));inline(lines[i++].replace(/^>\s?/,''),q)}out.append(q);continue}
   if(/^-\s+/.test(ln)){const ul=mk('ul');while(i<lines.length&&/^-\s+/.test(lines[i])){const li=mk('li');inline(lines[i++].replace(/^-\s+/,''),li);ul.append(li)}out.append(ul);continue}
   const para=[];
   while(i<lines.length&&lines[i].trim()&&!/^```/.test(lines[i])&&!/^#{1,3}\s+/.test(lines[i])&&!/^>\s?/.test(lines[i])&&!/^-\s+/.test(lines[i]))para.push(lines[i++]);
   const p=mk('p');para.forEach((t,k)=>{if(k)p.append(mk('br'));inline(t,p)});out.append(p);
  }
  return out;
 }
 window.formatText=format;
})();
