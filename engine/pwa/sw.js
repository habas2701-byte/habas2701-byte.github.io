// SHELL_VERSION is the digest of the current application and manifest.
const prefix="genesis-app-",cacheName=prefix+SHELL_VERSION;
const shell=["/","/app.webmanifest","/genesis-180.png","/genesis-192.png","/genesis-512.png"];
self.addEventListener("install",event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  for(const path of shell){
    const res=await fetch(path,{cache:"reload",credentials:"omit",redirect:"error"});
    if(!res.ok||res.type!=="basic"||(path==="/"&&!(await res.clone().text()).includes('name="genesis-release" content="'+SHELL_VERSION+'"')))throw Error("Invalid app shell");
    await cache.put(path,res);
  }
  await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil((async()=>{
  for(const name of await caches.keys())if(name.startsWith(prefix)&&name!==cacheName)await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener("fetch",event=>{
  const req=event.request,u=new URL(req.url);
  if(req.method!=="GET"||u.origin!==location.origin||u.search||!shell.includes(u.pathname))return;
  event.respondWith((async()=>{
    // Give a sleeping host a short time to send headers. The application
    // body may take much longer to arrive on a slow phone connection.
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),1800);
    try{
      const response=await fetch(req,{signal:controller.signal});
      if(response.status<500)return response;
      return await caches.match(req,{cacheName})||response;
    }catch(error){
      const fallback=await caches.match(req,{cacheName});
      if(!fallback)throw error;
      return fallback;
    }finally{
      clearTimeout(timer);
    }
  })());
});
