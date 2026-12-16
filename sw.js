// Keeps the app working offline and isolates the page so recognition can use several CPU threads.
const C='food-scanner-v1',BIG=/\/(model|vendor)\//;
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('food-scanner-')&&k!=C)await caches.delete(k);
  await self.clients.claim();
})()));
const iso=r=>{const h=new Headers(r.headers);h.set('Cross-Origin-Opener-Policy','same-origin');h.set('Cross-Origin-Embedder-Policy','require-corp');return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h})};
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!='GET'||u.origin!=location.origin)return;
  e.respondWith((async()=>{
    const c=await caches.open(C);
    if(BIG.test(u.pathname)){const h=await c.match(e.request);if(h)return iso(h)}
    try{const r=await fetch(e.request);if(r.status==200)e.waitUntil(c.put(e.request,r.clone()).catch(()=>{}));return iso(r)}
    catch(x){const h=await c.match(e.request);if(h)return iso(h);throw x}
  })());
});
