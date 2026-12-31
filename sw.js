const CACHE='united-v1';
const core=['./','index.html','app.js','style.css','manifest.webmanifest','assets/stands.webp','teams/360.png',
  'assets/inter-latin-wght-normal.woff2','assets/inter-vietnamese-wght-normal.woff2',
  'assets/barlow-condensed-latin-800-italic.woff2','assets/barlow-condensed-latin-800-normal.woff2'];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(core);
  await cache.add('data.json');
  const data=await (await cache.match('data.json')).json();
  const next=data.games.items.filter(m=>m.status==='pre').slice(0,4);
  const icons=next.map(m=>m.home.id==='360'?m.away.id:m.home.id);
  await Promise.allSettled(icons.map(id=>cache.add('teams/'+id+'.png')));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('united-')&&k!==CACHE).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET'||!request.url.startsWith(self.registration.scope)||request.url.endsWith('.ics'))return;
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE);
    const key=request.mode==='navigate'?'./':request;
    const cached=await cache.match(key);
    const data=request.url.endsWith('/data.json');
    if(cached&&!data) return cached;
    try {
      const response=await fetch(request);
      if(!response.ok)throw new Error('Unavailable');
      await cache.put(key,response.clone());
      return response;
    } catch {
      if(cached) return new Response(cached.body,{headers:{'Content-Type':'application/json','X-Offline':'1'}});
      return Response.error();
    }
  })());
});
