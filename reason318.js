/* Learn prerequisites and effects by controlled interventions. Each
   experiment starts in a copy of the proposed state. Actions are inert
   labels. Planning sees only the observations, never the hidden machine. */
const Reason318=(()=>{
  "use strict";
  const bits=(s,n)=>Array.from({length:n},(_,i)=>(s>>i)&1);
  function model(n,actions,probe){
    if(!Number.isInteger(n)||n<2||n>8||!Array.isArray(actions)||!actions.length||
       actions.length>16||new Set(actions).size!==actions.length||
       actions.some(a=>typeof a!=="string"||!a.trim()||a.length>40))throw Error("Invalid experiment.");
    const size=2**n,rules=[],history=[];
    for(const action of actions){
      const seen=new Map();
      function read(s){
        if(!seen.has(s)){
          const value=probe(s,action);
          if(value!==null&&(!Number.isInteger(value)||value<0||value>=size))throw Error("Invalid observation.");
          seen.set(s,value);history.push([s,action,value]);
        }
        return seen.get(s);
      }
      // Alternating checkerboard inputs give each switch both settings.
      let start=null;
      for(let j=0;j<size;j++){
        const s=(j%2?size-1:0)^Math.floor(j/2);
        if(read(s)!==null){start=s;break;}
      }
      if(start===null)continue;
      const base=read(start);
      let must=0,keep=0,flip=0;
      for(let j=0;j<n;j++){
        const bit=1<<j,y=read(start^bit);
        if(y===null){must|=bit;continue;}
        const change=y^base;
        if(change&&change!==bit)throw Error("An input depends on another switch. A simple rule would be unsafe.");
        if(change){
          keep|=bit;
          if((start^base)&bit)flip|=bit;
        }
      }
      const rule={action,must,need:start&must,keep,flip,set:base&~keep};
      for(const [s,y] of seen)if(apply(rule,s)!==y)throw Error("Observed behavior conflicts with the model.");
      rules.push(rule);
    }
    return {n,rules,history};
  }
  function apply(rule,state){
    if((state&rule.must)!==rule.need)return null;
    return ((state&rule.keep)^rule.flip)|rule.set;
  }
  function plan(m,from,to){
    if(![from,to].every(v=>Number.isInteger(v)&&v>=0&&v<2**m.n))return null;
    const visited=new Set([from]),queue=[{s:from,steps:[]}];
    for(const {s,steps} of queue){
      if(s===to)return steps;
      for(const r of m.rules){
        const y=apply(r,s);
        if(y===null||visited.has(y))continue;
        visited.add(y);queue.push({s:y,steps:steps.concat({action:r.action,state:y})});
      }
    }
    return null;
  }
  // The simulator samples an unfamiliar set of labels and dependencies.
  // Its state transition code is independent of model() and apply().
  function arena(seed,n){
    let r=seed>>>0;
    const draw=k=>{r=(Math.imul(1664525,r)+1013904223)>>>0;return Math.floor(r/4294967296*k);};
    const labels=["Aster","Vale","Brook","Echo","Lumen","North","Reef","Atlas"];
    function shuffled(){
      const a=Array.from({length:n},(_,i)=>i);
      for(let i=n-1;i>0;i--){const j=draw(i+1);[a[j],a[i]]=[a[i],a[j]];}
      return a;
    }
    const order=shuffled(),names=shuffled(),controls=new Map();
    for(let i=0;i<n;i++){
      const needs=[];
      if(i)needs.push([order[draw(i)],draw(2)]);
      if(i>2&&draw(2)){
        const j=order[draw(i)];
        if(j!==needs[0][0])needs.push([j,draw(2)]);
      }
      controls.set(labels[names[i]],{output:order[i],needs});
    }
    function run(s,action){
      const c=controls.get(action),v=bits(s,n);
      if(!c||!c.needs.every(([j,t])=>v[j]===t))return null;
      v[c.output]=1-v[c.output];
      return v.reduceRight((value,b)=>2*value+b,0);
    }
    return {actions:[...controls.keys()].sort(),run};
  }
  function experiment(seed,n=5){
    if(!Number.isInteger(n)||n<5||n>8)throw Error("Choose five to eight switches.");
    const machine=arena(seed,n),m=model(n,machine.actions,machine.run);
    // Freeze first. No withheld result is used to update the rules.
    const probes=new Set(m.history.map(([s,a])=>s+"/"+a));
    let fresh=0,correct=0,goals=0,example=null;
    for(const action of machine.actions)for(let s=0;s<2**n;s++){
      if(probes.has(s+"/"+action))continue;
      fresh++;
      const rule=m.rules.find(r=>r.action===action);
      if((rule?apply(rule,s):null)===machine.run(s,action))correct++;
    }
    for(let i=0;i<32;i++){
      const from=i*(2**n/32),to=from^(2**n-1),steps=plan(m,from,to);
      if(!steps)continue;
      let s=from;
      for(const step of steps){
        s=machine.run(s,step.action);
        if(s===null||s!==step.state)break;
      }
      if(s===to){goals++;if(!example||steps.length>example.steps.length)example={from,to,steps};}
    }
    return {seed,n,model:m,example,probes:m.history.length,correct,fresh,goals,ok:fresh>0&&correct===fresh&&goals===32};
  }
  return {model,apply,plan,experiment};
})();
