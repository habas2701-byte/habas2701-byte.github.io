/* Learn small, data-only programs. No code from a guide is executed.
   A path through the graph emits a sequence of literals and field operations.
   All minimum-cost paths must agree before the learner answers. */
const Induction318=(()=>{
  "use strict";
  const safe=x=>typeof x==="string"&&x.length>0&&x.length<=128&&!/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(x);
  function split(x){
    if(!safe(x))return null;
    const tokens=x.match(/\p{L}[\p{L}\p{M}]*|[0-9]+/gu)||[];
    if(!tokens.length||tokens.length>10)return null;
    return {tokens,shape:x.replace(/\p{L}[\p{L}\p{M}]*|[0-9]+/gu,s=>/^\d/.test(s)?"\x01":"\x02")};
  }
  function parse(text){
    if(typeof text!=="string"||text.length>24000)throw Error("Keep the guide under 24,000 characters.");
    const pairs=[];
    for(const line of text.split(/\r?\n/)){
      if(!/(?:=>|->|→|\t)/.test(line))continue;
      const p=line.replace(/^\s*(?:[-*]\s+|example\s*\d*\s*:\s*)/i,"").split(/\s*(?:=>|->|→|\t)\s*/).map(s=>s.trim());
      if(p.length!==2||!p.every(safe))throw Error("Use one input and one output per example line, separated by →.");
      pairs.push(p);
    }
    return pairs;
  }
  function validate(rows,min=3){
    if(!Array.isArray(rows)||rows.length<min||rows.length>64)throw Error("Use "+min+" to 64 different examples.");
    const seen=new Set();
    for(const row of rows){
      if(!Array.isArray(row)||row.length!==2||!row.every(safe))throw Error("Keep each example on one line, up to 128 characters per side.");
      if(seen.has(row[0]))throw Error("Each input must be different, including reserved examples.");
      seen.add(row[0]);
    }
  }
  const ops=[
    ["copy",x=>x],["upper",x=>x.toUpperCase()],["lower",x=>x.toLowerCase()],
    ["title",x=>Array.from(x)[0].toUpperCase()+Array.from(x).slice(1).join("").toLowerCase()],
    ["initial",x=>Array.from(x)[0]],["upper initial",x=>Array.from(x)[0].toUpperCase()],
    ["lower initial",x=>Array.from(x)[0].toLowerCase()],["first two",x=>Array.from(x).slice(0,2).join("")],
    ["first three",x=>Array.from(x).slice(0,3).join("")],["last two",x=>Array.from(x).slice(-2).join("")],
    ["last three",x=>Array.from(x).slice(-3).join("")],["unpad",x=>x.replace(/^0+(?=\d)/,"")],
    ["pad two",x=>x.padStart(2,"0")],["pad three",x=>x.padStart(3,"0")],["pad four",x=>x.padStart(4,"0")]
  ];
  function fit(rows){
    validate(rows);
    const xs=rows.map(r=>split(r[0])),ys=rows.map(r=>r[1]);
    if(xs.some(x=>!x||x.shape!==xs[0].shape))return {ok:false,reason:"Inputs need a consistent pattern of words, numbers and separators."};
    const features=[];
    for(let i=0;i<xs[0].tokens.length;i++){
      const numeric=/^\d/.test(xs[0].tokens[i]);
      const indices=numeric?[0,7,8,9,10,11,12,13,14]:[0,1,2,3,4,5,6,7,8,9,10];
      const groups=new Map();
      for(const k of indices){
        const values=xs.map(x=>ops[k][1](x.tokens[i]));
        if(new Set(values).size<2)continue;
        const key=JSON.stringify(values);
        if(!groups.has(key))groups.set(key,{i,values,choices:[]});
        groups.get(key).choices.push(k);
      }
      features.push(...groups.values());
    }
    // Compress indistinguishable hypotheses, with a hard work limit on mobile.
    const cache=new Map();
    let work=0;
    function path(pos){
      const key=pos.join(".");
      if(cache.has(key))return cache.get(key);
      if(cache.size>=1500||++work>2200)throw Error("Too many competing paths. Use shorter examples.");
      const node={cost:Infinity,edges:[]};cache.set(key,node);
      if(pos.every((p,i)=>p===ys[i].length)){node.cost=0;return node;}
      function offer(edge,next,cost){
        const child=path(next),total=child.cost+cost;
        if(!Number.isFinite(total)||total>node.cost)return;
        if(total<node.cost){node.cost=total;node.edges=[];}
        node.edges.push({...edge,child});
      }
      const c=ys[0][pos[0]];
      if(c&&ys.every((y,i)=>y[pos[i]]===c))offer({lit:c},pos.map(p=>p+1),2);
      for(const f of features)if(ys.every((y,i)=>y.startsWith(f.values[i],pos[i]))){
        offer({i:f.i,choices:f.choices},pos.map((p,i)=>p+f.values[i].length),1);
      }
      return node;
    }
    const root=path(xs.map(()=>0));
    if(!Number.isFinite(root.cost)||new Set(ys).size<2)return {ok:false,reason:"No common procedure. Vary the fields or check the expected outputs."};
    function options(input){
      const x=split(input);
      if(!x||x.shape!==xs[0].shape||x.tokens.length!==xs[0].tokens.length)return [];
      const memo=new Map();
      function visit(n){
        if(!n.edges.length)return [""];
        if(memo.has(n))return memo.get(n);
        const out=new Set();
        for(const e of n.edges){
          const prefix=e.lit?[e.lit]:e.choices.map(k=>ops[k][1](x.tokens[e.i]));
          for(const a of prefix)for(const b of visit(e.child)){
            out.add(a+b);
            if(out.size>=8){const sample=[...out];memo.set(n,sample);return sample;}
          }
        }
        const list=[...out];memo.set(n,list);return list;
      }
      return visit(root);
    }
    const predict=x=>{
      const list=options(x);
      return list.length===1&&safe(list[0])?list[0]:null;
    };
    const plan=[];
    let node=root,literal="";
    const flush=()=>{if(literal){plan.push(JSON.stringify(literal));literal="";}};
    while(node.edges.length){
      const e=node.edges[0];
      if(e.lit)literal+=e.lit;
      else{flush();plan.push(ops[e.choices[0]][0]+" field "+(e.i+1));}
      node=e.child;
    }
    flush();
    return {ok:true,rule:plan.join(" · "),options,predict,states:work};
  }
  function verify(model,checks){
    let correct=0,skip=0,first;
    for(const [x,y] of checks){
      const value=model.predict(x);
      if(value===y)correct++;
      else{
        if(value===null)skip++;
        first??={index:correct+1,missing:value===null};
      }
    }
    return {correct,skip,first,total:checks.length};
  }
  // Synthesize a fresh pipeline from earlier verified skills. The search
  // sees only fitting pairs. All shortest working chains must agree.
  function compose(rows,parents){
    const paths=[],inputs=rows.map(r=>r[0]);
    let frontier=[{steps:[],values:inputs}],work=0;
    for(let i=0;i<3&&!paths.length;i++){
      const next=[];
      for(const p of frontier)for(const parent of parents.slice(0,8)){
        if(++work>600||p.steps.includes(parent))continue;
        const v=p.values.map(parent.predict);
        if(v.some(x=>x===null)||v.every((x,j)=>x===p.values[j]))continue;
        const steps=p.steps.concat(parent);
        if(v.every((x,j)=>x===rows[j][1]))paths.push(steps);
        else next.push({steps,values:v});
      }
      frontier=next;
    }
    if(!paths.length)return null;
    const predict=x=>{
      const out=new Set(paths.map(p=>p.reduce((v,s)=>v===null?null:s.predict(v),x)));
      return out.size===1?[...out][0]:null;
    };
    return {ok:true,predict,rule:paths[0].map(p=>p.name).join(" → "),paths:paths.length,dependencies:[...new Set(paths.flat().map(p=>p.name))],states:work};
  }
  function study(rows,parents=[]){
    validate(rows,8);
    const n=Math.floor(rows.length*.75),train=rows.slice(0,n);
    const m=compose(train,parents)||fit(train);
    if(!m.ok)return m;
    const stats=verify(m,rows.slice(n));
    if(stats.first)return {ok:false,stats,reason:"Blocked at reserved example "+stats.first.index+". "+
      (stats.first.missing?"Plausible rules disagree or the input changed shape.":"The predicted output differed from the example.")};
    return {...m,stats,used:n};
  }
  // The outcome reader is available only for the selected probes. The
  // learner never sees challenge inputs, the verifier or tool settings.
  function explore(start,pool,observe,budget=6){
    validate(start);
    const rows=start.slice(),log=[],seen=new Set(start.map(r=>r[0]));
    let m=fit(rows);
    while(m.ok&&log.length<budget){
      let best=null,score=1;
      for(const input of pool){
        if(seen.has(input))continue;
        const size=m.options(input).length;
        if(size>score){best=input;score=size;}
      }
      if(best===null)break;
      seen.add(best);rows.push([best,observe(best)]);
      log.push({input:best,choices:score});
      m=fit(rows);
    }
    return {m,rows,log};
  }
  return {parse,fit,study,verify,explore};
})();
