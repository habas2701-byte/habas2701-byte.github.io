// Device-only progress. Store simulated observations and scores, never user examples.
function evolutionDevice(store,clock=Date.now){
  const key="auron.evolution.317";
  let cache=null;
  function read(){
    if(cache)return cache;
    try{
      const data=store()?.getItem(key);
      if(!data||data.length>50000)throw Error();
      const {time,history,examples}=JSON.parse(data);
      if(!(Number.isFinite(time)&&time>=0&&time<=clock())||!Array.isArray(history)||history.length>24||
        !history.every(h=>[0,4,8,12].includes(h.width)&&typeof h.success==="boolean"&&Number.isInteger(h.correct)&&h.correct>=0&&h.correct<=32&&typeof h.rule==="string")||
        !Array.isArray(examples)||examples.length>2)throw Error();
      for(const e of examples){
        Independent40.validate(e);
        if(e.target!=="practice"||e.rows.length!==32||e.fields.join()!=="x,y")throw Error();
      }
      return cache={time,history,examples};
    }catch{return cache={time:0,history:[],examples:[]};}
  }
  function advance(seed,manual=false){
    const old=read();
    if(!manual&&old.history.length&&clock()-old.time<21600000)return old;
    const {table,...stats}=Cognition317.practice(seed,old.history);
    const examples=old.examples.slice();
    if(table){
      const shape=stats.rule.includes("sqrt");
      const prev=examples.findIndex(e=>Cognition317.learn(e).rule?.includes("sqrt")===shape);
      if(prev>=0)examples.splice(prev,1);
      examples.push(table);
    }
    cache={time:clock(),history:[...old.history,stats].slice(-24),examples:examples.slice(-2)};
    try{store()?.setItem(key,JSON.stringify(cache));}catch{cache.temporary=true;}
    return cache;
  }
  function skills(){return read().examples.map(e=>({...Cognition317.learn(e),target:"practice formula"})).filter(e=>e.ok&&e.kernel);}
  function clear(){store()?.removeItem(key);cache=null;}
  return {advance,read,skills,clear};
}
function evolutionBranch(body,device,enabled,reopen){
  const data=device.read(),last=data.history.at(-1),d=add(body,"details","","flow-evidence");
  add(d,"summary","Cognitive Evolution · "+data.history.length+" recent rounds");
  add(d,"small","On this device only. Each round tests a new formula and a smooth curve. The results are simulations.");
  if(last){
    add(d,"p",last.rule+" · "+last.correct+"/32 fresh answers. "+last.tried+" expressions tested.");
    add(d,"p",last.width?"Neural estimate · "+last.width+" hidden units. "+(last.success?"Passed":"Failed")+" the 5% maximum error check. "+(last.reason||""):"No neural fit accepted. "+last.reason);
    add(d,"small",data.examples.length+" reusable practice tables. Widths ranked by recent reliability: "+Cognition317.prior(data.history).map(a=>a.width).join(", ")+". Training and validation use separate rows.");
    if(data.temporary)add(d,"small","Storage unavailable. This round is temporary.");
  }
  if(enabled)button(d,"Run experiment",()=>{
    device.advance(crypto.getRandomValues(new Uint32Array(1))[0],true);reopen(true);
  },"flow-link");
  else add(d,"small","Resume independent study to run experiments.");
  if(last)button(d,"Forget experiments",()=>{
    if(confirm("Clear practice formulas and scores on this device?")){device.clear();reopen(true);}
  },"flow-link");
  return d;
}
