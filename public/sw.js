const C='eelam-shell-v5';
const SHELL=['/','/style.css','/extra.css','/tourism.css','/gov.js','/extra.js','/services.js','/law.js','/election.js','/format.js','/tourism.js','/manifest.webmanifest','/icons/icon-192.png','/icons/icon-maskable-512.png','/apple-touch-icon.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)).catch(()=>{}))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{
 const r=e.request;
 if(r.method!=='GET')return;
 const u=new URL(r.url);
 if(u.origin!==self.location.origin)return;
 if(u.pathname.startsWith('/api/')||u.pathname.startsWith('/login')||u.pathname.startsWith('/callback'))return;
 if(r.mode==='navigate'){
  e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();e.waitUntil(caches.open(C).then(x=>x.put('/',c)))}return res}).catch(()=>caches.match('/')));
  return;
 }
 if(SHELL.includes(u.pathname))e.respondWith(fetch(r).then(res=>{if(res.ok){const c=res.clone();e.waitUntil(caches.open(C).then(x=>x.put(u.pathname,c)))}return res}).catch(()=>caches.match(u.pathname)));
});
