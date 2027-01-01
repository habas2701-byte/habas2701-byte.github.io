/* This store is private to the installed app. No account or upload path. */
function makeStudyDevice({store,library,allowed,online,now=Date.now,read=fetch}){
  const key="auron.study.1",pauseKey=key+".paused";
  let model,basis,cycle=StudyCycle.empty(),task=null,problem="",raw=null,reason=null;
  function refresh(){
    try{
      const latest=store().getItem(key);
      if(latest!==raw){
        cycle=StudyCycle.parse(JSON.parse(latest));raw=latest;basis=reason=null;
      }
    }catch{problem="Study storage is unavailable or needs a reset.";}
  }
  function train(){
    refresh();
    const records=library(),fingerprint=JSON.stringify(records.filter(OrbWeb.isAuto));
    if(model&&basis===fingerprint)return model;
    const terms=new Set(records.filter(OrbWeb.isAuto).map(r=>r.topic));
    const saved=[...terms].map(t=>OrbWeb.recall(records,t)).filter(Boolean);
    const tracked=new Set(cycle.watches.map(w=>w.term.toLowerCase()));
    const all=[...cycle.lessons.filter(d=>tracked.has(d.term.toLowerCase())),...saved,...cycle.lessons];
    model=AuronStudy.train(all,model);
    basis=fingerprint;
    return model;
  }
  function paused(){
    try{return store().getItem(pauseKey)==="yes";}catch{return true;}
  }
  function cancel(){const old=task;task=null;old?.abort();}
  function pause(on){cancel();store().setItem(pauseKey,on?"yes":"no");}
  function save(next){
    if(store().getItem(key)!==raw)throw Error("Another window updated study.");
    const json=JSON.stringify(next);
    if(json.length>450000)throw Error("Study full");
    store().setItem(key,json);
    raw=json;cycle=next;basis=reason=null;problem="";train();
  }
  function follow(term,on){
    refresh();
    if(!on&&!cycle.watches.some(w=>w.term.toLowerCase()===term.toLowerCase()))return;
    cancel();save(StudyCycle.follow(cycle,term,on));
  }
  async function check(force=false,term=""){
    refresh();
    const w=term?cycle.watches.find(x=>x.term.toLowerCase()===term.toLowerCase()):
      cycle.watches.filter(x=>x.next<=now()).sort((a,b)=>a.next-b.next)[0];
    if(task||paused()||!allowed()||!online()||term&&!w||!w&&!force&&!StudyCycle.due(cycle,now()))return false;
    const job=task=new AbortController();
    try{
      const next=w?await StudyCycle.review(cycle,w,now(),job.signal,read):
        await StudyCycle.advance(cycle,now(),job.signal,read,interest());
      if(job.signal.aborted||!allowed()||!online()||paused())return false;
      const retry=w?next.watches.find(x=>x.term===w.term).status==="unavailable":next.step===cycle.step;
      save(next);
      if(retry)problem="Search services unavailable. Auron will try again later.";
      return !retry;
    }catch{if(!job.signal.aborted)problem="Study interrupted. Check storage and internet access.";return false;}
    finally{if(task===job)task=null;}
  }
  function importFile(data){
    cancel();refresh();
    const imported=StudyCycle.parse(data);
    if(!imported.lessons.length&&!imported.graph.length)throw Error("Empty study");
    const next=StudyCycle.merge(cycle,imported.lessons);
    if(next===cycle)throw Error("Study regression");
    save(StudyCycle.attach({...next,step:cycle.lessons.length?cycle.step:imported.step},imported.graph));
  }
  function clear(){
    pause(true);store().removeItem(key);
    raw=null;cycle=StudyCycle.empty();model=basis=reason=null;problem="";
  }
  function find(text){
    const trained=train();
    const direct=cycle.lessons.find(d=>d.term.toLowerCase()===text.toLowerCase());
    if(direct)return direct;
    if(/\b(?:except|not|never|instead|without|latest|price|today|current|news|versus|vs)\b|\d/i.test(text))return null;
    return AuronStudy.match(trained,text);
  }
  function interest(){
    // Only numeric article IDs from public Wikipedia results qualify.
    // Ignore personal records, prompts, titles and body text.
    if(cycle.step%2)return "";
    for(const row of library()){
      if(!OrbWeb.isAuto(row)||!row.claim.startsWith("Web · Wikipedia · "))continue;
      const id=StudyGraph.page({provider:"Wikipedia",url:row.source});
      if(id&&!cycle.recent.includes("W"+id))return id;
    }
    return "";
  }
  let publicNodes=[];
  function usePublic(nodes){publicNodes=StudyGraph.clean(nodes);reason=null;}
  function graph(){
    refresh();
    if(reason)return reason;
    const local=new Set(cycle.graph.map(n=>n.id));
    return reason=StudyGraph.compile([...cycle.graph,...publicNodes.filter(n=>!local.has(n.id))]);
  }
  function ask(text,get){
    const m=text.trim().replace(/[.!?]+$/,"").match(/^(?:how (?:is|are) (.+?) (?:related|connected) to (.+?)|what connects (.+?) (?:and|to) (.+?))$/i);
    if(m&&get)return graph().connect(m[1]||m[3],m[2]||m[4],get("links"),MethodLab.execute);
    return graph().ask(text);
  }
  function status(){
    const m=train();
    const r=graph(),lead=StudyGraph.plan(cycle);
    return {accepted:[...m.accepted],tested:m.items.length,lessons:cycle.lessons,watches:cycle.watches,paused:paused(),
      nodes:cycle.graph.length,paths:r.multi,rules:r.rules.length,example:r.example,
      next:interest()?"Explore a recent public lookup":lead.name+" · "+lead.reason,
      busy:!!task,problem:m.regression?"Kept the earlier model after a failed check.":problem};
  }
  return {train,check,cancel,pause,clear,status,find,ask,importFile,usePublic,follow};
}
