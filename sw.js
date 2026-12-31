const CACHE='united-v1';
const core=['./','index.html','app.js','matches.js','news.js','style.css','manifest.webmanifest','assets/stands.webp','teams/360.png',
  'assets/inter-latin-wght-normal.woff2','assets/inter-vietnamese-wght-normal.woff2',
  'assets/barlow-condensed-latin-800-italic.woff2','assets/barlow-condensed-latin-800-normal.woff2'];

async function freshData(cache,file='data.json'){
  const controller=new AbortController();
  const stop=setTimeout(()=>controller.abort(),8500);
  try{
    const response=await fetch(file,{cache:'no-store',signal:controller.signal});
    if(!response.ok) throw Error();
    const data=await response.clone().json();
    if(file==='data.json'?(!data?.games?.items?.length || data.table?.items?.rows?.length!==20 || !data.news?.items?.length || !data.news.sources):!Object.keys(data).length)
      throw Error();
    await cache.put(file,response.clone()).catch(()=>{});
    return response;
  }catch{
    const saved=await cache.match(file);
    if(saved) return new Response(saved.body,{headers:{'Content-Type':'application/json','X-Offline':'1'}});
    throw Error('No cached data');
  }finally{clearTimeout(stop);}
}

self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  await cache.addAll(core.map(p=>new Request(p,{cache:'reload'})));
  const data=await (await freshData(cache)).json();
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
    if(request.url.endsWith('/data.json')) return freshData(cache);
    if(request.url.endsWith('/details.json')) return freshData(cache,'details.json');
    const key=request.mode==='navigate'?'./':request;
    const cached=await cache.match(key);
    if(cached) return cached;
    const response=await fetch(request);
    if(response.ok) await cache.put(key,response.clone()).catch(()=>{});
    return response;
  })());
});
