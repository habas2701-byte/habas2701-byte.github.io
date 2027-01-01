/* Learn from measurements. The solver receives plain numbers, never the
   teacher, its implementation or the name of the tool. No executable storage. */
const Transfer322=(()=>{
  "use strict";
  const ops=[
    ["+",(a,b)=>a+b],["×",(a,b)=>a*b],["min",Math.min],["max",Math.max],
    ["distance",(a,b)=>Math.hypot(a,b)],["gap",(a,b)=>Math.abs(a-b)],
    ["−",(a,b)=>a-b],["÷",(a,b)=>b===0?NaN:a/b]
  ];
  const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1e10;
  const near=(a,b)=>valid(a)&&valid(b)&&Math.abs(a-b)<=1e-6*Math.max(1,Math.abs(b));
  const fmt=x=>String(+x.toPrecision(9));
  const column=i=>({cost:0,mask:1<<i,run:x=>x[i],show:f=>f[i]});
  function join(a,b,i){
    const [sign,op]=ops[i];
    return {cost:1+a.cost+b.cost,mask:a.mask|b.mask,run:x=>op(a.run(x),b.run(x)),
      show:f=>sign.length>1?sign+"("+a.show(f)+", "+b.show(f)+")":"("+a.show(f)+" "+sign+" "+b.show(f)+")"};
  }
  function pairs(a,b){
    return ops.map((_,i)=>join(a,b,i)).concat([6,7].map(i=>join(b,a,i)));
  }
  // Synthesize a reusable two-argument program. A new task can substitute
  // columns, compose with another input and become a reusable program too.
  const a=column(0),b=column(1),base=pairs(a,b);
  const family=[a,b,...base];
  for(const [i,p] of base.entries()){
    for(const z of [a,b,...base.slice(i+1)])family.push(...pairs(p,z));
  }
  function check(rows,n,min){
    if(!Array.isArray(rows)||rows.length<min||rows.length>128||
       !rows.every(r=>Array.isArray(r)&&r.length===n+1&&r.every(valid)))throw Error("Check the numeric examples.");
    if(new Set(rows.map(r=>JSON.stringify(r.slice(0,n)))).size!==rows.length)throw Error("Duplicate inputs cannot serve as independent checks.");
  }
  function fit(programs,rows){
    const out=[],y=rows.map(r=>r.at(-1)),max=Math.max(...y),min=Math.min(...y);
    if(near(max,min))return [];
    const hi=y.indexOf(max),lo=y.indexOf(min);
    for(const p of programs){
      const bottom=p.run(rows[lo]),range=p.run(rows[hi])-bottom;
      if(!valid(bottom)||!Number.isFinite(range)||Math.abs(range)<1e-10)continue;
      let scale=(max-min)/range,bias=min-scale*bottom;
      if(!valid(scale)||!valid(bias))continue;
      if(near(scale,Math.round(scale))&&Math.abs(scale)>.5)scale=Math.round(scale);
      if(Math.abs(bias)<=1e-6*Math.max(1,Math.abs(max-min)))bias=0;
      const run=x=>scale*p.run(x)+bias;
      if(rows.every((r,i)=>near(run(r),y[i]))){
        out.push({run,mask:p.mask,cost:p.cost+(scale!==1)+(bias!==0),parent:p.parent,
          show:f=>(scale===1?"":fmt(scale)+" × ")+p.show(f)+(bias?" + "+fmt(bias):"")});
      }
    }
    return out.sort((x,y)=>x.cost-y.cost);
  }
  function consensus(models,x){
    if(!models.length)return null;
    const value=models[0].run(x);
    return models.every(m=>near(m.run(x),value))?value:null;
  }
  function candidates(n,skills){
    if(n===2)return family;
    const fields=Array.from({length:n},(_,i)=>column(i)),list=[...fields];
    function extend(p,used,parent){
      const use=v=>list.push({...v,parent});
      use(p);
      for(const [k,f] of fields.entries())if(!used.includes(k))
        for(const v of pairs(p,f))use(v);
    }
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
      for(const p of pairs(fields[i],fields[j]))extend(p,[i,j]);
    }
    for(const skill of skills){
      const arity=skill.fields.length;
      if(arity>n||skill.ties>12||skill.depth>=3)continue;
      function bind(order){
        if(order.length<arity){
          for(let i=0;i<n;i++)if(!order.includes(i))bind([...order,i]);
          return;
        }
        const map=x=>order.map(i=>x[i]);
        extend({cost:1,mask:order.reduce((m,i)=>m|(1<<i),0),run:x=>skill.predict(map(x))??NaN,
          show:f=>"["+skill.ruleFor(map(f))+"]"},order,skill.name);
      }
      bind([]);
    }
    return list;
  }
  function study(rows,n,skills=[],reserved=Math.ceil(rows.length/4),symbolic=null,replay){
    if(!Number.isInteger(n)||n<1||n>4)throw Error("Use one to four inputs.");
    check(rows,n,6);
    const used=rows.length-reserved;
    if(!Number.isInteger(reserved)||reserved<2||used<4)throw Error("Need more fitting or reserved examples.");
    const train=rows.slice(0,used);
    const programs=candidates(n,skills);
    let models=fit(programs,train);
    if(symbolic?.direct&&(!models.length||models[0].cost>1)){
      const direct=symbolic.direct(train,n);
      if(direct.length&&(!models.length||direct[0].cost<models[0].cost))models=direct;
    }
    // Try the older symbolic grammar only when no primary rule fits the
    // training partition. Never let a failed validation select a new model.
    let extra=null;
    if(!models.length&&symbolic&&used>=6&&new Set(train.map(r=>r[n])).size>=4){
      extra=symbolic(train.map(r=>r.slice(0,n)),train.map(r=>r[n]),Array.from({length:n},(_,i)=>"#"+i),replay);
      if(extra.run&&extra.count<=64){
        models.push({cost:1,mask:(1<<n)-1,run:extra.run,
          show:names=>extra.rule.replace(/#(\d+)/g,(_,i)=>names[+i])});
      }
    }
    if(!models.length)return {ok:false,reason:"No common calculation fits. Check for missing factors or rounded values."};
    // Keep ties, including explanations using different columns. Verification
    // can veto the whole proposal but cannot select a winning hypothesis.
    const best=models.filter(m=>m.cost===models[0].cost);
    // A one-step extension may depend on a column the simple explanation
    // ignores. Demand agreement before extrapolating across that boundary.
    if(n>2){
      const covered=best.reduce((mask,m)=>mask|m.mask,0);
      for(const m of models)if(m.cost===models[0].cost+1&&(m.mask&~covered))best.push(m);
    }
    if(best.length>64)return {ok:false,reason:"Too many competing rules. Vary the inputs independently."};
    const predict=x=>Array.isArray(x)&&x.length===n&&x.every(valid)?consensus(best,x):null;
    for(let i=used;i<rows.length;i++){
      if(!near(predict(rows[i].slice(0,n)),rows[i][n]))
        return {ok:false,reason:"Reserved row "+(i+1)+" failed or exposed ambiguity. I left the missing values blank."};
    }
    const bounds=Array.from({length:n},(_,i)=>[Math.min(...train.map(r=>r[i])),Math.max(...train.map(r=>r[i]))]);
    const parents=[...new Set(best.map(m=>m.parent).filter(Boolean))];
    const depth=1+Math.max(0,...skills.filter(s=>parents.includes(s.name)).map(s=>s.depth||1));
    return {ok:true,used,held:reserved,tried:programs.length+(extra?.tried||0),ties:extra?.count||best.length,predict,parents,depth,symbolic:!!extra,
      methods:extra?.methods,source:extra?.source||best[0].source,
      outside:x=>x.some((v,i)=>v<bounds[i][0]||v>bounds[i][1]),
      ruleFor:best[0].show,parent:best[0].parent};
  }
  // Ask the black box only about generated training inputs. Score unused
  // probes by disagreement, then give a frozen proposal 32 fresh tests.
  function acquire(observe,seed){
    let s=seed>>>0;
    const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return 1+Math.floor(s/4294967296*120);};
    const seen=new Set(),pool=[];
    function point(x,y){const k=x+":"+y;if(!seen.has(k)){seen.add(k);pool.push([x,y]);}}
    for(let i=1;i<=4;i++)point(i,i*2);
    while(pool.length<96)point(rnd(),rnd());
    const measure=x=>{const y=observe(...x);if(!valid(y))throw Error("Measurement unavailable.");return [...x,y];};
    const rows=pool.splice(0,4).map(measure);
    let targeted=0;
    for(let j=0;j<6;j++){
      const models=fit(family,rows);
      if(!models.length){
        // A ratio or normalized difference can look constant along a ray.
        // Leave that ray before ruling out a calculable relationship.
        if(!rows.every(row=>near(row[2],rows[0][2])))
          return {ok:false,reason:"The observations need another kind of calculation."};
        const k=pool.findIndex(([x,y])=>y!==2*x);
        rows.push(measure(pool.splice(Math.max(k,0),1)[0]));
        continue;
      }
      let choice=0,score=0;
      for(let k=0;k<pool.length;k++){
        const estimates=new Set(models.map(p=>p.run(pool[k])).filter(valid).map(x=>x.toPrecision(6)));
        if(estimates.size>score){choice=k;score=estimates.size;}
      }
      if(score>1)targeted++;
      rows.push(measure(pool.splice(choice,1)[0]));
    }
    const held=[];
    while(held.length<32){
      const x=rnd()+.25,y=rnd()+.75,key=x+":"+y;
      if(!seen.has(key)){seen.add(key);held.push(measure([x,y]));}
    }
    const all=rows.concat(held),model=study(all,2,[],32);
    return model.ok?{ok:true,rows:all,targeted,model}:model;
  }
  function parse(text){
    if(typeof text!=="string"||text.length>24000)throw Error("Keep the table under 24,000 characters.");
    const lines=text.trim().split(/\r?\n/).filter(s=>s.trim());
    const sep=lines[0]?.includes("\t")?"\t":lines[0]?.includes(";")?";":",";
    const split=s=>s.split(sep).map(v=>v.trim());
    const names=split(lines.shift()||""),n=names.length-1;
    if(n<1||n>4||!names.every(s=>/^[\p{L}][\p{L}\d _.-]{0,30}$/u.test(s))||
       new Set(names.map(s=>s.toLowerCase())).size!==n+1||lines.length>128)
      throw Error("Use 2–5 distinct column names and at most 128 rows.");
    const data=lines.map(split);
    const gaps=new Set();
    for(const row of data){
      if(row.length!==names.length)throw Error("Check the number of columns.");
      row.forEach((v,i)=>{if(v==="?"||!v)gaps.add(i);else if(!/^[+-]?\d+(?:\.\d+)?$/.test(v)||!valid(+v))throw Error("Use plain numbers, with ? for missing answers.");});
    }
    if(gaps.size>1)throw Error("Keep all missing answers in the same column.");
    const target=[...gaps][0]??n,without=arr=>arr.filter((_,k)=>k!==target);
    const rows=[],pending=[];
    data.forEach((row,i)=>{
      const x=without(row).map(Number);
      if(row[target]==="?"||!row[target])pending.push({x,line:i+2});
      else rows.push([...x,+row[target]]);
    });
    if(rows.length<6)throw Error("Use at least six complete rows before asking for a prediction.");
    check(rows,n,6);
    if(pending.some(({x})=>rows.some(row=>x.every((v,i)=>v===row[i]))))
      throw Error("A missing result already has an example. Use a new input for prediction.");
    return {fields:without(names),target:names[target],n,rows,pending};
  }
  return {study,acquire,parse,fmt};
})();
