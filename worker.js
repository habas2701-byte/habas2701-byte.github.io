/* The build prepends RELEASE and FILES. A partial installation must never
   displace the last working offline release. No user data goes in this cache. */
const prefix = "auron-phone-";
const activeName = prefix + RELEASE;
const absolute = path => new URL(path, self.location.origin).href;
const sha = async bytes => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",bytes)),n=>n.toString(16).padStart(2,"0")).join("");
async function acquire(cache,path,digest) {
  const immutable = path.startsWith("/core/");
  const request = new Request(absolute(path), {cache:immutable?"force-cache":"no-store", credentials:"omit",redirect:"error"});
  // Content-addressed code can be reused across updates, including the large
  // local language packs. Mutable files are always read from the new deployment.
  const reuse = immutable ? await caches.match(request) : null;
  let response = reuse || await fetch(request);
  const valid = async r=>r.status===200 && !r.redirected && (!digest || await sha(await r.clone().arrayBuffer())===digest);
  let verified=await valid(response);
  if(immutable && !verified){
    response=await fetch(new Request(request,{cache:"reload"}));
    verified=await valid(response);
  }
  if(!verified) throw Error("Incomplete release");
  if(path==="/"){
    const html = await response.clone().text();
    if(!html.includes('name="genesis-release" content="'+RELEASE+'"') ||
       !Object.keys(FILES).filter(u=>u.startsWith("/core/")).every(u=>html.includes('"'+u+'"')))
      throw Error("Release is still changing");
  }
  await cache.put(absolute(path),response);
}
async function install(){
  const cache=await caches.open(activeName);
  try{
    for(const [path,digest] of Object.entries(FILES))await acquire(cache,path,digest);
  }catch(error){
    await caches.delete(activeName);
    throw error;
  }
  await self.skipWaiting();
}
self.addEventListener("install",event=>event.waitUntil(install()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  await self.clients.claim();
  for(const name of await caches.keys()){
    if(name.startsWith(prefix)&&name!==activeName)await caches.delete(name);
  }
  for(const client of await self.clients.matchAll({type:"window"})){
    client.postMessage({type:"auron-active",release:RELEASE});
  }
})()));
self.addEventListener("message",event=>{
  if(event.data?.type==="auron-version")event.source?.postMessage({type:"auron-active",release:RELEASE});
});
self.addEventListener("fetch",event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=="GET"||u.origin!==self.location.origin)return;
  // Never intercept live metadata, user files, searches, or API requests.
  const path=u.pathname==="/index.html" ? "/" : u.pathname;
  if(!Object.hasOwn(FILES,path)||(u.search&&path!=="/"))return;
  event.respondWith((async()=>{
    const cache=await caches.open(activeName);
    const saved=await cache.match(absolute(path));
    if(saved)return saved;
    const response=await fetch(req);
    return response;
  })());
});
