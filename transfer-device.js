/* No external documents or executable instructions reach the measuring tool.
   Each experiment creates an inert path with generated coordinates only. */
function measure322(name){
  const path=document.createElementNS("http://www.w3.org/2000/svg","path");
  if(typeof path.getTotalLength!=="function")throw Error("This browser cannot measure paths.");
  const patterns={
    "triangle":(a,b)=>"M0 0 H"+a+" V"+b+" Z",
    "fold":(a,b)=>"M0 0 H"+a+" L0 "+b,
    "frame":(a,b)=>"M0 0 H"+a+" V"+b+" H0 Z",
    "diagonal":(a,b)=>"M0 0 L"+a+" "+b
  };
  return (a,b)=>{
    path.setAttribute("d",patterns[name](a,b));
    return path.getTotalLength();
  };
}
function transferDevice322(storage,clock=Date.now,teacher=measure322,symbolic=null){
  const key="auron.transfer.322",T=Transfer322,kinds=["triangle","fold","frame","diagonal"];
  const label=s=>typeof s==="string"&&/^[\p{L}][\p{L}\d _.-]{0,30}$/u.test(s);
  function open(token=storage()?.getItem(key)||""){
    if(token.length>120000)throw Error("Skill archive too large.");
    const d=token?JSON.parse(token):{time:0,round:0,items:[],last:""};
    if(!Number.isSafeInteger(d.round)||d.round<0||!Number.isFinite(d.time)||!Array.isArray(d.items)||
      d.items.length>12||typeof d.last!=="string")throw Error("Invalid transfer archive.");
    const skills=[];
    for(const entry of d.items){
      const {name,fields,rows,auto,rule,parents}=entry;
      if(!label(name)||skills.some(s=>s.name===name)||!Array.isArray(fields)||!fields.every(label)||
         typeof auto!=="boolean"||auto!==kinds.includes(name)||!Array.isArray(parents)||
         auto&&(fields.length!==2||rows.length!==42||parents.length))throw Error("Invalid saved skill.");
      const prior=skills.filter(s=>parents.includes(s.name));
      if(prior.length!==parents.length)throw Error("A prerequisite is missing.");
      const search=entry.strategy===1?symbolic:(symbolic?.previous||symbolic);
      const model=T.study(rows,fields.length,prior,auto?32:undefined,auto?null:search,entry.methods);
      if(!model.ok||model.ruleFor(fields)!==rule||model.parents.length!==parents.length)throw Error("A saved rule could not be verified.");
      skills.push({...model,name,fields,rule,auto});
    }
    return {d,skills,token};
  }
  function save(d,token){
    const store=storage(),raw=JSON.stringify(d);
    if(!store||raw.length>120000)throw Error("Cannot save more skills here.");
    open(raw); // Recheck the entire chain before replacing the previous archive.
    if((store.getItem(key)||"")!==token)throw Error("Skills changed. Reopen Transfer lab.");
    store.setItem(key,raw);
  }
  function practice(seed,manual=false){
    const now=clock(),store=storage();
    if(!store)return false;
    const raw=store.getItem(key);
    if(!manual&&raw&&raw.length<=120000){
      const {time,round}=JSON.parse(raw);
      if(round&&now>=time&&now-time<21600000)return false;
    }
    const {d,token}=open(),name=kinds[d.round%kinds.length],fields=["width","height"];
    const previous=d.items.find(s=>s.name===name);
    let r;
    try{r=T.acquire(teacher(name),seed);}catch{r={ok:false,reason:"Local measurement unavailable."};}
    if(r.ok&&previous&&!previous.rows.every(([a,b,y])=>{
      const v=r.model.predict([a,b]);
      return v!==null&&Math.abs(v-y)<=1e-6*Math.max(1,Math.abs(y));
    }))r={ok:false,reason:"Earlier checks failed. Kept the previous rule."};
    if(r.ok){
      const rule=r.model.ruleFor(fields);
      if(previous&&previous.rule!==rule)d.last="A competing rule passed. Kept the previously checked skill.";
      else{
        const entry={name,fields,rule,auto:true,parents:[],rows:r.rows};
        if(previous)d.items[d.items.indexOf(previous)]=entry;else d.items.push(entry);
        d.last=name+" · 10 probes, "+r.targeted+" chosen to distinguish rules. Passed 32 fresh checks.";
      }
    }else d.last=name+" · "+r.reason;
    d.round++;d.time=now;save(d,token);return true;
  }
  function solve(text){
    const task=T.parse(text),{skills,token}=open();
    const m=T.study(task.rows,task.n,skills,undefined,symbolic);
    if(!m.ok)throw Error(m.reason);
    const answers=task.pending.map(({line,x})=>({line,value:m.predict(x),outside:m.outside(x)}));
    return {task,token,m,rule:m.ruleFor(task.fields),answers,parents:m.parents};
  }
  function remember(text,token){
    const snapshot=open(),{d}=snapshot,r=solve(text);
    if(token!==snapshot.token||token!==r.token)throw Error("Skills changed. Recheck the table.");
    const {fields,target,rows,n}=r.task,name=target.toLowerCase();
    if(kinds.includes(name)||d.items.some(s=>s.name===name))throw Error("Choose a different result heading.");
    if(d.items.filter(s=>!s.auto).length>=8)throw Error("Forget one of the eight saved tables first.");
    // Preserve the full candidate context, including ties. Replay never
    // stores the unanswered rows or treats predictions as evidence.
    d.items.push({name,fields,rows,rule:r.rule,auto:false,parents:n===2?[]:r.parents,methods:r.m.methods,strategy:1});
    save(d,token);
  }
  function use(name,values){
    const m=open().skills.find(s=>s.name===name.trim().toLowerCase());
    if(!m)return {answer:"I don’t have that skill saved. Open Transfer lab."};
    return answer(m,values);
  }
  function answer(m,values){
    const v=m.predict(values);
    return {answer:v===null?"Check the inputs or try a case where the rules agree. Expected "+m.fields.join(", ")+".":m.name+" · "+T.fmt(v)+(m.outside(values)?". Outside the fitting range.":""),method:m.rule,privateTurn:true};
  }
  function question(text){
    if(text.length>500)return null;
    const request=text.toLowerCase().match(/^(?:calculate|what is|what's|work out) (?:my )?(.{1,31}?) (?:with|for|if) (.+)$/);
    if(!request)return null;
    const m=open().skills.find(s=>s.name===request[1]);
    if(!m)return null;
    const fields=m.fields.map(f=>f.toLowerCase()),values=[];
    const parts=request[2].split(/\s*(?:,\s*(?:and )?|\band\b)\s*/);
    const ask={answer:"For "+m.name+", give each value once. Use "+m.fields.join(", ")+" with plain numbers.",privateTurn:true};
    for(const part of parts){
      const pair=part.match(/^(.+?)\s+(?:(?:is|of|equals) )?([+-]?\d+(?:\.\d+)?)$/);
      const reversed=part.match(/^([+-]?\d+(?:\.\d+)?)\s+(.+)$/);
      const i=fields.indexOf(pair?.[1]??reversed?.[2]);
      if(i<0||values[i]!==undefined)return ask;
      values[i]=Number(pair?.[2]??reversed[1]);
    }
    return fields.every((_,i)=>Number.isFinite(values[i]))?answer(m,values):ask;
  }
  function forget(name,token){
    const {d}=open();
    const child=d.items.find(s=>s.parents.includes(name));
    if(child)throw Error("Forget "+child.name+" first. It was checked with this skill.");
    d.items=d.items.filter(s=>s.name!==name);save(d,token);
  }
  function clear(){storage()?.removeItem(key);}
  return {open,practice,solve,remember,use,question,forget,clear};
}
