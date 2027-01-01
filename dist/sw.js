const RELEASE="77e6eefdcd6b238c0657e865", FILES={"/":null,"/core/launch-9b92a675f32941364c3e.js":"9b92a675f32941364c3ea3ec989598ec3c38996815576bd654cdaa2cdb13166f","/core/decoder-fd860d175831685b7d90.js":"fd860d175831685b7d90a2b9e8efa5352c1844f1a2e0607664fd98615583dabf","/core/decoder20-7e7e879e8d51440d6057.js":"7e7e879e8d51440d6057dd92e3b7b07834995011621c2faac79c6fce53b65d57","/core/encoder21-4e9bfb1c46623d4955a2.js":"4e9bfb1c46623d4955a240ffe8c3893850b7fbecc92a6a751bbd21ff519db58c","/core/context22-e9fc1f6f9ea907161e89.js":"e9fc1f6f9ea907161e89c0d28c306a139e5f020837c3aa869eb6e1a90bd4e7ac","/core/context23-2b8c671c247c58c47756.js":"2b8c671c247c58c477565c5bf49c29e34378c177b8471b72d27c992f67c49a56","/human-80810bfb6db4b7201fa03732.bin":"80810bfb6db4b7201fa03732c861e88860ae38a554acb671bd3aa66b0ac9018a","/VOICE-NOTICES.txt":"12fc57992966684784c969f75d02cf9743dd73c13b30ddd33891a18582f56fbd","/BUTLER-NOTICES.txt":"16ca79eac6faaf55c6b364ada1f2a17f4bc42b512661ee7d1d6161df51c306f1","/Auron.js":"0f0760ed1fe4757e5c93fd704861575f46c34155db066f026612ffd51f180935","/core/methods-8d09b72f22f1645109b1.js":"8d09b72f22f1645109b14166a74fb10ce39f416d1142c66b44403b3d0704cae1","/core/auron-915b1feb94a7d9210003.js":"915b1feb94a7d92100035f17affbe25baf3ce675ab7b4394708b2421ad540cf6","/app.webmanifest":"72e4749ca49e2bace093763fb58fdc14ec6c3ee0f843b9829058052df611c3de","/genesis-180.png":"c06af0a86583d540f3501c206f69dfcfb92bc514ec346a7fab6f91acd0062e2c","/genesis-192.png":"b5462d281c6c047be73084f52ea6187439c468c3f71317a3c88c2e86318a174d","/genesis-512.png":"8d833d189f5a76300b499089818ed4d42d2c792b3188672e38f7560ce683f169"};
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
