const CACHE_NAME = "ivi-cache-v1";
const CORE = ["./","./index.html","./manifest.json","./css/main.css","./js/app.js","./js/core/db.js","./assets/icon.svg"];
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(CORE)));
  self.skipWaiting();
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    const keys=await caches.keys();
    await Promise.all(keys.filter(k=>k!==CACHE_NAME).map(k=>caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const req=event.request;
  if(req.method!=="GET"||new URL(req.url).origin!==self.location.origin)return;
  event.respondWith((async()=>{
    const cached=await caches.match(req);
    if(cached)return cached;
    try{
      const response=await fetch(req);
      if(response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(c=>c.put(req,copy));}
      return response;
    }catch{
      if(req.mode==="navigate")return caches.match("./index.html");
      return new Response("آفلاین هستید و این فایل هنوز ذخیره نشده است.",{status:503,headers:{"Content-Type":"text/plain; charset=utf-8"}});
    }
  })());
});
