/* Learn from question/answer examples on the device. Text labels supervise
   the role classifier. No formula IDs come from the demonstrations. */
const ExampleEngine323=(()=>{
  "use strict";
  const fmt=n=>String(+n.toFixed(5));
  const ok=n=>Number.isFinite(n)&&Math.abs(n)<1e11;
  const near=(a,b)=>ok(a)&&ok(b)&&Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b));
  const number=/\d+(?:\.\d+)?/g;
  const clean=s=>s.toLowerCase().replace(/’/g,"'").replace(/(\d+) (?:per cent|percent)\b/g,"$1%")
    .replace(/[?!.,]+$/,"").trim();
  const tokens=s=>clean(s).replace(number," # ").replace(/[^a-z# ]/g," ")
    .replace(/\b(buy|sell|earn|spend|pay)ing\b/g,"$1").replace(/\bcharging\b/g,"charge").split(/\s+/)
    .filter(x=>x&&!/^(the|is|was|were|i|a|an|in|have|my|me|and|on|at|it|for|do|can|what|if|of|our|with|to|are|please|how|many|will|we|s|ve|from|per)$/.test(x))
    .map(x=>x==="roas"?x:x.replace(/(box|bus)es$/,"$1").replace(/([a-z]{3,})s$/,"$1"));
  const unique=a=>[...new Set(a)];
  const range=n=>Array.from({length:n},(_,i)=>i);
  function orders(ids){
    if(ids.length<2)return [ids];
    return ids.flatMap(i=>orders(ids.filter(j=>j!==i)).map(rest=>[i,...rest]));
  }
  // Multinomial logistic regression from zero weights. Each row has a
  // sparse set of categorical features. Fixed ordering makes replay stable.
  function train(rows,n){
    const W=new Map();
    function infer(xs){
      const scores=Array(n).fill(0);
      for(const x of xs){
        const w=W.get(x);if(w)for(let k=0;k<n;k++)scores[k]+=w[k];
      }
      return scores;
    }
    for(let epoch=0;epoch<30;epoch++){
      for(let j=0;j<rows.length;j++){
        const [xs,y]=rows[(j+epoch)%rows.length],s=infer(xs);
        const max=Math.max(...s),e=s.map(v=>Math.exp(v-max)),z=e.reduce((a,b)=>a+b);
        for(const x of xs){
          if(!W.has(x))W.set(x,new Float64Array(n));
          const w=W.get(x);
          for(let k=0;k<n;k++)w[k]+=.16*((k===y?1:0)-e[k]/z);
        }
      }
    }
    return infer;
  }
  function context(words,pos){
    const features=[];
    for(const d of [-2,-1,1,2]){
      const x=words[pos+d];
      if(!x||x==="#"||Math.abs(d)===2&&words[pos+d/2]==="#")continue;
      features.push(d+"="+x);
      if(Math.abs(d)===1)features.push("near="+x);
    }
    // Keep a unit phrase attached to its own amount. The noun on its
    // own can refer to the total, the completed part or the rate.
    if(["page","item","box"].includes(words[pos+1])&&words[pos+2]&&words[pos+2]!=="#")
      features.push("unit="+words[pos+2]);
    return features;
  }
  function program(n,rows){
    // Bounded expression synthesis. No strings can execute. No fitted
    // constants, copies of answers or lookups by task name.
    const all=[],record=(run,show)=>all.push({run,show});
    const ceil=x=>Math.ceil(x-Number.EPSILON*Math.abs(x)*2);
    for(const [a,b,c] of orders(range(n))){
      if(n===2){
        record(x=>x[a]+x[b],v=>v[a]+" + "+v[b]);
        record(x=>x[a]-x[b],v=>v[a]+" − "+v[b]);
        record(x=>x[a]*x[b],v=>v[a]+" × "+v[b]);
        record(x=>x[a]/x[b],v=>v[a]+" ÷ "+v[b]);
        record(x=>ceil(x[a]/x[b]),v=>"Round up ("+v[a]+" ÷ "+v[b]+")");
        record(x=>100*x[a]/x[b],v=>v[a]+" ÷ "+v[b]+" × 100");
        for(const d of [a,b])record(x=>100*(x[a]-x[b])/x[d],v=>"("+v[a]+" − "+v[b]+") ÷ "+v[d]+" × 100");
      }else{
        record(x=>x[a]*x[b]+x[c],v=>v[a]+" × "+v[b]+" + "+v[c]);
        record(x=>x[a]*x[b]-x[c],v=>v[a]+" × "+v[b]+" − "+v[c]);
        record(x=>(x[a]-x[b])*x[c],v=>"("+v[a]+" − "+v[b]+") × "+v[c]);
        record(x=>x[a]/(x[b]-x[c]),v=>v[a]+" ÷ ("+v[b]+" − "+v[c]+")");
        record(x=>(x[a]-x[b])/x[c],v=>"("+v[a]+" − "+v[b]+") ÷ "+v[c]);
        record(x=>ceil((x[a]-x[b])/x[c]),v=>"Round up (("+v[a]+" − "+v[b]+") ÷ "+v[c]+")");
      }
    }
    const fit=rows.slice(0,-3),hold=rows.slice(-3);
    const matches=all.filter(p=>fit.every(([x,y])=>near(p.run(x),y)));
    if(!matches.length||!matches.every(p=>hold.every(([x,y])=>near(p.run(x),y))))
      throw Error("The examples don’t verify one reliable calculation. Vary the numbers and check the last three answers.");
    return {predict(x){
      if(x.length!==n||!x.every(ok))return null;
      const v=matches[0].run(x);
      return matches.every(p=>near(p.run(x),v))?v:null;
    },show:matches[0].show};
  }
  const cueMatch=(s,c)=>c.split("|").some(k=>(" "+s+" ").includes(" "+k+" "));
  function prepare(source){
    const {fields,samples}=source,n=fields.length;
    const examples=samples.map(([q,x,y])=>{
      const order=[];
      const text=q.replace(/\b([ABC])\b/g,(_,letter)=>{
        const id=letter.charCodeAt(0)-65;order.push(id);return x[id];
      });
      if(order.length!==n||unique(order).length!==n||!order.every(i=>i<n))throw Error("Check role labels in "+q);
      return {text,order,words:tokens(text),x,y};
    });
    const data=[];
    for(const ex of examples.slice(0,-3)){
      let j=0;
      ex.words.forEach((v,i)=>{if(v==="#")data.push([context(ex.words,i),ex.order[j++]]);});
    }
    const labels=source.aliases.map((s,i)=>unique([fields[i],...s.split("|")].flatMap(k=>tokens(k).slice(-1))));
    labels.forEach((list,k)=>list.forEach(w=>{for(const pos of [-1,1])data.push([[pos+"="+w,"near="+w],k]);}));
    labels.forEach((list,k)=>list.forEach(w=>data.push([["unit="+w],k])));
    return {...source,labels,examples,roles:train(data,n),perms:orders(range(n)),
      formula:program(n,examples.map(({x,y})=>[x,y]))};
  }
  function build(corpus){
    const tasks=corpus.map(prepare);
    const rows=tasks.flatMap((t,i)=>[
      ...t.examples.slice(0,-3).map(e=>[unique(e.words.filter(w=>w!=="#")),i]),
      ...t.cue.split("|").map(k=>[k.split(" "),i])
    ]);
    const predict=train(rows,tasks.length);
    const model={tasks,predict};
    for(const t of tasks){
      t.verified=t.examples.slice(-3).every(e=>{
        const x=bind(t,e.words,values(e.text));
        return rank(model,e.words)[0]?.t===t&&x&&x.every((v,i)=>v===e.x[i])&&near(t.formula.predict(x),e.y);
      });
    }
    return model;
  }
  function rank(model,words){
    const scores=model.predict(unique(words.filter(w=>w!=="#"))),s=words.join(" ");
    return model.tasks.map((t,i)=>({t,score:scores[i]}))
      .filter(({t})=>cueMatch(s,t.cue)).sort((a,b)=>b.score-a.score);
  }
  // Rank complete assignments instead of labeling each number independently.
  function bind(t,words,values){
    const positions=words.map((v,i)=>v==="#"?i:-1).filter(i=>i>=0);
    if(positions.length!==values.length||values.length!==t.fields.length)return null;
    // Explicit, unique field labels take precedence over statistical cues.
    for(const delta of [-1,1]){
      const tags=positions.map(i=>t.fields.findIndex(k=>tokens(k)[0]===words[i+delta]));
      if(tags.every(i=>i>=0)&&unique(tags).length===tags.length)
        return t.fields.map((_,k)=>values[tags.indexOf(k)]);
    }
    const scores=positions.map(i=>t.roles(context(words,i)));
    const assignments=t.perms.map(order=>({order,score:order.reduce((a,k,i)=>a+scores[i][k],0)}))
      .sort((a,b)=>b.score-a.score);
    const best=assignments[0];
    if(best.score-assignments[1].score<.7||best.score<1||
       best.order.filter((k,i)=>scores[i][k]>.2).length<t.fields.length-1){
      // Local noun groups can still give a complete, unambiguous mapping.
      // Never use magnitude to decide which value belongs in a role.
      const tags=positions.map(i=>{
        const before=words[i-1],after=words[i+1],unit=after==="page"?words[i+2]:after;
        if(t.name==="Reading plan"){
          if(/^(day|daily|dag)$/.test(unit))return "daily";
          if(/^(finished|done|read|completed|gelezen)$/.test(unit))return "read";
          if(/^(novel|book|total|boek)$/.test(unit))return "pages";
        }
        if(t.name==="Capacity"){
          if(/^(hold|fit|seat|capacity)$/.test(before))return "capacity";
          if(/^(carry|transport|pack|deliver|move|total)$/.test(before))return "total";
        }
        return null;
      });
      if(!t.fields.every(f=>tags.includes(f)))return null;
      return t.fields.map(f=>values[tags.indexOf(f)]);
    }
    return t.fields.map((_,k)=>values[best.order.indexOf(k)]);
  }
  function values(s){return (s.match(number)||[]).map(Number);}
  function safe(s){
    return s.length<450&&!/(?:[-+−/]\s*[$€£]?\s*\d|\d,\d|\d\s*[%:/]|\d[a-z]|[a-z]\d|\d\s*(?:k|million|thousand|hundred|billion|cents?|percent)\b)/i.test(s)
      &&unique(s.match(/[€£$]/g)||[]).length<=1;
  }
  const reply=(answer,extra={})=>({subject:"Worked example",answer,privateTurn:true,...extra});
  // Personal lessons use exact masked wording and numeric evidence only.
  // They cannot shadow ordinary commands. They need an explicit "solve" prefix.
  function lesson(raw){
    const mask=q=>clean(q).replace(number,"#").replace(/[ ,]+/g," ");
    if(typeof raw!=="string"||raw.length>6000)throw Error("Use up to 6,000 characters.");
    const lines=raw.trim().split(/\n/).filter(s=>s.trim());
    if(lines.length<8||lines.length>32)throw Error("Use 8 to 32 worked questions.");
    const seen=new Set(),phrases=[],rows=[];
    for(const line of lines){
      const parts=line.split(/\s*(?:=>|→)\s*/);
      const q=clean(parts[0]),x=values(q);
      if(parts.length!==2||!/^-?\d+(?:\.\d+)?$/.test(parts[1].trim())||!ok(+parts[1])||
         x.length<2||x.length>3||!x.every(ok)||!safe(q)||!/[a-z]{2}/.test(q)||!/^[a-z0-9 ,.'?]+$/.test(q)||
         rows.length&&rows[0][0].length!==x.length)throw Error("Use plain words and two or three positive numbers in consistent order, then => and the numeric answer.");
      if(seen.has(x.join()))throw Error("Vary the input numbers on every row.");
      seen.add(x.join());phrases.push(mask(q));rows.push([x,+parts[1]]);
    }
    const p=program(rows[0][0].length,rows);
    return {phrases:unique(phrases),count:rows.length,formula:p,try(q){
      const x=values(q);
      if(!safe(q)||!this.phrases.includes(mask(q)))return null;
      const v=p.predict(x);
      return v===null?null:reply(fmt(v),{value:v,method:p.show(x)+" = "+fmt(v)+". Learned from "+(rows.length-3)+" examples and checked on three others."});
    }};
  }
  return {build,rank,bind,tokens,values,clean,lesson,safe,reply,fmt};
})();
