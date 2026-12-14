const CACHE="ivi-glass-v10";
const CORE=["./","./index.html","./manifest.json","./css/main.css","./js/app.js","./js/core/db.js","./assets/icon.svg"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE)));self.skipWaiting();});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener("fetch",e=>{const r=e.request;if(r.method!=="GET"||new URL(r.url).origin!==self.location.origin)return;e.respondWith((async()=>{const c=await caches.match(r);if(c)return c;try{const v=await fetch(r);if(v.ok)caches.open(CACHE).then(x=>x.put(r,v.clone()));return v;}catch{return r.mode==="navigate"?caches.match("./index.html"):new Response("Offline",{status:503});}})());});
