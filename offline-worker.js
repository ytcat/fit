/* Optional complete offline pack. Installed only after the player requests it. */
const CACHE='ringfighter-offline-v22261-20261225DEV22261',STREET='ringfighter-street-1',MARKET_CAST='ringfighter-market-cast-1';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const response=await fetch('./offline-manifest.json',{cache:'no-store'});if(!response.ok)throw Error('Offline manifest unavailable');const manifest=await response.json();
 if(manifest.version!=='v22261-20261225DEV22261'||!Array.isArray(manifest.urls)||manifest.urls.some(url=>!url.startsWith('./')||url.includes('..')))throw Error('Invalid offline manifest');
 const cache=await caches.open(CACHE);try{await cache.addAll(manifest.urls);}catch(error){await caches.delete(CACHE);throw error;}await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{const keys=(await caches.keys()).filter(k=>k.startsWith('ringfighter-offline-'));for(const key of keys.slice(0,-2))if(key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{if(event.request.method!=='GET'||new URL(event.request.url).origin!==self.location.origin)return;
 // Full-size Market characters are not part of the shell/offline install.
 // A previously visited scene can reuse an exact loaded version, without mixing versions.
 if(/\/assets\/models\/(?:hazel\/hazel_game|wolf\/wolf_game)\.glb$/.test(new URL(event.request.url).pathname)){
  event.respondWith((async()=>{
   let store;try{store=await caches.open(MARKET_CAST);const hit=await store.match(event.request);if(hit)return hit;}catch{}
   const response=await fetch(event.request);
   if(response.ok&&store){
    try{const copy=response.clone();await store.delete(event.request,{ignoreSearch:true});await store.put(event.request,copy);}catch{}
   }
   return response;
  })());return;
 }
 // GOTR-0089: the street models (~19 MB) are not in the pack; each is kept in its own cache the first time a film uses it; a new ?v= of a model replaces the older copy
 if(/\/assets\/street\/[^?]+\.glb$/.test(new URL(event.request.url).pathname)){event.respondWith((async()=>{const street=await caches.open(STREET);const hit=await street.match(event.request);if(hit)return hit;if(new URL(event.request.url).pathname.includes('/market-stalls-v1/')){const pack=await caches.open(CACHE);const approved=await pack.match(event.request);if(approved)return approved;}let response;try{response=await fetch(event.request);}catch(error){const older=await street.match(event.request,{ignoreSearch:true});if(older)return older;throw error;}if(response.ok){const copy=response.clone();street.delete(event.request,{ignoreSearch:true}).then(()=>street.put(event.request,copy)).catch(()=>{});}return response;})());return;}
 event.respondWith((async()=>{const cache=await caches.open(CACHE);if(event.request.mode==='navigate'){try{const response=await fetch(event.request);if(response.ok)return response;}catch{}return await cache.match('./index.html')||Response.error();}const url=new URL(event.request.url);
  if(url.pathname.endsWith('/adventure/gloryland-map.js')&&url.searchParams.has('storyRetry')){
   try{const response=await fetch(event.request);if(response.ok)return response;}catch{}
   // Match the exact packed map version, not an arbitrary earlier query.
   url.searchParams.delete('storyRetry');return await cache.match(url.href)||Response.error();
  }
  return await cache.match(event.request)||fetch(event.request);})());
});
