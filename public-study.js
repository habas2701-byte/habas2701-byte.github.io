/* This file only consumes bounded, public data, never executable code.
   A phone cannot write to the publisher or affect the selection of topics. */
function makePublicStudy({store,enabled,receive,now=Date.now,read=fetch}){
  const key="auron.public.exercises.1";
  let saved=null,error="",job=null,next=0;
  function clean(data){
    if(data?.format!=="auron-exercises-1"||!Number.isSafeInteger(data.round)||data.round<1||
       !Number.isSafeInteger(data.time)||data.time<=0||data.time>now()+300000||
       !Array.isArray(data.operations?.entries)||data.operations.entries.length>24||
       !data.operations.entries.length||!Array.isArray(data.graph))throw Error("Invalid round");
    const graph=StudyGraph.clean(data.graph);
    const entries=OperationLab.restored(data.operations);
    if(entries.length!==data.operations.entries.length)throw Error("Invalid rule");
    return {format:data.format,round:data.round,time:data.time,graph,operations:{version:1,entries}};
  }
  function apply(record){
    receive(record.graph,record.operations.entries);
    saved=record;error="";
  }
  try{
    const raw=store().getItem(key);
    if(raw&&raw.length<=450000)apply(clean(JSON.parse(raw)));
  }catch{error="Previous exercises unavailable.";}
  function cancel(){job?.abort();job=null;next=0;}
  function clear(){
    cancel();receive([],[]);saved=null;error="";
    store().removeItem(key);
  }
  async function check(force=false){
    if(job||!enabled()||(!force&&now()<next))return false;
    const active=job=new AbortController(),timer=setTimeout(()=>active.abort(),18000);
    next=now()+180000;
    try{
      const response=await read("/background.json",{method:"GET",credentials:"omit",cache:"no-store",
        referrerPolicy:"no-referrer",redirect:"error",signal:active.signal});
      if(!response.ok||response.redirected||Number(response.headers.get("content-length"))>450000)throw Error();
      const raw=await response.text();
      if(raw.length>450000)throw Error();
      const record=clean(JSON.parse(raw));
      if(job!==active||active.signal.aborted||!enabled())return false;
      if(saved&&record.time<saved.time)throw Error();
      if(!saved||record.time>saved.time){
        store().setItem(key,JSON.stringify(record));
        apply(record);
      }
      error="";next=now()+900000;
      return true;
    }catch{
      if(job===active)error="Couldn’t refresh public exercises. Saved lessons are still available.";
      return false;
    }finally{
      clearTimeout(timer);if(job===active)job=null;
    }
  }
  function status(){
    const age=saved?now()-saved.time:0;
    return {saved,error,busy:!!job,late:age>18*3600000};
  }
  return {status,check,cancel,clear};
}
