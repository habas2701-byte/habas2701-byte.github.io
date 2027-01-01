/* Local program search and small random-feature neural regressors.
   The final partition has a veto only. Neither data nor programs are eval'd. */
const Cognition317=(()=>{
  "use strict";
  const mean=v=>v.reduce((s,n)=>s+n,0)/v.length;
  const number=x=>typeof x==="string"&&/^[+-]?\d+(?:\.\d+)?$/.test(x)&&Math.abs(+x)<=1e10;
  const near=(a,b)=>Number.isFinite(a)&&Math.abs(a-b)<=1e-8+1e-10*Math.abs(b);
  const fmt=n=>String(+n.toPrecision(12));
  function random(seed){
    let s=seed>>>0;
    return ()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296;
  }
  function symbolic(X,Y,fields){
    const vars=fields.map((label,j)=>({label,run:x=>x[j]}));
    const ops=[["+",(x,y)=>x+y],["−",(x,y)=>x-y],["×",(x,y)=>x*y],["÷",(x,y)=>y===0?NaN:x/y],["min",Math.min],["max",Math.max]];
    const unary=[["sqrt",Math.sqrt],["abs",Math.abs],["square",x=>x*x],["log1p",Math.log1p]];
    function combine(a,b,[op,fn]){
      return {label:op.length>1?op+"("+a.label+", "+b.label+")":"("+a.label+" "+op+" "+b.label+")",run:x=>fn(a.run(x),b.run(x))};
    }
    const lift=(a,[name,fn])=>({label:name+"("+a.label+")",run:x=>fn(a.run(x))});
    const first=vars.flatMap(a=>[...unary.map(op=>lift(a,op)),...vars.flatMap(b=>ops.map(op=>combine(a,b,op)))]);
    const baseline=mean(Y),models=[];
    let tried=0;
    function fit(f){
      tried++;
      const v=X.map(f.run),mu=mean(v);
      if(!Number.isFinite(mu))return;
      let cov=0,variance=0;
      for(let j=0;j<v.length;j++){cov+=(v[j]-mu)*(Y[j]-baseline);variance+=(v[j]-mu)**2;}
      if(variance<1e-14)return;
      const a=cov/variance,b=baseline-a*mu;
      if(!v.every((z,i)=>near(a*z+b,Y[i])))return;
      models.push({run:x=>a*f.run(x)+b,rule:(near(a,1)?"":fmt(a)+" × ")+f.label+(near(b,0)?"":" + "+fmt(b))});
    }
    for(const f of vars.concat(first))fit(f);
    if(!models.length)for(const f of first){
      for(const op of unary)fit(lift(f,op));
      for(const v of vars)for(const op of ops){
        fit(combine(f,v,op));
        if(op[0]==="÷"||op[0]==="−")fit(combine(v,f,op));
      }
    }
    // Broaden the grammar when a shallow explanation fails. The three
    // transforms are composed as closures, independent of column names.
    if(!models.length){
      for(const f of first)for(const op of unary)for(const outer of unary)fit(lift(lift(f,op),outer));
      for(const a of vars)for(const b of vars)for(const op of unary)for(const binary of ops){
        const pair=combine(lift(a,op),lift(b,op),binary);
        fit(pair);
        for(const outer of unary)fit(lift(pair,outer));
      }
    }
    if(!models.length)return {tried};
    return {tried,rule:models[0].rule,count:models.length,run:x=>{
      const value=models[0].run(x);
      return models.every(m=>near(m.run(x),value))?value:NaN;
    }};
  }
  function solve(A){
    for(let i=0;i<A.length;i++){
      let k=i;
      for(let j=i+1;j<A.length;j++)if(Math.abs(A[j][i])>Math.abs(A[k][i]))k=j;
      [A[i],A[k]]=[A[k],A[i]];
      const div=A[i][i];if(Math.abs(div)<1e-13)return null;
      A[i]=A[i].map(v=>v/div);
      for(let j=0;j<A.length;j++)if(i!==j){
        const m=A[j][i];A[j]=A[j].map((v,h)=>v-m*A[i][h]);
      }
    }
    return A.map(row=>row.at(-1));
  }
  function network(X,Y,width){
    const rand=random(397+width),d=X[0].length;
    const center=X[0].map((_,j)=>mean(X.map(x=>x[j])));
    const scale=center.map((a,j)=>Math.sqrt(mean(X.map(x=>(x[j]-a)**2)))||1);
    const weights=Array.from({length:width},()=>Array.from({length:d+1},()=>rand()*3-1.5));
    const embed=x=>[1,...weights.map(w=>Math.tanh(x.reduce((s,v,j)=>s+(v-center[j])/scale[j]*w[j],w[d])))];
    const rows=X.map(embed),A=rows[0].map((_,j)=>Array.from({length:width+2},(_,k)=>
      rows.reduce((s,r,i)=>s+r[j]*(k>width?Y[i]:r[k]),j===k&&j>0?1e-5:0)));
    const params=solve(A);
    return x=>params?embed(x).reduce((s,v,i)=>s+params[i]*v,0):NaN;
  }
  const widths=[4,8,12];
  function prior(memory){
    return widths.map(width=>{
      const trials=memory.filter(x=>x.width===width);
      return {width,rate:(1+trials.filter(x=>x.success).length)/(2+trials.length)};
    }).sort((a,b)=>b.rate-a.rate);
  }
  function neural(X,Y,memory){
    const score=prior(memory);
    const trials=score.map(({width,rate})=>{
      const errors=[];
      for(let k=0;k<3;k++){
        const keep=(_,i)=>i%3!==k,fn=network(X.filter(keep),Y.filter(keep),width);
        X.forEach((x,i)=>{if(i%3===k)errors.push(Math.abs(fn(x)-Y[i]));});
      }
      const error=mean(errors);
      return {width,error,adjusted:error*(1+.1*(1-rate))};
    }).sort((a,b)=>a.adjusted-b.adjusted);
    const best=trials[0],scale=Math.max(...Y)-Math.min(...Y),mae=mean(Y.map(v=>Math.abs(v-mean(Y))));
    if(!(best.error<Math.min(.06*scale,.5*mae)))return {trials};
    return {trials,rule:"Neural estimate · "+best.width+" hidden units",width:best.width,scale,run:network(X,Y,best.width)};
  }
  function learn(table,memory=[],neuralOnly=false,search=symbolic){
    Independent40.validate(table);
    const {fields,target,rows}=table,n=Math.floor(Math.min(48,rows.length)*.75);
    const train=rows.slice(0,n),hold=rows.slice(n);
    const fail=(reason,info={})=>({ok:false,reason,fields,target,used:n,held:hold.length,...info});
    if(!train.every(r=>r.every(number)))return fail("Use numerical inputs and outcomes for program search.");
    const X=train.map(r=>r.slice(0,-1).map(Number)),Y=train.map(r=>+r.at(-1));
    if(new Set(Y).size<4)return fail("Too little variation. Try a decision rule.");
    const exact=neuralOnly?{tried:0}:search(X,Y,fields);
    let m=exact;
    if(!m.run&&n>=18)m=neural(X,Y,memory);
    const meta={tried:exact.tried,trials:m.trials||[],width:m.width||0,count:m.count||0,
      methods:exact.methods,source:exact.source};
    if(!m.run)return fail("No reliable pattern on the fitting rows. Check for a missing input, noisy data or too few examples.",meta);
    const ranges=fields.map((_,j)=>[Math.min(...X.map(x=>x[j])),Math.max(...X.map(x=>x[j]))]);
    const outside=x=>x.some((z,j)=>z<ranges[j][0]||z>ranges[j][1]);
    const predict=values=>{
      if(values.length!==fields.length||!values.every(number))return {value:null,why:"Check numeric inputs."};
      const x=values.map(Number),v=m.run(x);
      if(m.width&&outside(x))return {value:null,why:"Outside the range of neural training."};
      if(!Number.isFinite(v)||Math.abs(v)>1e12)return {value:null,why:"Unstable calculation or disagreement between formulas."};
      return {value:fmt(v),estimated:!!m.width||outside(x),why:m.width?"Approximation within observed ranges.":outside(x)?"Outside the observed range.":"Consistent with the learned rule."};
    };
    const errors=[];
    for(const [i,row] of hold.entries()){
      const p=predict(row.slice(0,-1)),actual=+row.at(-1);
      const where=" Check data row "+(n+i+1)+".";
      if(p.value===null||!number(row.at(-1)))return fail((p.value===null?p.why:"Invalid outcome.")+where,meta);
      const error=Math.abs(+p.value-actual);
      if(m.width?error>.1*m.scale:!near(+p.value,actual))return fail("Blocked by reserved data. Error "+fmt(error)+"."+where,meta);
      errors.push(error);
    }
    if(m.width&&mean(errors)>.04*m.scale)return fail("Average reserved error exceeds 4% of training span.",meta);
    return {ok:true,kind:m.width?"approximation":"program",fields,target,used:n,held:hold.length,extra:0,
      predict,rule:m.rule,mae:mean(errors),...meta,kernel:m.width?null:m.run};
  }
  // Existing rules are checked first. Never rescue a veto using a different fit.
  function discover(table,parents,memory,strategy,history,search){
    const old=SkillLab.study(table,4,parents,strategy,history);
    if(old.ok||!old.reason?.startsWith("No supported formula"))return old;
    return learn(table,memory,false,search);
  }
  function practice(seed,memory=[]){
    const rand=random(seed),a=2+Math.floor(rand()*7),b=Math.floor(rand()*21);
    const grouped=rand()>.5;
    const measure=grouped?(x,y)=>Math.sqrt(x+y)*a+b:(x,y)=>a*Math.log1p(Math.abs(x-y))+b;
    const rows=Array.from({length:32},(_,i)=>[i+1,1+Math.floor(rand()*40)]);
    const table={fields:["x","y"],target:"practice",rows:rows.map(x=>[...x,measure(...x)].map(String))};
    const skill=learn(table),forecast=x=>b+a/(1+Math.exp(-(x-50)/16));
    let correct=0;
    if(skill.ok)for(let i=0;i<32;i++){
      const x=[i+41,Math.ceil(rand()*60)],p=skill.predict(x.map(String));
      if(p.value!==null&&near(+p.value,measure(...x)))correct++;
    }
    const curve={fields:["level"],target:"response",rows:Array.from({length:48},(_,i)=>{
      const x=i===0?0:i===1?100:rand()*100;
      return [String(x),String(forecast(x))];
    })};
    const model=learn(curve,memory,true);
    let maxError=Infinity;
    if(model.ok)maxError=Math.max(...Array.from({length:32},(_,i)=>{
      const x=(i+.5)*100/32,p=model.predict([String(x)]);
      return p.value===null?Infinity:Math.abs(+p.value-forecast(x))/a;
    }));
    return {correct,rule:skill.rule||skill.reason,tried:skill.tried,width:model.width,success:maxError<=.05,
      error:Number.isFinite(maxError)?maxError:null,reason:model.reason||"",table:correct===32?table:null};
  }
  return {learn,discover,practice,prior,symbolic};
})();
