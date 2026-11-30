/* Poker Licznik — pamięć offline. */
const VERSION='4.7.10';
const SCOPE=new URL(self.registration.scope);
const APP=new URL('index.html',SCOPE);
const VERSION_FILE=new URL('version.json',SCOPE);
const CACHE_PREFIX='poker-licznik:'+SCOPE.href+':';
const CACHE=CACHE_PREFIX+VERSION;
const ASSETS=[APP.href,...['storage.js','deal.js?v='+VERSION,'manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'].map(path=>new URL(path,SCOPE).href)];
const NAVIGATION_TIMEOUT=4500;

self.addEventListener('install',event=>{
 // Zachowaj kompletny zestaw zasobów tej wersji.
 event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(url=>new Request(url,{cache:'reload'})))));
});
self.addEventListener('message',event=>{
 if(event.data?.type==='GET_VERSION')event.ports[0]?.postMessage({version:VERSION});
 if(event.data?.type==='SKIP_WAITING')event.waitUntil(self.skipWaiting());
});
self.addEventListener('activate',event=>{
 event.waitUntil((async()=>{
  const names=await caches.keys();
  await Promise.all(names.filter(name=>name.startsWith(CACHE_PREFIX)&&name!==CACHE).map(name=>caches.delete(name)));
  await self.clients.claim();
 })());
});

async function cachedResponse(request){
 try{
  const cache=await caches.open(CACHE);
  return await cache.match(request);
 }catch(error){
  return undefined;
 }
}

async function navigate(request){
 // Dokument offline pochodzi z instalacji workera, niezależnie od późniejszych odpowiedzi hostingu.
 const cached=await cachedResponse(APP.href);
 const controller=new AbortController();
 const timer=cached?setTimeout(()=>controller.abort(),NAVIGATION_TIMEOUT):null;
 try{
  const response=await fetch(request,{cache:'no-store',signal:controller.signal});
  if(cached&&(response.status>=500||response.status===408||response.status===429))return cached;
  return response;
 }catch(error){
  return cached||Response.error();
 }finally{
  if(timer!==null)clearTimeout(timer);
 }
}

self.addEventListener('fetch',event=>{
 const request=event.request;
 const url=new URL(request.url);
 if(request.method!=='GET'||url.origin!==SCOPE.origin)return;
 if(url.pathname===VERSION_FILE.pathname){
  event.respondWith(fetch(request,{cache:'no-store'}));
  return;
 }
 if(request.mode==='navigate'&&(url.pathname===SCOPE.pathname||url.pathname===APP.pathname)){
  event.respondWith(navigate(request));
  return;
 }
 if(ASSETS.includes(url.href))event.respondWith(cachedResponse(request).then(response=>response||fetch(request)));
});
