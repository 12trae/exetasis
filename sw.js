// Cache only this application's static files. New builds install atomically.
const PREFIX='eoppep-v2-'+self.registration.scope+'-', CACHE=PREFIX+'0633db48a8d726';
const ASSETS=["./", "./index.html", "./style.css", "./questions.js", "./app.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png"];
self.addEventListener('install',event=>event.waitUntil((async()=>{const cache=await caches.open(CACHE);await cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})));})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{const r=event.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;const known=ASSETS.some(path=>new URL(path,self.registration.scope).href===u.href);if(!known&&r.mode!=='navigate')return;event.respondWith((async()=>{const c=await caches.open(CACHE);if(r.mode==='navigate')return (await c.match('./index.html'))||fetch(r);return (await c.match(r))||fetch(r);})());});
