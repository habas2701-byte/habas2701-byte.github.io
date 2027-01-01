/* No privileges are gained by learning. Automatic work reads generated
   inputs only. Saving a personal demonstration is a separate decision. */
function makeAutodidact318(storage,now=Date.now){
  const key="auron.autodidact.318",P=Practice318,I=Induction318;
  const empty=()=>({time:0,round:0,practice:[],custom:[],recent:[],level:5,machine:null});
  const valid=s=>typeof s==="string"&&/^[a-z][a-z0-9 -]{1,30}$/i.test(s);
  function open(){
    const token=storage()?.getItem(key)||"";
    if(!token)return {token,data:empty()};
    if(token.length>360000)throw Error("Learning archive exceeds its limit.");
    const d=JSON.parse(token);
    if(!d||!Number.isSafeInteger(d.round)||d.round<0||!Number.isFinite(d.time)||
      !Number.isInteger(d.level)||d.level<5||d.level>8||
      !Array.isArray(d.practice)||d.practice.length>24||!Array.isArray(d.custom)||d.custom.length>8||
      !Array.isArray(d.recent)||d.recent.length>12||!d.custom.every(c=>valid(c.name)&&Array.isArray(c.rows))||
      !d.practice.every(c=>P.lessons.includes(c.name)))throw Error("Learning archive failed validation.");
    return {token,data:d};
  }
  function save(d,token){
    const target=storage(),raw=JSON.stringify(d);
    if(!target)throw Error("Local storage is unavailable.");
    if((target.getItem(key)||"")!==token)throw Error("Learning history changed. Reopen Learning lab.");
    if(raw.length>360000)throw Error("Archive full. Remove a saved procedure first.");
    target.setItem(key,raw);
  }
  function models(data){
    const verified=[];
    for(const entry of data.custom){
      const parents=verified.filter(p=>entry.parents?.includes(p.name));
      if((entry.parents?.length||0)!==parents.length)throw Error("A prerequisite is missing. Relearn this procedure.");
      const model=I.study(entry.rows,parents);
      if(!model.ok||model.rule!==entry.rule)throw Error("A saved procedure failed its checks. No result used.");
      verified.push({...model,name:entry.name});
    }
    return verified;
  }
  function candidate(rows){
    const {token,data}=open();
    return {model:I.study(rows,models(data)),rows,token};
  }
  function remember(name,draft){
    const {data,token}=open();
    if(token!==draft.token)throw Error("Evidence changed. Check the guide again.");
    name=name.trim().toLowerCase();
    if(!valid(name)||P.lessons.some(x=>x.toLowerCase()===name))throw Error("Choose 2–31 letters, digits, spaces or hyphens, starting with a letter.");
    const prior=data.custom.find(x=>x.name===name);
    if(prior)throw Error("Name already in use. Choose a new name to preserve the earlier skill.");
    if(data.custom.length>=8)throw Error("Eight procedures saved. Remove one first.");
    const fresh=I.study(draft.rows,models(data));
    if(!fresh.ok||fresh.rule!==draft.model.rule)throw Error("The new procedure failed its recheck.");
    data.custom.push({name,rows:draft.rows,parents:fresh.dependencies||[],rule:fresh.rule});
    models(data);save(data,token);
  }
  function forget(name,token){
    const snap=open(),d=snap.data;
    const dependent=d.custom.find(e=>e.parents.includes(name));
    if(dependent)throw Error("Remove "+dependent.name+" first. It still needs "+name+".");
    d.custom=d.custom.filter(e=>e.name!==name);
    d.practice=d.practice.filter(e=>e.name!==name);
    save(d,token);
  }
  function use(name,input){
    const {data}=open();
    const same=s=>s.name.toLowerCase()===name.trim().toLowerCase();
    const auto=data.practice.find(same);
    const m=auto?P.replay(auto):models(data).find(same);
    if(!m)return {reason:"I haven’t learned that procedure yet. Open Learning lab."};
    const value=m.predict(input);
    return value===null?{reason:"The format changed or the surviving rules disagree. Check the input and examples."}:{value,rule:m.rule};
  }
  // Only a public task identifier reaches the teacher. The user's value is
  // applied after practice by the independent replay path.
  function resolve(name,input,enabled,seed){
    const goal=P.lessons.find(t=>t.toLowerCase()===name.trim().toLowerCase());
    if(goal&&enabled&&!open().data.practice.some(t=>t.name===goal)){
      advance(seed,true,goal);
      const r=use(name,input);
      return {...r,acquired:r.value!==undefined};
    }
    return use(name,input);
  }
  function next(data){
    const done=new Set(data.practice.map(p=>p.name));
    const remaining=P.lessons.filter(name=>!done.has(name));
    const pool=remaining.length?remaining:P.lessons;
    const recent=data.recent.map(r=>r.name);
    return pool.find(name=>!recent.includes(name))||pool[data.round%pool.length];
  }
  function advance(seed,manual=false,requested){
    const {token,data}=open(),time=now();
    if(!manual&&data.round&&time>=data.time&&time-data.time<21600000)return false;
    const name=requested||next(data);
    let skill;
    try{skill=P.run(name,seed);}catch(e){skill={name,ok:false,reason:"Couldn’t verify this format. No new rule saved."};}
    const prior=data.practice.find(x=>x.name===name);
    if(skill.ok&&prior){
      const m=P.replay(skill);
      if(I.verify(m,prior.rows.concat(prior.held,prior.probes||[])).first)skill={name,ok:false,reason:"Failed older checks. Kept the previous rule."};
    }
    if(skill.ok){
      P.replay(skill);
      data.practice=data.practice.filter(x=>x.name!==name).concat(skill);
    }
    const test=Reason318.experiment(seed,data.level);
    if(test.ok){
      data.machine={seed,n:test.n};
      data.level=Math.min(8,data.level+1);
    }else data.level=Math.max(5,data.level-1);
    data.time=time;data.round++;
    data.recent.unshift({name,ok:skill.ok,reason:skill.reason||"",level:test.n,goals:test.goals,probes:test.probes,fresh:test.fresh,correct:test.correct});
    data.recent=data.recent.slice(0,12);save(data,token);
    return true;
  }
  function machine(data){
    if(!data.machine)return null;
    const m=Reason318.experiment(data.machine.seed,data.machine.n);
    return m.ok?m:null;
  }
  function clear(token){
    const s=storage();
    if(!s||(s.getItem(key)||"")!==token)throw Error("Learning archive changed.");
    s.removeItem(key);
  }
  return {open,remember,candidate,next,advance,forget,use,resolve,clear,machine};
}
