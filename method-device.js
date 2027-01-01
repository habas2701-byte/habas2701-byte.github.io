/* The device never imports a program from research, user input or a backup. */
function makeMethodDevice({storage,worker,random,now=Date.now}){
  const key="auron.reasoning.v1",interval=6*3600000;
  let report=null,task=null,problem="",terminate=null;
  const quick=new Map(),verified=new Set(),personal=new Map(),personalKey=key+".operations";
  try{
    const raw=storage().getItem(key);
    if(raw&&raw.length<=128000){
      const saved=JSON.parse(raw);
      if(saved.version===1&&Number.isInteger(saved.rounds)&&saved.rounds>0&&
        Number.isFinite(saved.time)&&saved.time<=now()&&MethodLab.kinds.every(k=>{
          const r=saved.results[k];
          return Number.isInteger(r.tried)&&Number.isInteger(r.programs)&&
            (r.program===null||MethodLab.valid(r.program));
        }))report=saved;
      if(report?.expansion){
        const x=report.expansion,entries=OperationLab.restored(x);
        if(!entries.length||entries.length!==x.entries.length||!Array.isArray(x.added)||
          !Number.isSafeInteger(x.passed)||!Number.isSafeInteger(x.repairs))delete report.expansion;
        else report.expansion={...x,entries};
      }
    }
    const extra=storage().getItem(personalKey);
    if(extra&&extra.length<30000)for(const item of OperationLab.restored(JSON.parse(extra)).slice(-8))personal.set(item.code,item);
  }catch{problem="Saved methods were unavailable. Rebuilding locally.";}
  function get(kind){
    if(!MethodLab.kinds.includes(kind))return null;
    if(quick.has(kind))return quick.get(kind);
    let p=report?.results[kind].program;
    if(p&&!verified.has(kind)){
      const test=MethodLab.exam(kind,p,55611);
      if(test.passed!==test.total)p=null;
      else verified.add(kind);
    }
    if(!p){
      p=MethodLab.learn(kind,null,random()).program;
      if(!p)p=MethodLab.round(report,random()).results[kind].program;
      quick.set(kind,p);
    }
    return p;
  }
  let shared=new Map();
  function usePublic(entries){
    shared=new Map(OperationLab.restored({version:1,entries}).map(e=>[e.code,e]));
  }
  function operation(code){
    if(!OperationLab.spec(code))return null;
    const known=key=>personal.get(key)||report?.expansion?.entries?.find(e=>e.code===key)||shared.get(key);
    const existing=known(code);
    if(existing&&OperationLab.audit(code,existing.table).ok)return existing;
    let result;
    try{result=OperationLab.learn(code,code.split("&").map(known));}catch{return null;}
    if(!result||!OperationLab.audit(code,result.table).ok)return null;
    const {witnesses,...op}=result;
    personal.set(code,op);
    if(personal.size>8)personal.delete(personal.keys().next().value);
    try{storage().setItem(personalKey,JSON.stringify({version:1,entries:[...personal.values()]}));}
    catch{problem="This method will last until Auron closes.";}
    return op;
  }
  function run(force=false){
    if(task)return task;
    if(!force&&report?.expansion?.version===OperationLab.version&&now()-report.time<interval)return Promise.resolve(report);
    const previous=report,seed=random();
    let resolve;
    const active=task=new Promise(done=>{resolve=done;});
    let w,limit;
    function finish(next){
      if(task!==active)return;
      clearTimeout(limit);w?.terminate();task=terminate=null;
      if(next){
        report={...next,time:now()};
        verified.clear();quick.clear();problem="";
        try{storage().setItem(key,JSON.stringify(report));}
        catch{problem="Storage unavailable. Results will last until Auron closes.";}
      }
      resolve(report);
    }
    terminate=()=>finish(null);
    const fail=()=>{
      if(task!==active)return;
      problem="The local experiment stopped. Any previous methods are still available.";
      finish(null);
    };
    try{
      w=worker();limit=setTimeout(fail,25000);
      w.onmessage=e=>finish(e.data);w.onerror=fail;
      w.postMessage({previous,seed});
    }catch{fail();}
    return active;
  }
  function clear(){
    terminate?.();report=null;quick.clear();verified.clear();problem="";
    personal.clear();
    try{storage().removeItem(key);storage().removeItem(personalKey);}catch{}
  }
  return {get,operation,usePublic,run,clear,cancel:()=>terminate?.(),status:()=>({report,problem,busy:!!task})};
}
