/* Method selection over bounded, inert calculations. Training partitions alone
   choose a rule. The caller owns the final veto. Never store user inputs here. */
const Strategy325=(()=>{
  "use strict";
  const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1e10;
  const near=(a,b)=>valid(a)&&valid(b)&&Math.abs(a-b)<=1e-8+1e-10*Math.abs(b);
  const fmt=x=>String(+x.toPrecision(10));
  const binary=[
    ["+",(a,b)=>a+b],["−",(a,b)=>a-b],["×",(a,b)=>a*b],["÷",(a,b)=>b?a/b:NaN],
    ["mod",(a,b)=>b?a%b:NaN],["min",Math.min],["max",Math.max]
  ];
  const unary=[["",x=>x],["ceil",Math.ceil],["floor",Math.floor],["round",Math.round],
    ["abs",Math.abs],["sin",Math.sin],["cos",Math.cos],["sqrt",Math.sqrt],["log1p",Math.log1p],
    ["positive",x=>Math.max(0,x)],["exp",Math.exp],["expNeg",x=>Math.exp(-x)],
    ["square",x=>x*x]];
  const apply=(i,v)=>unary[i][0]?unary[i][0]+"("+v+")":v;
  const combine=(op,a,b)=>"("+a+" "+binary[op][0]+" "+b+")";
  function pair(i,j,op,t){
    return {run:x=>{
        const v=binary[op][1](x[i],x[j]);
        return valid(v)?unary[t][1](v):NaN;
      },
      show:f=>apply(t,combine(op,f[i],f[j])),cost:1+Number(!!t),id:[i,j,op,t].join(".")};
  }
  function* atoms(n){
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)
      for(let op=0;op<binary.length;op++){
        if(j<i&&[0,2,5,6].includes(op))continue;
        for(let t=0;t<unary.length;t++)yield pair(i,j,op,t);
      }
    // Symmetric aggregates do not depend on column position.
    for(let i=0;i<unary.length;i++){
      const [name,transform]=unary[i];
      for(const [op,calc] of [["+ ",(a,b)=>a+b],["× ",(a,b)=>a*b]]){
        yield {cost:n-1+Number(!!name),aggregate:true,
          run:x=>x.slice(0,n).map(transform).reduce(calc),
          show:f=>"("+f.map(v=>apply(i,v)).join(" "+op)+")"};
      }
    }
  }
  // Estimate scale and intercept from two separated observations. Require
  // every other fitting row to agree, including cases with negative inputs.
  function fit(programs,X,Y,names){
    let tried=0,best=Infinity,winners=[];
    const lo=Y.indexOf(Math.min(...Y)),hi=Y.indexOf(Math.max(...Y));
    if(lo===hi)return {tried};
    for(const p of programs){
      if(p.cost>best)continue;
      tried++;
      const l=p.run(X[lo]),h=p.run(X[hi]);
      if(!valid(l)||!valid(h)||near(l,h))continue;
      const a=(Y[hi]-Y[lo])/(h-l),b=Y[hi]-h*a;
      if(!valid(a)||!valid(b))continue;
      const cost=p.cost+Number(!near(a,1))+Number(!near(b,0));
      if(cost>best)continue;
      const run=x=>{const v=p.run(x);return valid(v)?a*v+b:NaN;};
      if(!X.every((x,k)=>near(run(x),Y[k])))continue;
      if(cost<best){best=cost;winners=[];}
      const rule=(near(a,1)?"":fmt(a)+" × ")+p.show(names)+(near(b,0)?"":" + "+fmt(b));
      winners.push({run,rule,p});
    }
    if(!winners.length)return {tried};
    return {tried,count:winners.length,rule:winners[0].rule,run:x=>{
      const v=winners[0].run(x);
      return winners.every(m=>near(m.run(x),v))?v:NaN;
    },source:winners[0].p.source||"composed calculation"};
  }
  // Each simulator supplies outputs only. The learner cannot inspect it.
  const exercises=[
    ["Containers",(x,y)=>Math.ceil(x/y)],
    ["Unused units",(x,y)=>x-y*Math.trunc(x/y)],
    ["Complete groups",(x,y)=>Math.floor(x/y)],
    ["Nearest batch",(x,y)=>Math.round(x/y)],
    ["Distance scale",(x,y)=>Math.sqrt(x*y)],
    ["Growth scale",(x,y)=>Math.log(1+x+y)],
    ["Overage",(x,y)=>x>y?x-y:0],
    ["Retention",(elapsed,span)=>1/Math.exp(elapsed/span)]
  ];
  function exercise(k,seed){
    let state=seed>>>0;
    const random=n=>1+((state=(Math.imul(state,1664525)+1013904223)>>>0)>>>8)%n;
    const [label,observe]=exercises[k],pool=Array.from(atoms(2)).filter(p=>!p.aggregate);
    const seen=new Set(),draw=()=>{
      let x,y;
      do{x=random(300)/2;y=random(49)+1;}while(seen.has(x+":"+y));
      seen.add(x+":"+y);return [x,y];
    };
    // Remainders on positive examples cannot distinguish an unnecessary
    // absolute value. Prefer the shortest survivor, then audit separately.
    let candidates=pool;
    // A counterexample rejects an entire class of competing rules.
    for(let j=0;j<20&&candidates.length>1;j++){
      const probes=Array.from({length:6},draw);
      const diversity=x=>new Set(candidates.map(p=>fmt(p.run(x)))).size;
      const x=probes.map(x=>({x,n:diversity(x)})).sort((a,b)=>b.n-a.n)[0].x,y=observe(...x);
      candidates=candidates.filter(p=>near(p.run(x),y));
    }
    const simple=candidates.filter(p=>p.cost===Math.min(...candidates.map(q=>q.cost)));
    if(simple.length!==1)return null;
    const winner=simple[0];
    for(let i=0;i<32;i++){
      const x=draw();if(!near(winner.run(x),observe(...x)))return null;
    }
    return {label,...winner};
  }
  function device(storage,clock=Date.now){
    const key="auron.strategies.325";
    let cache=null;
    function open(){
      if(cache)return cache;
      const d={round:0,time:0,programs:new Map(),failed:0};
      try{
        const raw=storage()?.getItem(key);
        if(raw&&raw.length<=2500){
          const saved=JSON.parse(raw);
          if(Number.isSafeInteger(saved.round)&&saved.round>0&&Array.isArray(saved.seeds)){
            d.round=saved.round;
            d.time=Number.isFinite(saved.time)?saved.time:0;
            for(const [k,seed] of saved.seeds.slice(0,exercises.length).entries()){
              if(!Number.isInteger(seed)||seed<0||seed>4294967295)continue;
              const p=exercise(k,seed);
              if(p)d.programs.set(k,{...p,seed});
            }
          }
        }
      }catch{d.temporary=true;}
      cache=d;return d;
    }
    function advance(seed,force=false){
      const d=open(),now=clock();
      if(!force&&d.round&&now>=d.time&&now-d.time<21600000)return d;
      const next=new Map(d.programs);
      let failed=0;
      // Try missing methods first. Replay verified methods independently.
      const indices=exercises.map((_,k)=>k).sort((a,b)=>Number(next.has(a))-Number(next.has(b)));
      for(const k of indices){
        const s=(seed+k*7919)>>>0,p=exercise(k,s);
        if(!p||next.has(k)&&next.get(k).id!==p.id){failed++;continue;}
        next.set(k,{...p,seed:s});
      }
      Object.assign(d,{round:d.round+1,time:now,programs:next,failed});
      try{
        const db=storage();if(!db)throw Error();
        db.setItem(key,JSON.stringify({round:d.round,time:now,seeds:exercises.map((_,k)=>next.get(k)?.seed??null)}));
        d.temporary=false;
      }catch{d.temporary=true;}
      return d;
    }
    function clear(){cache=null;storage()?.removeItem(key);}
    return {open,advance,clear};
  }
  function* compose(n,programs){
    for(const p of programs)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(i!==j)
      for(let k=0;k<n;k++)if(k!==i&&k!==j)for(let op=0;op<binary.length;op++){
        yield {source:p.label,cost:3,run:x=>binary[op][1](p.run([x[i],x[j]]),x[k]),
          show:f=>combine(op,p.show([f[i],f[j]]),f[k])};
      }
  }
  // One additional stage either side of the learned step. Restrict this
  // layer to larger tables. Exact matches only, no adjusted coefficients.
  function chain(X,Y,names,programs){
    const n=names.length;
    let tried=0;
    const winners=[];
    function test(run,show,source){
      tried++;
      if(X.every((x,i)=>near(run(x),Y[i])))winners.push({run,show,source});
    }
    for(const p of programs)for(let i=0;i<n;i++)for(let j=0;j<n;j++)if(j!==i)
      for(let k=0;k<n;k++)if(k!==i&&k!==j)for(let op=0;op<binary.length;op++){
        const [sign,calc]=binary[op],a=names[i],b=names[j],c=names[k];
        const step=x=>p.run([x[i],x[j]]);
        test(x=>p.run([calc(x[i],x[j]),x[k]]),()=>p.show([combine(op,a,b),c]),p.label);
        test(x=>p.run([x[k],calc(x[i],x[j])]),()=>p.show([c,combine(op,a,b)]),p.label);
        if(!["×","÷","+","−"].includes(sign))continue;
        const mid=x=>calc(step(x),x[k]);
        for(let l=0;l<n;l++)for(let last=0;last<2;last++){
          test(x=>binary[last][1](mid(x),x[l]),()=>combine(last,combine(op,p.show([a,b]),c),names[l]),p.label);
        }
      }
    if(!winners.length||winners.length>64)return {tried};
    return {tried,rule:winners[0].show(),source:winners[0].source,count:winners.length,run:x=>{
      const v=winners[0].run(x);
      return winners.every(p=>near(p.run(x),v))?v:NaN;
    }};
  }
  function extend(original,lab){
    const search=(X,Y,names,replay)=>{
      const first=original(X,Y,names);
      if(first.run||X.length<8)return first;
      const second=fit(atoms(names.length),X,Y,names);
      second.tried+=first.tried;
      if(second.run||names.length<3)return second;
      // Saved tables pin a list of simulated tasks. Reconstruct in isolation
      // so later practice cannot change the hypotheses used during replay.
      const ids=replay??[...lab.open().programs.keys()].sort((a,b)=>a-b);
      if(!Array.isArray(ids)||ids.length>exercises.length||!ids.every(k=>Number.isInteger(k)&&k>=0&&k<exercises.length))
        throw Error("Invalid method list.");
      const programs=ids.map(k=>replay?exercise(k,31987+k):lab.open().programs.get(k)).filter(Boolean);
      const result=fit(compose(names.length,programs),X,Y,names);
      if(!result.run&&X.length>=14&&new Set(Y).size>=6){
        const deep=chain(X,Y,names,programs);
        return {...deep,tried:deep.tried+result.tried+second.tried,methods:ids};
      }
      return {...result,tried:second.tried+result.tried,methods:ids};
    };
    // Let simple, parameter-free relations compete with longer fitted
    // expressions before any reserved result is examined.
    search.direct=(train,n)=>{
      if(train.length<8||new Set(train.map(r=>r[n])).size<2)return [];
      const list=[];
      for(const p of atoms(n)){
        if(train.every(r=>near(p.run(r),r[n])))list.push({...p,mask:(1<<n)-1,source:"direct calculation"});
      }
      return list.sort((a,b)=>a.cost-b.cost);
    };
    search.previous=original;
    return search;
  }
  // Infer one cutoff per group, or a cutoff on a derived feature. All
  // plausible rules must agree. An unresolved interval is not a prediction.
  function policy(table,train,check,additional){
    const {fields,target}=table;
    const numeric=s=>typeof s==="string"&&/^[+-]?\d+(\.\d+)?$/.test(s)&&valid(+s);
    const columns=fields.map((_,i)=>i),nums=columns.filter(i=>train.every(r=>numeric(r[i])));
    const categories=columns.filter(i=>!nums.includes(i));
    const domains=categories.map(i=>new Set(train.map(r=>r[i])));
    const fail=reason=>({ok:false,used:train.length,held:check.length,reason});
    const features=nums.map(i=>({title:fields[i],value:x=>+x[i]}));
    for(const i of nums)for(const j of nums)if(i<j){
      for(const op of [0,1,2,3]){
        features.push({title:combine(op,fields[i],fields[j]),value:x=>binary[op][1](+x[i],+x[j])});
      }
    }
    if(additional)features.push(...additional(fields,nums));
    const rules=[];
    for(const group of [-1,...categories]){
      const groups=new Map();
      for(const r of train){
        const key=group<0?"":r[group];
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(r);
      }
      if(groups.size>6||group>=0&&groups.size===1)continue;
      for(const f of features){
        const cuts=new Map();
        for(const [key,rows] of groups){
          const a=rows.map(r=>[f.value(r),r.at(-1)]).sort((a,b)=>a[0]-b[0]);
          if(a.length<6||a.some(([x])=>!valid(x)))break;
          const left=a[0][1],right=a.at(-1)[1];
          if(left===right)break;
          const split=a.findIndex(v=>v[1]!==left);
          if(split<3||a.length-split<3||a.slice(split).some(v=>v[1]!==right))break;
          const lo=a[split-1][0],hi=a[split][0];
          if(lo>=hi)break;
          cuts.set(key,{left,right,lo,hi});
        }
        if(cuts.size===groups.size)rules.push({group,cuts,f});
      }
      if(group<0&&rules.length)break;
    }
    if(!rules.length)return fail("No supported split separates these groups. Add contrasting examples from both sides.");
    const predict=x=>{
      const unknown=why=>({value:null,estimated:false,why});
      if(!Array.isArray(x)||x.length!==fields.length||nums.some(i=>!numeric(x[i]))||
         categories.some((i,k)=>!domains[k].has(x[i])))return unknown("Check numbers and use a previously observed group.");
      const votes=[];
      for(const {group,cuts,f} of rules){
        const cut=cuts.get(group<0?"":x[group]),v=f.value(x);
        if(!valid(v))return unknown("This input is outside the calculation range.");
        if(v>cut.lo&&v<cut.hi)return unknown("The boundary for "+f.title+" is unclear between "+fmt(cut.lo)+" and "+fmt(cut.hi)+". A real outcome near "+fmt((cut.lo+cut.hi)/2)+" would help.");
        votes.push(v<=cut.lo?cut.left:cut.right);
      }
      if(new Set(votes).size!==1)return unknown("The fitting rules disagree on this input.");
      return {value:votes[0],estimated:false,why:"All "+rules.length+" matching rules agree on this side of the observed boundary."};
    };
    if(check.some(r=>predict(r.slice(0,-1)).value!==r.at(-1)))return fail("A reserved check failed or was uncertain. I blocked this rule.");
    const {group,cuts,f}=rules[0];
    const rule=[...cuts].map(([key,c])=>(group<0?"":fields[group]+" = "+key+" · ")+f.title+
      " ≤ "+fmt(c.lo)+" gives "+c.left+", ≥ "+fmt(c.hi)+" gives "+c.right).join(". ");
    return {ok:true,kind:"combined",used:train.length,held:check.length,fields,target,extra:0,
      rule,alternatives:rules.length,predict};
  }
  return {device,extend,exercise,policy};
})();
