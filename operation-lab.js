/* Learn stateful predicates from binary experiments. A hypothesis is a
   transition table, not a string of executable code. -1 is the rejecting
   sink. No untrusted input is used to install source or choose a callable. */
const OperationLab=(()=>{
  "use strict";
  const maxStates=96,maxEntries=24,version=1;
  const bits=["0","1"];
  // A rule is either a capacity in a rolling window or a forbidden trace.
  // The learner is never passed the rule, its width or its implementation.
  function rule(s){
    if(typeof s!=="string")return null;
    const cap=s.match(/^([1-7])\/([2-8])$/);
    if(cap&&+cap[1]<+cap[2])return {width:+cap[2],limit:+cap[1]};
    if(/^![01]{2,8}$/.test(s))return {width:s.length-1,pattern:s.slice(1)};
    return null;
  }
  function spec(code){
    if(typeof code!=="string"||code.length>30)return null;
    const terms=code.split("&");
    if(terms.length>3||new Set(terms).size!==terms.length)return null;
    const rules=terms.map(rule);
    return rules.every(Boolean)?rules:null;
  }
  function describe(code){
    if(!spec(code))return "";
    return code.split("&").map(s=>{
      const r=rule(s);
      return r.pattern?"avoid "+r.pattern:"at most "+r.limit+" in "+r.width;
    }).join(", ");
  }
  function shape(table){
    return Array.isArray(table)&&table.length>0&&table.length<=maxStates&&
      table.every(row=>Array.isArray(row)&&row.length===2&&row.every(n=>Number.isInteger(n)&&n>=-1&&n<table.length));
  }
  function apply(table,text){
    let state=0;
    for(const c of text){
      if(state<0||c!=="0"&&c!=="1")return false;
      state=table[state][+c];
    }
    return state!==-1;
  }
  // The demonstration oracle checks distances between successive events
  // directly on the full input, independently of the verification automaton.
  function accepts(rules,text){
    for(const r of rules){
      if(r.pattern){if(text.includes(r.pattern))return false;continue;}
      const events=[];
      for(let i=0;i<text.length;i++)if(text[i]==="1"){
        events.push(i);
        const j=events.length-1;
        if(j>=r.limit&&i-events[j-r.limit]<r.width)return false;
      }
    }
    return true;
  }
  function allowed(rules,tail){
    for(const r of rules){
      if(r.pattern){if(tail.endsWith(r.pattern))return false;}
      else if(tail.slice(-r.width).split("1").length-1>r.limit)return false;
    }
    return true;
  }
  const memory=rules=>Math.max(...rules.map(r=>r.width))-1;
  // Exhaust the product of reference suffixes and learned states. Each
  // reachable pair needs both outgoing choices checked only once.
  function audit(code,table){
    const rules=spec(code);
    if(!rules||!shape(table))return {ok:false,checked:0};
    const width=memory(rules),seen=new Set(["0:"]),queue=[["",0,""]];
    let checked=0;
    for(const [tail,state,word] of queue){
      for(const b of bits){
        const next=table[state][+b],history=tail+b;
        checked++;
        if(allowed(rules,history)!==(next!==-1))return {ok:false,word:word+b,checked};
        if(next===-1)continue;
        const suffix=history.slice(-width),key=next+":"+suffix;
        if(!seen.has(key)){
          seen.add(key);
          queue.push([suffix,next,word+b]);
        }
      }
    }
    return {ok:true,checked};
  }
  // Counterexamples expose distinctions between prefixes that appeared to
  // mean the same thing. Add only the suffix that separates their futures.
  function induce(membership,challenge){
    const cache=new Map(),tests=[""],witnesses=[];
    function ask(word){
      if(word.length>256||cache.size>24000)throw Error("Experiment budget reached");
      if(!cache.has(word))cache.set(word,!!membership(word));
      return cache.get(word);
    }
    if(!ask(""))return null;
    for(let trial=0;trial<maxStates;trial++){
      const reps=[],index=new Map(),table=[];
      function locate(word){
        if(!ask(word))return -1;
        const signature=tests.map(t=>ask(word+t)?1:0).join("");
        if(!index.has(signature)){
          if(reps.length>=maxStates)throw Error("State budget reached");
          index.set(signature,reps.length);reps.push(word);
        }
        return index.get(signature);
      }
      locate("");
      for(const prefix of reps)table.push([locate(prefix+"0"),locate(prefix+"1")]);
      const verdict=challenge(table);
      if(verdict.ok)return {table,queries:cache.size,repairs:witnesses.length,checked:verdict.checked,witnesses};
      const word=verdict.word;
      if(typeof word!=="string"||!/^[01]{1,256}$/.test(word)||apply(table,word)===ask(word))return null;
      witnesses.push(word);
      let state=0,split=false;
      for(let i=0;i<word.length;i++){
        state=table[state][+word[i]];
        if(state===-1)break;
        const suffix=word.slice(i+1);
        if(ask(reps[state]+suffix)!==ask(word)&&!tests.includes(suffix)){
          tests.push(suffix);split=true;break;
        }
      }
      if(!split)return null;
    }
    return null;
  }
  function learn(code,parents=[]){
    const rules=spec(code);
    if(!rules)return null;
    const parts=code.split("&"),reuse=parts.length>1&&parts.length===parents.length&&
      parents.every((p,i)=>p?.code===parts[i]&&audit(p.code,p.table).ok);
    // When operations already exist they become the new teaching interface.
    const demo=reuse?word=>parents.every(p=>apply(p.table,word)):word=>accepts(rules,word);
    const result=induce(demo,t=>audit(code,t));
    if(!result)return null;
    return {code,...result,uses:reuse?parts:[]};
  }
  // Expand a numeric decision graph with only the memory the new program
  // needs. The original score learner never sees the schedule constraints.
  function plan(table,values,net,execute){
    if(!shape(table)||!Array.isArray(values)||!values.length||values.length>28||
      values.some(x=>!Number.isSafeInteger(x)||Math.abs(x)>1000000))return null;
    let layer=new Map([[0,0]]),id=1;
    const edges=[],actions=[];
    for(const value of values){
      const next=new Map();
      for(const [state,a] of layer)for(const bit of [0,1]){
        const to=table[state][bit];
        if(to<0)continue;
        if(!next.has(to))next.set(to,id++);
        edges.push([a,next.get(to),bit?value:0,0]);actions.push(bit);
      }
      layer=next;
    }
    if(!layer.size)return null;
    for(const a of layer.values())edges.push([a,id,0,0]);
    const best=execute(net,{n:id+1,edges},true);
    if(!best||best.value===null||best.path.length!==values.length+1)return null;
    const word=best.path.slice(0,-1).map(j=>actions[j]).join("");
    if(!apply(table,word)||word.length!==values.length)return null;
    const days=Array.from(word,(b,i)=>b==="1"?i+1:0).filter(Boolean);
    if(days.reduce((n,d)=>n+values[d-1],0)!==best.value)return null;
    return {word,days,value:best.value};
  }
  // A separate solver checks the optimum using raw recent choices, never
  // the learned state IDs, inferred transitions or arithmetic program.
  function reference(code,values){
    const rules=spec(code);
    if(!rules||values.length>28)return null;
    const width=memory(rules),memo=new Map();
    function visit(day,tail){
      if(day===values.length)return 0;
      const k=day+":"+tail;
      if(memo.has(k))return memo.get(k);
      let best=-Infinity;
      for(const b of bits){
        const trace=tail+b;
        if(allowed(rules,trace))best=Math.max(best,(+b)*values[day]+visit(day+1,trace.slice(-width)));
      }
      memo.set(k,best);return best;
    }
    return visit(0,"");
  }
  function solve(op,values,net,execute){
    if(!op||!audit(op.code,op.table).ok)return null;
    const out=plan(op.table,values,net,execute);
    if(!out||!accepts(spec(op.code),out.word)||reference(op.code,values)!==out.value)return null;
    return out;
  }
  function exercise(op,rand,net,execute){
    if(!net)return null;
    const trial=audit(op.code,op.table);
    if(!trial.ok)return null;
    const rules=spec(op.code);
    let passed=0;
    for(let i=0;i<12;i++){
      const values=Array.from({length:5+rand(8)},()=>rand(131)-30);
      const result=plan(op.table,values,net,execute);
      if(!result||!accepts(rules,result.word)||reference(op.code,values)!==result.value)return null;
      passed++;
    }
    return {checked:trial.checked,passed};
  }
  function random(seed){
    let x=seed>>>0;
    return n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return Math.floor(x*n/4294967296);};
  }
  function restored(before){
    const ops=[];
    if(before?.version!==version||!Array.isArray(before.entries))return ops;
    for(const entry of before.entries.slice(0,maxEntries)){
      const trial=entry&&audit(entry.code,entry.table);
      if(!trial?.ok||ops.some(r=>r.code===entry.code))continue;
      const count=x=>Number.isSafeInteger(x)&&x>=0&&x<50000?x:0;
      ops.push({code:entry.code,table:entry.table,checked:trial.checked,repairs:count(entry.repairs),queries:count(entry.queries),
        uses:Array.isArray(entry.uses)?entry.uses.filter(s=>spec(s)).slice(0,3):[]});
    }
    return ops;
  }
  const signature=op=>JSON.stringify(op.table);
  function round(before,seed,net,execute){
    const rand=random(seed),entries=[],added=[],retired=[];
    let rejected=0,passed=0,repairs=0,checks=0;
    function store(op,fresh){
      if(!op)return false;
      const test=exercise(op,rand,net,execute);
      if(!test){rejected++;return false;}
      if(fresh&&entries.some(p=>signature(p)===signature(op)))return false;
      const {table,code,queries,uses}=op;
      entries.push({code,table,queries,repairs:op.repairs,uses,checked:test.checked});
      if(fresh){added.push(code);repairs+=op.repairs;}
      passed+=test.passed;checks+=test.checked;return true;
    }
    const previous=restored(before);
    if(!net)return {version,entries:previous,added,retired,rejected,passed,checks,repairs};
    for(const old of previous)if(!store(old,false))retired.push(old.code);
    const lookup=code=>entries.find(r=>r.code===code);
    function propose(code){
      if(lookup(code))return lookup(code);
      const terms=code.split("&");
      try{
        const op=learn(code,terms.length>1?terms.map(lookup):[]);
        if(store(op,true))return op;
      }catch{rejected++;}
      return null;
    }
    // Bootstrap a useful pair. Subsequent experiments generate their own
    // patterns, prioritizing missing examples near the most complex skills.
    for(const code of ["2/3","3/5","2/3&3/5"])propose(code);
    const hardest=entries.filter(e=>!e.code.includes("&")).sort((a,b)=>b.table.length-a.table.length)[0];
    const start=added.length;
    for(let i=0;i<16&&added.length-start<3;i++){
      const width=Math.min(8,3+rand(3)+Math.floor(entries.length/4));
      let code;
      if(hardest?.code[0]==="!"&&i===0){
        const bits=hardest.code.slice(1).split(""),at=rand(bits.length);
        bits[at]=bits[at]==="1"?"0":"1";
        code="!"+bits.join("");
      }else if(i%3===2)code=(1+rand(width-1))+"/"+width;
      else code="!"+Array.from({length:width},()=>String(rand(2))).join("");
      if(code.startsWith("!")&&!code.includes("1")||lookup(code))continue;
      const novel=propose(code);
      if(!novel)continue;
      const donors=entries.filter(e=>e!==novel&&!e.code.includes("&"));
      if(donors.length)propose(donors[rand(donors.length)].code+"&"+code);
    }
    // Keep the bootstrap and recent discoveries. Each table is stand-alone.
    while(entries.length>maxEntries)retired.push(entries.splice(3,1)[0].code);
    return {version,entries,added,retired,rejected,passed,checks,repairs};
  }
  return {version,apply,accepts,spec,describe,audit,induce,learn,solve,reference,round,restored};
})();
