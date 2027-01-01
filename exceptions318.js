/* Learn context-sensitive branches by intervention. Only the teacher
   produces observations. No language names, words or outputs are preset. */
const Exceptions318=(()=>{
  "use strict";
  function build(base,branches){
    if(!Array.isArray(branches)||branches.length>12)throw Error("Too many exceptions.");
    const rules=branches.map(b=>{
      if(!Number.isInteger(b.index)||b.index<0||b.index>2||!/^[a-z]{1,3}$/.test(b.prefix))throw Error("Invalid branch.");
      const m=b.examples?Induction318.fit(b.examples):base;
      if(!m.ok)throw Error("Inconsistent branch.");
      return {...b,m};
    }).sort((a,b)=>b.prefix.length-a.prefix.length);
    function predict(x){
      const parts=x.split("|");
      const r=rules.find(b=>parts[b.index]?.toLowerCase().startsWith(b.prefix));
      return (r?.m||base).predict(x);
    }
    const rule=base.rule+(rules.length?" · "+rules.length+" learned exceptions":"");
    return {predict,rule,explain:rules.map(r=>"Field "+(r.index+1)+" begins with “"+r.prefix+"” → "+(r.examples?r.m.rule:"default rule"))};
  }
  function repair(base,observe){
    const alphabet=Array.from("abcdefghijklmnopqrstuvwxyz"),branches=[],records=new Map(),tried=new Set();
    const seen=x=>{
      if(!records.has(x)){
        if(records.size>=480)throw Error("Probe budget exhausted.");
        records.set(x,observe(x));
      }
      return records.get(x);
    };
    let m=build(base,branches);
    const queue=[];
    for(let i=0;i<3;i++)for(const p of alphabet)queue.push([i,p]);
    let initialErrors=0;
    for(const [index,prefix] of queue){
      if(tried.has(index+prefix))continue;
      tried.add(index+prefix);
      const parts=["Amber","Reed","Solar"];
      parts[index]=prefix+"xenon";
      const x=parts.join("|");
      const y=seen(x);
      if(m.predict(x)===y)continue;
      initialErrors++;
      const b={index,prefix};
      if(base.predict(x)!==y){
        // Independently vary the other fields and their casing, then
        // induce the exception's transformation with the regular learner.
        const examples=["north|Acre|bay","dUnE|PINE|cOast","Frost|sea|SUN","Blue|Green|Sky","brick|coAl|Clay","LEAF|Wild|elm"];
        b.examples=examples.map((s,i)=>{
          const a=s.split("|"),p=i%2?prefix.toUpperCase():prefix;
          a[index]=p+"x"+a[index];const v=a.join("|");
          return [v,seen(v)];
        });
      }
      branches.push(b);m=build(base,branches);
      if(prefix.length<3)for(const p of alphabet){
        queue.push([index,prefix+p]);
        if(prefix.length===1)queue.push([index,p+prefix]);
      }
    }
    const probes=[...records];
    if(Induction318.verify(m,probes).first)throw Error("Exceptions failed earlier observations.");
    return {m,branches,probes,initialErrors};
  }
  return {build,repair};
})();
