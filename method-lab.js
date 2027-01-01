/* Offline program synthesis. Programs are small data trees, never source.
   The search sees only solved examples. The path enumerator and subset
   checker below are independent of candidate execution. */
const MethodLab=(()=>{
  "use strict";
  const kinds=["cost","capacity","reliability","links","net","risk","loss"];
  const names=["Lowest cost","Highest capacity","Reliability","Fewest links","Net return","Lowest peak risk","Expected loss"];
  const atoms=["prior","value","fee","1","100"],ops=["+","-","*","/","min","max"];
  const starts=[0,1,100,1e9];
  const equal=(a,b)=>a===b||Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8*Math.max(1,Math.abs(b));
  function form(e,depth=0){
    if(depth>4)return false;
    return atoms.includes(e)||Array.isArray(e)&&e.length===3&&ops.includes(e[0])&&form(e[1],depth+1)&&form(e[2],depth+1);
  }
  function valid(p){
    return !!p&&starts.includes(p.start)&&["lower","higher"].includes(p.keep)&&
      ["once","repeat","frontier"].includes(p.loop)&&form(p.expr);
  }
  function evaluate(e,p,v,f){
    switch(e){
      case "prior":return p;
      case "value":return v;
      case "fee":return f;
      case "1":return 1;
      case "100":return 100;
    }
    const a=evaluate(e[1],p,v,f),b=evaluate(e[2],p,v,f);
    switch(e[0]){
      case "+":return a+b;
      case "-":return a-b;
      case "*":return a*b;
      case "/":return b===0?NaN:a/b;
      case "min":return Math.min(a,b);
      case "max":return Math.max(a,b);
    }
  }
  function describe(p){
    if(!valid(p))return "No verified method";
    function print(e){
      if(typeof e==="string")return e;
      const a=print(e[1]),b=print(e[2]);
      return e[0].length>1?e[0]+"("+a+", "+b+")":"("+a+" "+e[0]+" "+b+")";
    }
    return "Start "+p.start+" · "+print(p.expr)+" · keep "+p.keep+" · "+p.loop;
  }
  // An edge is [from, to, value, fee]. Edges are never executable.
  function execute(p,g,trace=false){
    if(!valid(p)||!Number.isInteger(g.n)||g.n<2||g.n>10000||!Array.isArray(g.edges)||g.edges.length>20000)return null;
    const scores=Array(g.n),paths=trace?Array(g.n):null;
    scores[0]=p.start;
    if(trace)paths[0]=[];
    let active=new Set([0]),work=0,steps=0;
    const passes=p.loop==="once"?1:Math.min(g.n-1,128);
    for(let i=0;i<passes;i++){
      const changed=new Set();
      for(let j=0;j<g.edges.length;j++){
        if(++steps>400000)return null;
        const [a,b,v,f]=g.edges[j];
        if(!Number.isInteger(a)||!Number.isInteger(b)||a<0||b<0||a>=g.n||b>=g.n||
          !Number.isFinite(v)||!Number.isFinite(f))return null;
        if(!b||scores[a]===undefined||p.loop==="frontier"&&!active.has(a))continue;
        work++;
        const value=evaluate(p.expr,scores[a],v,f);
        if(!Number.isFinite(value)||Math.abs(value)>1e12)return null;
        if(scores[b]===undefined||(p.keep==="higher"?value>scores[b]:value<scores[b])){
          scores[b]=value;changed.add(b);
          if(trace){
            if(paths[a].length>=128)return null;
            paths[b]=[...paths[a],j];
          }
        }
      }
      if(!changed.size)break;
      active=changed;
    }
    return {value:scores[g.n-1]??null,path:paths?.[g.n-1]||[],work,steps};
  }

  // Judge a completed path from all of its edges at once. No recurrence
  // or search policy is supplied to the program generator.
  function score(kind,edges){
    const values=edges.map(e=>e[2]),sum=a=>a.reduce((x,y)=>x+y,0);
    switch(kind){
      case "cost":return sum(values);
      case "links":return values.length;
      case "capacity":return Math.min(...values);
      case "risk":return Math.max(...values);
      case "net":return sum(values)-sum(edges.map(e=>e[3]));
      case "loss":return sum(edges.map(e=>e[2]*e[3]))/100;
      case "reliability":return 100*values.reduce((x,y)=>x*(y/100),1);
      default:throw Error("Unknown objective");
    }
  }
  function oracle(kind,g){
    if(g.n>12||g.edges.length>36)throw Error("Example too large");
    let best=null,visits=0;
    const high=["net","capacity","reliability"].includes(kind);
    function walk(node,seen,path){
      if(++visits>60000)throw Error("Too many paths");
      if(node===g.n-1){
        const y=score(kind,path);
        if(best===null||(high?y>best:y<best))best=y;
        return;
      }
      for(const e of g.edges)if(e[0]===node&&!seen.includes(e[1]))walk(e[1],[...seen,e[1]],[...path,e]);
    }
    walk(0,[0],[]);return best;
  }
  function rng(seed){
    let n=seed>>>0;
    return limit=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return Math.floor(n/4294967296*limit);};
  }
  function examples(kind,seed,count,exam=false){
    const rand=rng(seed),list=[];
    for(let i=0;i<count;i++){
      const n=exam?7+rand(3):i<3?2:3+rand(4);
      const limit=kind==="reliability"?100:exam?100000:699;
      const edges=[],add=(a,b)=>edges.push([a,b,exam?rand(limit+1):3+rand(limit-2),rand(kind==="loss"?101:40)]);
      for(let a=0;a<n-1;a++)add(a,a+1);
      for(let a=0;a<n-2;a++)for(let b=a+2;b<n;b++)if(rand(4)===0)add(a,b);
      if(exam&&kind!=="net"&&i%2===0)add(n-2,1);
      if(exam&&i%7===0)edges.splice(0,edges.length,...edges.filter(e=>e[1]!==n-1));
      if(exam&&i%8===1)edges.forEach(e=>{e[2]=i%16===1?limit:0;e[3]=0;});
      for(let j=edges.length-1;j>0;j--){
        const k=rand(j+1);[edges[j],edges[k]]=[edges[k],edges[j]];
      }
      const g={n,edges};
      list.push({g,y:oracle(kind,g)});
    }
    return list;
  }
  function* expressions(){
    const layers=[atoms];
    yield* atoms;
    for(let size=1;size<=2;size++){
      const current=[];
      for(let left=0;left<size;left++){
        for(const a of layers[left])for(const b of layers[size-left-1])for(const op of ops){
          if(!["-","/"].includes(op)&&(left>size-left-1||size===1&&a>b))continue;
          const e=[op,a,b];
          current.push(e);yield e;
        }
      }
      layers.push(current);
    }
  }
  // Extend the search language only from previously accepted expressions.
  // Rename input slots, then substitute the result into another expression.
  // No objective or preferred combination is passed to the generator.
  function* combine(parents){
    const inputs=atoms.slice(0,3),seen=new Set();
    const rewrite=(e,f)=>typeof e==="string"?f(e):[e[0],rewrite(e[1],f),rewrite(e[2],f)];
    for(const [outer,p] of parents)for(const [inner,q] of parents){
      for(const slot of inputs)for(const a of inputs)for(const b of inputs)for(const c of inputs){
        const args={prior:a,value:b,fee:c};
        const sub=rewrite(q.expr,x=>args[x]||x);
        const expr=rewrite(p.expr,x=>x===slot?sub:x);
        const signature=JSON.stringify(expr);
        if(seen.has(signature)||signature.length>144||!form(expr))continue;
        seen.add(signature);yield {expr,parents:[outer,inner]};
      }
    }
  }
  function check(p,tests){
    let passed=0,work=0;
    for(const {g,y} of tests){
      const out=execute(p,g);
      if(out&&equal(out.value,y)){passed++;work+=out.work+out.steps*.1;}
    }
    return {passed,total:tests.length,work};
  }
  // Counterexample-guided enumeration. A failing graph becomes a cheap
  // early rejection for the next candidate. Exam graphs never enter here.
  function invent(samples,parents=[]){
    const simple=samples.filter(t=>t.g.edges.length===1&&t.g.n===2);
    const trials=samples.filter(t=>!simple.includes(t));
    if(simple.length<2||!trials.length)throw Error("Insufficient examples");
    const queue=[...trials],bad=new Set();
    let tried=0,programs=0,perfect=0,winner=null,best=Infinity;
    let lineage=[],expanded=false;
    function* candidates(){
      for(const expr of expressions())yield {expr,parents:[]};
      if(!winner&&parents.length){
        expanded=true;yield* combine(parents);
      }
    }
    for(const gene of candidates())for(const start of starts){
      const expr=gene.expr;
      tried++;
      if(!simple.every(({g,y})=>equal(evaluate(expr,start,g.edges[0][2],g.edges[0][3]),y)))continue;
      for(const keep of ["lower","higher"])for(const loop of ["once","repeat","frontier"]){
        programs++;
        const p={start,expr,keep,loop};
        let cost=JSON.stringify(expr).length*.05,failed=-1;
        for(let i=0;i<queue.length;i++){
          const {g,y}=queue[i],out=execute(p,g);
          if(!out||!equal(out.value,y)){failed=i;break;}
          cost+=out.work+out.steps*.1;
        }
        if(failed>=0){
          bad.add(queue[failed]);
          if(failed>0)queue.unshift(...queue.splice(failed,1));
        }else{
          perfect++;
          if(cost<best){winner=p;best=cost;lineage=gene.parents;}
        }
      }
    }
    return {winner,tried,programs,perfect,counterexamples:bad.size,lineage,expanded};
  }
  // Transfer a learned value rule from routes to allocation. Each layer
  // represents the next project. Each node represents remaining resources.
  function allocate(p,budget,items){
    if(!Number.isInteger(budget)||budget<1||budget>500||!items.length||items.length>12||
      items.some(t=>!Number.isInteger(t.cost)||t.cost<=0||t.cost>100000||!Number.isInteger(t.value)||
        t.value<0||t.value>1000000||!Number.isInteger(t.fee)||t.fee<0||t.fee>100000))return null;
    const edges=[],choices=[],stride=budget+1,finish=items.length*stride;
    let used=new Set([0]);
    for(let i=0;i<items.length;i++){
      const it=items[i],next=new Set();
      for(const u of used){
        for(const take of [false,true]){
          const total=u+(take?it.cost:0);
          if(total>budget)continue;
          next.add(total);
          edges.push([i*stride+u,i===items.length-1?finish:(i+1)*stride+total,take?it.value:0,take?it.fee:0]);
          choices.push(take?i:-1);
        }
      }
      used=next;
    }
    const out=execute(p,{n:finish+1,edges},true);
    if(!out||out.value===null||out.path.length!==items.length)return null;
    const selected=out.path.map(j=>choices[j]).filter(i=>i>=0);
    return {selected,value:out.value,spent:selected.reduce((n,i)=>n+items[i].cost,0)};
  }
  function subsetOracle(budget,items){
    let best=0;
    for(let mask=1;mask<2**items.length;mask++){
      let total=0,net=0;
      for(let j=0;j<items.length;j++)if(mask&(1<<j)){
        total+=items[j].cost;net+=items[j].value-items[j].fee;
      }
      if(total<=budget&&net>best)best=net;
    }
    return best;
  }
  function transfer(p,seed,n=20){
    const rand=rng(seed);
    let passed=0;
    for(let i=0;i<n;i++){
      const budget=5+rand(42);
      const items=Array.from({length:5+rand(5)},()=>({cost:1+rand(25),value:rand(121),fee:rand(52)}));
      const result=allocate(p,budget,items);
      if(result&&result.spent<=budget&&result.value===subsetOracle(budget,items)&&
          result.value===result.selected.reduce((a,j)=>a+items[j].value-items[j].fee,0))passed++;
    }
    return {passed,total:n};
  }
  function exam(kind,p,seed){
    const tests=examples(kind,seed,32,true);
    const result=check(p,tests);
    if(kind==="net"){
      const other=transfer(p,seed^0x8173);
      result.passed+=other.passed;result.total+=other.total;
      result.transfer=other;
    }
    return result;
  }
  function decide(previous,candidate,kind,seed,replay=[]){
    const audit=p=>{
      if(!valid(p))return null;
      const fresh=exam(kind,p,seed);
      if(fresh.passed!==fresh.total)return fresh;
      for(const saved of [55611,...replay]){
        const old=exam(kind,p,saved);
        if(old.passed!==old.total)return old;
      }
      return fresh;
    };
    const old=audit(previous),review=audit(candidate);
    const retained=old&&old.passed===old.total;
    if(review&&review.passed===review.total&&(!retained||review.work<old.work)){
      return {program:candidate,test:review,change:retained?"faster":"adopted"};
    }
    if(retained)return {program:previous,test:old,change:"retained"};
    return {program:null,test:review,change:"rejected"};
  }
  function learn(k,prior,seed,parents=[]){
      const random=rng(seed);
      const samples=examples(k,random(2**32),28);
      const replay=Array.isArray(prior?.replay)?prior.replay.filter(Number.isInteger).slice(0,2):[];
      if(Number.isInteger(prior?.failure))samples.push(...examples(k,prior.failure,32,true));
      const {winner,...metrics}=invent(samples,parents);
      const examSeed=random(2**32);
      const selected=decide(prior?.program,winner,k,examSeed,replay);
      const failure=winner&&check(winner,examples(k,examSeed,32,true)).passed!==32?examSeed:null;
      const lineage=selected.change==="retained"&&Array.isArray(prior?.lineage)?
        prior.lineage.filter(x=>kinds.includes(x)).slice(0,2):metrics.lineage;
      return {...metrics,...selected,lineage,failure,replay:[examSeed,...replay].slice(0,2)};
  }
  function round(before,seed){
    const results={},random=rng(seed),parents=[];
    for(const k of kinds){
      results[k]=learn(k,before?.results?.[k],random(2**32),parents);
      if(results[k].program)parents.push([k,results[k].program]);
    }
    const expansion=OperationLab.round(before?.expansion,seed^0x596f,results.net.program,execute);
    return {version:1,seed:seed>>>0,rounds:Math.min(1e6,(Number.isSafeInteger(before?.rounds)?before.rounds:0)+1),results,expansion};
  }
  function totals(report){
    const stats={active:0,programs:0,tried:0,passed:0,total:0};
    for(const k of kinds){
      const r=report.results[k];
      stats.tried+=r.tried;stats.programs+=r.programs;
      if(r.program)stats.active++;
      stats.passed+=r.test?.passed||0;
      stats.total+=r.test?.total||(k==="net"?52:32);
    }
    return stats;
  }
  return {kinds,names,round,learn,totals,decide,exam,invent,examples,check,oracle,score,execute,allocate,subsetOracle,describe,valid};
})();
