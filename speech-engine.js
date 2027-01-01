/* Only public, immutable program assets enter this cache. All microphone data
   goes straight to the dedicated local worker; there is no remote recognizer. */
function makeSpeechEngine(pack,host=globalThis,output=false){
  const key=output?"auron-british-v1":"auron-english-v1";
  const hash=async b=>Array.from(new Uint8Array(await host.crypto.subtle.digest("SHA-256",b)),
    x=>x.toString(16).padStart(2,"0")).join("");
  const total=pack.boot[1]+pack.files.reduce((n,f)=>n+f.parts.reduce((s,p)=>s+p[1],0),0);
  let worker=null,url=null,pending=null,active=null,id=0,idle;
  const stopped=()=>new DOMException("Voice stopped","AbortError");
  const unavailable=()=>Error("The offline voice couldn’t start. Close other tabs and try again.");
  function arm(){
    clearTimeout(idle);
    idle=setTimeout(()=>{if(!active&&!pending)dispose();},120000);
  }
  function dispose(reason=stopped()){
    clearTimeout(idle);
    worker?.terminate();worker=null;
    if(url)host.URL.revokeObjectURL(url);
    url=null;
    const turn=active,load=pending;
    pending=null;active=null;
    load?.controller.abort();
    load?.reject?.(reason);
    if(turn&&reason.name!=="AbortError")turn.fail(reason);
  }
  async function erase(){
    dispose();
    if(host.caches)await host.caches.delete(key);
  }
  async function prepare(signal,progress=()=>{},saveOnly=false){
    if(signal.aborted)throw stopped();
    if(saveOnly&&(worker||pending||active))return;
    if(worker&&!pending){arm();return;}
    if(pending)dispose();
    if(!host.crypto?.subtle||!host.caches||!host.Worker||!host.WebAssembly||!host.DecompressionStream)
      throw Error("Offline speech needs a recent browser with website storage enabled. You can still type below.");
    const job={controller:new AbortController()};
    pending=job;
    const cancel=()=>{if(job===pending)dispose();};
    signal.addEventListener("abort",cancel,{once:true});
    const check=()=>{if(job!==pending||signal.aborted)throw stopped();};
    let read=0,alarm;
    function waitFor(message,buffers=[],delay=30000){
      check();
      return new Promise((resolve,reject)=>{
        job.resolve=resolve;job.reject=reject;
        alarm=setTimeout(()=>{if(job===pending)dispose(unavailable());},delay);
        worker.postMessage(message,buffers);
      }).finally(()=>{clearTimeout(alarm);job.resolve=job.reject=null;});
    }
    try{
      const cache=await host.caches.open(key);
      async function asset([digest,size],ext="bin"){
        check();
        const path=(output?"/butler/":"/voice/")+digest.slice(0,24)+"."+ext;
        const checked=async response=>{
          if(!response?.ok||response.redirected)return null;
          const bytes=await response.arrayBuffer();
          return bytes.byteLength===size&&await hash(bytes)===digest?bytes:null;
        };
        let bytes=await checked(await cache.match(path));
        check();
        if(!bytes){
          if(host.navigator?.onLine===false)throw Error("Part of the English voice is missing. Reconnect once to finish saving it.");
          const timer=setTimeout(()=>job.controller.abort(),60000);
          try{
            const response=await host.fetch(path,{credentials:"omit",redirect:"error",cache:"no-store",signal:job.controller.signal});
            bytes=await checked(response);
            if(!bytes)throw Error("Incomplete voice download");
          }catch{check();throw Error("Voice download interrupted. Reconnect and retry to resume.");}
          finally{clearTimeout(timer);}
          check();
          try{await cache.put(path,new Response(bytes,{headers:{"Content-Type":"application/octet-stream"}}));}
          catch{throw Error("I couldn’t save voice on this device. Check available storage and try again.");}
        }
        check();
        read+=size;progress(Math.floor(100*read/total));
        return bytes;
      }
      const code=await asset(pack.boot,"js");
      check();
      if(saveOnly){
        // On startup save verified static files one at a time. Avoid holding
        // the neural runtime in memory alongside microphone recognition.
        for(const file of pack.files)for(const part of file.parts)await asset(part);
        check();pending=null;return;
      }
      url=host.URL.createObjectURL(new Blob([code],{type:"text/javascript"}));
      const mine=worker=new host.Worker(url);
      mine.onerror=e=>{e.preventDefault?.();if(mine===worker)dispose(unavailable());};
      mine.onmessage=({data})=>{
        if(mine!==worker)return;
        if(data.type==="fault"){dispose(unavailable());return;}
        if(data.type==="mounted"||data.type==="ready"){job.resolve?.();return;}
        if(!active||data.id!==active.id)return;
        if(data.type==="partial")active.partial(data.text);
        if(data.type==="final"){
          const turn=active;active=null;arm();
          turn.done(output?data.audio:data.words);
        }
      };
      for(const {name,size,parts} of pack.files){
        const data=[];
        // Fetch the larger optional model in small batches. Keep each verified
        // part so a network interruption never restarts the entire download.
        const batch=name==="expression"?3:1;
        for(let i=0;i<parts.length;i+=batch){
          data.push(...await Promise.all(parts.slice(i,i+batch).map(part=>asset(part))));
        }
        await waitFor({type:"mount",name,size,data},data);
      }
      await waitFor({type:"build"});
      check();pending=null;arm();
    }catch(error){
      if(job===pending)dispose();
      throw error;
    }finally{
      signal.removeEventListener("abort",cancel);
    }
  }
  function begin(rate,{done,partial,fail,wakeOnly=false}){
    if(output||!worker||pending||active)throw unavailable();
    clearTimeout(idle);
    const turn=active={id:++id,done,partial,fail};
    const send=(type,fields={},transfer=[])=>{
      if(turn===active)worker.postMessage({type,id:turn.id,...fields},transfer);
    };
    send("begin",{rate,wakeOnly});
    return {
      pcm:frame=>send("pcm",{frame},[frame.buffer]),
      end:()=>send("end"),
      cancel(){if(active===turn){send("cancel");active=null;arm();}}
    };
  }
  function render(text,{done,fail,pace=1,delivery="neutral"}){
    if(!output||!worker||pending||active)throw unavailable();
    clearTimeout(idle);
    const turn=active={id:++id,done,fail};
    worker.postMessage({type:"render",id:turn.id,text,pace,delivery});
    return {cancel(){if(active===turn){active=null;arm();}}};
  }
  return {prepare,begin,render,dispose,erase,ready:()=>!!worker&&!pending,mb:Math.ceil(total/1e6)};
}
