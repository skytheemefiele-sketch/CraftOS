const CACHE='craftos-shell-v2';
const CORE=['/','/index.html','/manifest.webmanifest'];

self.addEventListener('install',event=>{
  event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(CORE)).then(()=>self.skipWaiting()));
});

self.addEventListener('activate',event=>{
  event.waitUntil(caches.keys()
    .then(keys=>Promise.all(keys.filter(key=>key.startsWith('craftos-shell-')&&key!==CACHE).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim()));
});

self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  const url=new URL(request.url);
  if(url.origin!==self.location.origin)return;

  // Never cache API responses: they may contain private account or project data.
  if(url.pathname.startsWith('/api/'))return;

  if(request.mode==='navigate'){
    event.respondWith(fetch(request).then(async response=>{
      if(response.ok){const cache=await caches.open(CACHE);await cache.put(request,response.clone());await cache.put('/index.html',response.clone());}
      return response;
    }).catch(async()=>{
      const cached=await caches.match(request)||await caches.match('/index.html');
      return cached||new Response('CraftOS is not available offline yet. Open it once while connected.',{status:503,headers:{'Content-Type':'text/plain'}});
    }));
    return;
  }

  // Cache only browser-executable/static assets, not arbitrary same-origin data.
  if(!['script','style','image','font','worker'].includes(request.destination))return;
  event.respondWith(caches.match(request).then(async cached=>{
    if(cached)return cached;
    const response=await fetch(request);
    if(response.ok)await caches.open(CACHE).then(cache=>cache.put(request,response.clone()));
    return response;
  }));
});
