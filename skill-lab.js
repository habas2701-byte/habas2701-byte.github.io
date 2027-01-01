/* Local induction from rows. Inputs and labels are values, never executable
   text. No external model, future queries, identifiers or reference answers. */
const SkillLab=(()=>{
  "use strict";
  const numeric=x=>typeof x==="string"&&/^[+-]?\d+(?:\.\d+)?$/.test(x)&&Math.abs(+x)<=1e10;
  const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8+1e-10*Math.abs(b);
  const fmt=x=>String(+x.toPrecision(14));
  // Query historical outcomes lazily. Prefer measurements that shrink the
  // unresolved interval, balancing future splits when observations cluster.
  function acquire(base,candidates,read,budget=8){
    Independent40.validate(base);
    if(base.rows.length!==48||!Number.isInteger(budget)||budget<0||budget>8||candidates.length>4048)throw Error("Check the study size.");
    const seen=new Set(base.rows.map(r=>JSON.stringify(r.slice(0,-1))));
    let available=candidates.map((x,i)=>({x,i})).filter(({x})=>{
      if(!Array.isArray(x)||x.length!==base.fields.length||x.some(s=>typeof s!=="string"||!s.trim()||s.length>96))throw Error("Invalid archive inputs.");
      const k=JSON.stringify(x);if(seen.has(k))return false;
      seen.add(k);return true;
    });
    const trace=[],observed=[],train=base.rows.slice(0,36);
    while(available.length&&trace.length<budget){
      const fit=Independent40.provisional({...base,rows:train});
      const gaps=fit.ok?fit.model.pool.filter(g=>g.field!==undefined):[];
      let best=null;
      function offer(row,gain,field,reason){
        if(gain>0&&(!best||gain>best.gain))best={row,gain,field,reason};
      }
      for(const g of gaps){
        const j=g.field;
        const eligible=available.filter(({x})=>(!g.gate||x[g.gate.i]!==g.gate.v)&&numeric(x[j])&&+x[j]>g.lo&&+x[j]<g.hi)
          .sort((a,b)=>a.x[j]-b.x[j]);
        const values=[...new Set(eligible.map(a=>+a.x[j]))];
        const positions=new Map(values.map((v,i)=>[v,(i+.5)/values.length]));
        for(const row of eligible){
          const value=+row.x[j],u=(value-g.lo)/(g.hi-g.lo),v=positions.get(value);
          const weight=Math.min(.25,values.length/400)*(budget-trace.length-1)/budget;
          const q=u*(1-weight)+v*weight;
          offer(row,(g.hi-g.lo)*q*(1-q),j,"Narrow a disputed boundary");
        }
      }
      if(!gaps.length){
        // No resolved cutoff. Seek uncovered numeric extremes, including
        // inside categories that may have appeared constant by chance.
        const groups=fit.ok?fit.model.pool.filter(g=>g.labels):[];
        const strata=groups.flatMap(g=>Array.from(g.labels.keys(),v=>r=>r[g.category]===v));
        if(!strata.length)strata.push(()=>true);
        for(let j=0;j<base.fields.length;j++){
          if(!train.every(r=>numeric(r[j])))continue;
          const xs=train.map(r=>+r[j]),span=Math.max(...xs)-Math.min(...xs)||1;
          for(const matches of strata){
            const vals=train.filter(matches).map(r=>+r[j]);
            const lo=Math.min(...vals),hi=Math.max(...vals);
            for(const row of available)if(matches(row.x)&&numeric(row.x[j])){
              const x=+row.x[j];offer(row,Math.max(lo-x,x-hi)/span,j,"Test an uncovered range");
            }
          }
        }
      }
      if(!best)break;
      const {row:{i,x},field,reason}=best;
      const r=[...x,read(i)];
      Independent40.validate({...base,rows:base.rows.concat(observed,[r])});
      trace.push({index:i,field,reason});observed.push(r);train.push(r);
      available=available.filter(a=>a.i!==i);
    }
    const model=Boundary43.study({...base,rows:base.rows.concat(observed)},48,"central");
    return {model,trace};
  }
  // Synthesize nonlinear numeric features and a sparse affine combination.
  // Candidates must fit all training rows. Keep independent ties for
  // disagreement checks. The final quarter can veto but never select.
  function features(x){
    const f=x.map((_,i)=>({label:"x"+i,run:r=>r[i]}));
    for(let i=0;i<x.length;i++){
      f.push({label:"x"+i+"²",run:r=>r[i]*r[i]});
      for(let j=0;j<x.length;j++)if(j!==i){
        f.push({label:"(x"+i+" ÷ x"+j+")",run:r=>r[j]===0?NaN:r[i]/r[j]});
        if(i>j)continue;
        f.push({label:"(x"+i+" × x"+j+")",run:r=>r[i]*r[j]},
          {label:"min(x"+i+", x"+j+")",run:r=>Math.min(r[i],r[j])},
          {label:"max(x"+i+", x"+j+")",run:r=>Math.max(r[i],r[j])},
          {label:"|x"+i+" − x"+j+"|",run:r=>Math.abs(r[i]-r[j])});
      }
    }
    return f;
  }
  function fitNumeric(train,parents=[]){
    const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
    const center=v=>{const mu=mean(v);return {mu,d:v.map(n=>n-mu)};};
    const dot=(a,b)=>a.d.reduce((s,n,i)=>s+n*b.d[i],0);
    const X=train.map(r=>r.slice(0,-1).map(Number)),Y=train.map(r=>+r.at(-1)),y=center(Y);
    const basis=features(X[0]);
    // Try all injective assignments, so renaming or reordering columns
    // cannot hide a prior operation. No nested or executable expressions.
    function* bindings(left,chosen=[]){
      if(!left){yield chosen;return;}
      for(let j=0;j<X[0].length;j++)if(!chosen.includes(j))yield* bindings(left-1,[...chosen,j]);
    }
    for(const [i,p] of parents.slice(0,6).entries()){
      if(!p?.ok||!p.kernel||p.fields.length>X[0].length)continue;
      for(const positions of bindings(p.fields.length)){
        const compute=r=>p.kernel(positions.map(j=>r[j]));
        const label="skill "+(i+1)+"("+positions.map(j=>"x"+j).join(", ")+")";
        basis.push({label,run:compute,parent:i});
        for(let j=0;j<X[0].length;j++)basis.push({label:"("+label+" × x"+j+")",run:r=>compute(r)*r[j],parent:i});
      }
    }
    const cols=basis.map(f=>({...f,...center(X.map(f.run))})).filter(f=>Number.isFinite(f.mu)&&dot(f,f)>1e-14);
    const solutions=[];
    function propose(terms){
      const k=y.mu-terms.reduce((s,[f,b])=>s+b*f.mu,0);
      if(!Number.isFinite(k)||terms.some(([,b])=>!Number.isFinite(b)||Math.abs(b)<1e-12))return;
      const run=r=>terms.reduce((v,[f,b])=>v+b*f.run(r),k);
      if(!X.every((x,i)=>near(run(x),Y[i])))return;
      solutions.push({run,parents:terms.flatMap(([f])=>f.parent==null?[]:[f.parent]),label:terms.map(([f,b])=>(near(b,1)?"":fmt(b)+" × ")+f.label).join(" + ")+(near(k,0)?"":" + "+fmt(k))});
    }
    for(const a of cols)propose([[a,dot(a,y)/dot(a,a)]]);
    // Bound the quadratic pass on phones. A composite can be combined
    // with an elementary feature but not another composite.
    if(!solutions.length)for(const [i,a] of cols.entries())if(a.parent==null)for(const b of cols.slice(i+1)){
      const aa=dot(a,a),bb=dot(b,b),ab=dot(a,b),det=aa*bb-ab*ab;
      if(det<1e-10*aa*bb)continue;
      propose([[a,(bb*dot(a,y)-ab*dot(b,y))/det],[b,(aa*dot(b,y)-ab*dot(a,y))/det]]);
    }
    return solutions;
  }
  function study(table,budget=4,parents=[],strategy,history){
    Independent40.validate(table);
    const {fields,target,rows}=table,n=Math.min(48,rows.length),held=Math.ceil(n/4),train=rows.slice(0,n-held),check=rows.slice(n-held,n);
    const fail=reason=>({ok:false,reason,fields,target,held});
    if(train.every(r=>r.every(numeric))&&new Set(train.map(r=>r.at(-1))).size>3){
      let models=fitNumeric(train);
      if(!models.length&&parents.length)models=fitNumeric(train,parents);
      if(!models.length)return fail("No supported formula fits the training rows. Check for rounding, noise or a missing input.");
      const predict=x=>{
        if(x.length!==fields.length||!x.every(numeric))return {value:null,why:"Check numeric inputs."};
        const values=models.map(m=>m.run(x.map(Number)));
        if(values.some(v=>!near(v,values[0])||Math.abs(v)>1e12))return {value:null,why:"The formulas disagree here or the result is out of range."};
        const outside=x.some((s,j)=>train.every(r=>+r[j]<+s)||train.every(r=>+r[j]>+s));
        return {value:fmt(values[0]),estimated:outside,why:outside?"Outside the observed range.":"The fitted formulas agree."};
      };
      // Replay every later record as an independent veto for numeric rules.
      const tests=rows.slice(train.length);
      if(!tests.every(r=>{const z=predict(r.slice(0,-1)).value;return numeric(r.at(-1))&&z!==null&&near(+z,+r.at(-1));}))
        return fail("A reserved example contradicted the formula. I blocked this skill.");
      return {ok:true,fields,target,predict,kind:"formula",held:tests.length,used:train.length,extra:0,
        kernel:models.length===1&&!models[0].parents.length?models[0].run:null,
        parents:models[0].parents,rule:models[0].label.replace(/x(\d)/g,(_,i)=>fields[+i]),alternatives:models.length};
    }
    const base={fields,target,rows:rows.slice(0,n)};
    if(history&&rows.length>48)return history.replay(table);
    if(strategy&&rows.length<=48&&train.length>=12&&!Boundary43.fit({...base,rows:train},"central").ok)
      return strategy.policy(table,train,check);
    const {model,trace}=rows.length>48?acquire(base,rows.slice(48).map(r=>r.slice(0,-1)),i=>rows[48+i].at(-1),budget):
      {model:Boundary43.study(base,n,"central"),trace:[]};
    if(!model.ok)return {...fail(model.reason),trace};
    return {ok:true,kind:"policy",fields,target,used:model.used,held,extra:trace.length,trace,
      rule:model.model.pool.map(g=>g.field===undefined?"Group by "+fields[g.category]:
        (g.gate?"Exception for "+fields[g.gate.i]+" = "+g.gate.v+". ":"")+fields[g.field]+" changes between "+fmt(g.lo)+" and "+fmt(g.hi)).join(". "),
      predict:x=>Boundary43.predict(model,x)};
  }
  function fromAnswers(q,answers){
    if(!Array.isArray(answers)||answers.length<8||!/\d/.test(q))return null;
    const sample=s=>{
      if(typeof s!=="string"||s.length>130||!/^[a-z0-9 ]+$/i.test(s)||!/[a-z]{2}/i.test(s)||
        /\b(?:mg|dose|insulin|medical|pills?|medicine|drugs?|transfer|send|run|password|pay|invest|buy|sell|delete|call|open|trade|process|perform|execute|weight|prescribe|bet)\b/i.test(s))return null;
      const xs=s.match(/\b\d{1,7}\b/g);
      if(!xs||xs.length>4)return null;
      const key=s.trim().toLowerCase().replace(/\s+/g," ").replace(/\b\d{1,7}\b/g,"#");
      return /\d/.test(key)?null:{key,xs};
    };
    const input=sample(q);if(!input)return null;
    const rows=[];let unit;
    for(const answer of answers){
      const a=sample(answer.question);if(a?.key!==input.key)continue;
      const b=sample(answer.text);if(b?.xs.length!==1||unit&&b.key!==unit)return null;
      unit=b.key;rows.push([...a.xs,b.xs[0]]);
    }
    if(rows.length<8||rows.some(r=>input.xs.every((x,j)=>+r[j]===+x)))return null;
    const fields=input.xs.map((_,j)=>"input "+(j+1));
    try{
      const skill=study({fields,target:"output",rows});
      if(!skill.ok||skill.kind!=="formula")return null;
      const r=skill.predict(input.xs);
      if(r.value==null)return null;
      return {subject:"Learned pattern",answer:"My estimate is "+unit.replace("#",r.value)+"."+(r.estimated?" That’s outside the examples.":""),
        method:skill.rule+". Checked against "+skill.held+" other saved examples. Inputs follow the order in your question."};
    }catch{return null;}
  }
  // Practice against independent local counters. Only observations cross
  // into study(). Fresh checks are out of range and never enter a fit.
  function practice(seed){
    let s=seed>>>0;
    const draw=max=>1+((s=(Math.imul(s,1664525)+1013904223)>>>0)>>>8)%max;
    const repeat=(n,unit)=>{let sum=0;while(n-->0)sum+=unit;return sum;};
    const tasks=[
      {fields:["rows","seats"],target:"capacity",measure:(n,size)=>repeat(n,size)},
      {fields:["income","cost"],target:"contribution",measure:(a,b)=>a-b},
      {fields:["orders","stock"],target:"items filled",measure:(a,b)=>{let c=0;while(a-->0&&b-->0)c++;return c;}},
      {fields:["boxes","packs","pieces"],target:"shipment",measure:(n,a,b)=>repeat(n,repeat(a,b))},
      {fields:["price","cost","units"],target:"margin total",measure:(a,b,n)=>repeat(n,a-b)},
      {fields:["requested","available","rate"],target:"booking cost",measure:(a,b,rate)=>{let cost=0;while(a-->0&&b-->0)cost+=rate;return cost;}}
    ];
    const skills=[],results=[];
    for(const {fields,target,measure} of tasks){
      const sample=(i,offset)=>[offset+i,draw(29)+offset,draw(17)].slice(0,fields.length);
      const rows=Array.from({length:28},(_,i)=>{
        const x=sample(i,1);return [...x,measure(...x)].map(String);
      });
      const m=study({fields,target,rows},0,skills);
      let passed=0;
      if(m.ok)for(let i=0;i<32;i++){
        const x=sample(i,35),out=m.predict(x.map(String));
        if(out.value!=null&&near(+out.value,measure(...x)))passed++;
      }
      results.push({target,passed,used:m.parents||[]});
      skills.push(passed===32?m:{ok:false});
    }
    return {results,skills};
  }
  return {acquire,study,fromAnswers,practice};
})();
