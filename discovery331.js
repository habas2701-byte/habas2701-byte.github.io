// Local experiments. Only the instrument adapter knows the tool's identity.
// A hypothesis is an intercept plus up to three linear or quadratic terms.
const Discovery331=(()=>{
  "use strict";
  const near=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=1e-8+1e-11*Math.abs(b);
  const dot=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[i];return s;};
  const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const round=v=>Math.abs(v)<1e-12?0:Number(v.toPrecision(13));
  function terms(n){
    const t=Array.from({length:n},(_,j)=>[j]);
    for(let i=0;i<n;i++)for(let j=i;j<n;j++)t.push([i,j]);
    return t;
  }
  const value=(t,x)=>t.length===1?x[t[0]]:x[t[0]]*x[t[1]];
  function show(names,shape,w,b){
    const parts=shape.map((t,i)=>[w[i],t.map(j=>names[j]).join(" × ")]);
    if(b)parts.push([b,""]);
    return parts.map(([a,label],i)=>(a<0?(i?" − ":"−"):(i?" + ":""))+
      (label&&Math.abs(a)===1?"":Math.abs(a)+(label?" × ":""))+label).join("");
  }
  // Modified Gram-Schmidt on centered columns. Never solve a singular system.
  function fit(X,Y,allowed=null){
    const n=X[0]?.length;
    if(!n||n>4||X.length<6||X.length>36||X.length!==Y.length||
       !X.every(x=>x.length===n&&x.every(Number.isFinite))||!Y.every(Number.isFinite))return {models:[],tried:0};
    const ts=terms(n),cols=ts.map(t=>{
      const v=X.map(x=>value(t,x)),m=mean(v),a=v.map(z=>z-m);
      return {m,a,length:Math.sqrt(dot(a,a))};
    });
    const center=mean(Y),y=Y.map(a=>a-center),models=[];
    let tried=0;
    function propose(ids){
      tried++;
      const Q=[],R=[],w=[];
      for(const id of ids){
        const {length,a}=cols[id];
        if(!(length>1e-12))return;
        const u=a.slice(),r=[];
        for(const q of Q){
          const c=dot(q,u);r.push(c);
          for(let k=0;k<u.length;k++)u[k]-=c*q[k];
        }
        const d=Math.sqrt(dot(u,u));
        if(!(d>length*1e-7))return;
        r.push(d);R.push(r);Q.push(u.map(z=>z/d));
      }
      for(let j=ids.length-1;j>=0;j--){
        let c=dot(Q[j],y);
        for(let k=j+1;k<ids.length;k++)c-=w[k]*R[k][j];
        w[j]=round(c/R[j][j]);
        if(!w[j]||!Number.isFinite(w[j]))return;
      }
      const intercept=center-dot(w,ids.map(i=>cols[i].m)),shape=ids.map(i=>ts[i]);
      const b=near(intercept,0)?0:round(intercept);
      const run=x=>b+dot(w,shape.map(t=>value(t,x)));
      if(X.every((x,i)=>near(run(x),Y[i])))models.push({shape,run,show:names=>show(names,shape,w,b)});
    }
    function visit(left,from,ids){
      if(!left){propose(ids);return;}
      for(let i=from;i<=ts.length-left;i++)visit(left-1,i+1,[...ids,i]);
    }
    for(let k=1;k<=3&&!models.length;k++){
      if(allowed)for(const ids of allowed){if(ids.length===k)propose(ids);}
      else visit(k,0,[]);
    }
    return {models,tried};
  }
  function random(seed){
    let s=seed>>>0;
    return n=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return Math.floor(s*n/4294967296);};
  }
  function experiment(observe,seed){
    const draw=random(seed),X=[],Y=[],seen=new Set();
    function point(max,linked=false){
      const x=Array.from({length:4},()=>1+draw(max));
      if(linked)x[3]=x[0];
      return x;
    }
    function check(x){
      if(seen.has(x.join()))throw Error("Duplicate probe.");
      seen.add(x.join());
      const y=observe(x.slice());
      if(!Number.isFinite(y))throw Error("Invalid observation.");
      return y;
    }
    const add=x=>{Y.push(check(x));X.push(x);};
    let splits=0,proposals=0;
    // Begin with two correlated inputs. Choose an intervention that separates
    // explanations, or test a new combination if there is only one prediction.
    while(X.length<6){const x=point(37,true);if(!seen.has(x.join()))add(x);}
    for(;;){
      const {models,tried}=fit(X,Y);proposals+=tried;
      if(X.length>=10&&models.length===1){
        const m=models[0];let correct=0;
        // Freeze before opening the second stream. Nothing is refit on failure.
        for(let i=0;i<32;i++){
          let x;do{x=point(i%2?53:373);}while(seen.has(x.join()));
          const prediction=m.run(x),actual=check(x);
          if(near(prediction,actual))correct++;
        }
        return {ok:correct===32,correct,held:32,used:X.length,splits,proposals,model:correct===32?m:null};
      }
      if(!models.length||X.length>=14)return {ok:false,used:X.length,splits,proposals,held:0,correct:0};
      let choice,best=-1;
      for(let i=0;i<24;i++){
        const x=point(49);
        if(seen.has(x.join()))continue;
        const v=models.map(m=>m.run(x)),spread=Math.max(...v)-Math.min(...v);
        if(spread>best){best=spread;choice=x;}
      }
      if(best>1e-6)splits++;
      if(!choice)throw Error("No fresh probe.");
      add(choice);
    }
  }
  // A verified pattern transfers across column orders and subject names.
  // Transfer carries no numbers, labels, or rows from the original tool.
  function layouts(n,shapes){
    const labels=terms(n).map(t=>t.join()),seen=new Map();
    for(const shape of shapes){
      const vars=[...new Set(shape.flat())];
      function assign(map,unused){
        if(map.length===vars.length){
          const ids=shape.map(t=>labels.indexOf(t.map(j=>map[vars.indexOf(j)]).sort().join())).sort((a,b)=>a-b);
          seen.set(ids.join(),ids);return;
        }
        for(const j of unused)assign([...map,j],unused.filter(k=>k!==j));
      }
      assign([],Array.from({length:n},(_,i)=>i));
    }
    return [...seen.values()];
  }
  function extend(original,lab){
    const search=(X,Y,names,replay)=>{
      const pinned=replay?.format===331,n=names.length;
      const base=pinned?{tried:0}:original(X,Y,names,replay);
      if(base.run||(!pinned&&replay!=null)||n<1||n>4||X.length<6)return base;
      let ids=null;
      if(pinned){
        ids=replay.ids;
        if(!Array.isArray(ids)||!ids.length||ids.length>32||!ids.every(row=>Array.isArray(row)&&row.length&&row.length<=3&&
          row.every((v,i)=>Number.isInteger(v)&&v>=0&&v<terms(n).length&&(!i||v>row[i-1]))))
          throw Error("Invalid stored structure.");
      }else if(X.length<10){
        ids=layouts(n,lab?.open().items.map(i=>i.model.shape)??[]);
        if(!ids.length)return base;
      }
      const {models,tried}=fit(X,Y,ids),total=base.tried+tried;
      if(!models.length||models.length>32)return {tried:total};
      const index=terms(n).map(t=>t.join());
      return {tried:total,count:models.length,rule:models[0].show(names),
        source:X.length<10?"Independent practice · refitted structure":"Sparse equation search",
        methods:{format:331,ids:models.map(m=>m.shape.map(t=>index.indexOf(t.join())))},
        run:x=>{
          const v=models[0].run(x);
          return models.every(m=>near(m.run(x),v))?v:NaN;
        }};
    };
    search.direct=original.direct;search.previous=original.previous;
    return search;
  }
  function instrument(core,index,seed){
    const fields=["units","price","unit cost","fixed costs"];
    if(index<2)return {name:index?"total costs":"profit",fields,
      observe:([u,p,c,f])=>core.quick("sell "+u+" at "+p+" cost "+c+" fixed "+f)[index?"outlay":"net"]/100};
    if(index===2)return {name:"elapsed seconds",fields:["hours","minutes","seconds","start day"],
      observe:([h,m,s,d])=>(Date.UTC(2026,0,d,h,m,s)-Date.UTC(2026,0,d))/1000};
    // New synthetic instruments for continued practice on different structures.
    const draw=random(seed^0xf09b3ca7),pool=terms(4);
    const pieces=Array.from({length:3},()=>[pool.splice(draw(pool.length),1)[0],(1+draw(8))*(draw(2)?1:-1)]);
    const offset=draw(25)-12;
    return {name:"simulated exercise",fields:["a","b","c","d"],
      observe:x=>pieces.reduce((v,[t,w])=>v+w*value(t,x),offset)};
  }
  const key="auron.discovery.331",interval=6*3600000,capacity=32;
  // Canonicalize over permutations. A relabelled exercise isn't a new skill.
  const signature=shape=>layouts(4,[shape]).map(ids=>ids.join()).sort()[0];
  function device(storage,core,clock=Date.now){
    let cached=null;
    const validSeed=s=>Number.isInteger(s)&&s>=0&&s<=4294967295;
    function learn(index,seed){
      const {observe,fields,name}=instrument(core,index,seed),result=experiment(observe,seed);
      return result.ok?{...result,index,seed,name,rule:result.model.show(fields),pattern:signature(result.model.shape)}:null;
    }
    function open(){
      const raw=storage()?.getItem(key);
      if(!raw)return {at:0,round:0,items:[]};
      if(cached?.raw===raw)return cached.data;
      try{
        if(raw.length>1024)throw Error();
        const {at,round,seeds}=JSON.parse(raw);
        if(!Number.isSafeInteger(at)||at<0||at>clock()||!validSeed(round)||!Array.isArray(seeds)||
           seeds.length>capacity||seeds.length>round||seeds.length<Math.min(round,3)||!seeds.every(validSeed))throw Error();
        // Recreate and validate from scratch. No stored executable or coefficients.
        const items=[];
        for(const seed of seeds){
          const item=learn(items.length,seed);
          if(!item)break;
          items.push(item);
        }
        const data={at,round,items};
        cached={raw,data};return data;
      }catch{return {at:0,round:0,items:[]};}
    }
    function advance(seed,manual=false){
      const store=storage();
      if(!store||!validSeed(seed))return false;
      const data=open(),at=clock();
      if(!manual&&data.round&&at-data.at<interval)return false;
      const items=data.items.slice();
      let index=items.length,item;
      if(index<3)item=learn(index,seed);
      else{
        // Prefer an unfamiliar structure. If a practice round repeats, only
        // refresh the matching simulation. Never discard an unrelated pattern.
        const known=new Map(items.map(m=>[m.pattern,m.index])),draw=random(seed^0xb2148e31);
        for(let i=0;i<3;i++){
          item=learn(index,i?draw(4294967296):seed);
          if(!item)return false;
          if(!known.has(item.pattern))break;
        }
        const same=known.get(item.pattern);
        if(same!==undefined){
          if(same<3)item=items[same];
          index=same;
        }
      }
      if(!item||index>=capacity)return false;
      items[index]={...item,index};
      const round=data.round+1;
      const raw=JSON.stringify({at,round,seeds:items.map(i=>i.seed)});
      store.setItem(key,raw);cached={raw,data:{at,round,items}};return true;
    }
    function report(){
      const {items}=open(),m=items[0];
      if(!m)return {answer:"I don’t have a verified equation yet. Check Autonomous cognition to see whether study is enabled."};
      return {answer:(m.index===0?"I learned to calculate profit by testing the sales calculator.":"I learned a rule for "+m.name+".")+
        " It passed all 32 fresh checks."+(items.length===1?"":" I have "+items.length+" verified equations."),
        method:items.map(i=>i.name+" = "+i.rule+" · "+i.used+" probes · "+i.splits+" disagreements tested").join("\n")};
    }
    function target(text){
      const m=text.match(/^how many (?:units|items)(?: do i need(?: to sell)?)? to (?:make|earn) ([$€£]?\d+(?:[.,]\d{1,2})?) (?:in )?profit at ([$€£]?\d+(?:[.,]\d{1,2})?)(?: each)?[, ]+(?:unit )?costs? ([$€£]?\d+(?:[.,]\d{1,2})?)(?:[, ]+(?:and )?fixed(?: costs?)? ([$€£]?\d+(?:[.,]\d{1,2})?))?$/i);
      if(!m)return null;
      const item=open().items.find(i=>i.index===0);
      if(!item)return {answer:"I need a checked profit rule first. Open Autonomous cognition and run a practice round."};
      const fail={answer:"I couldn’t verify the minimum. Check the target, prices and costs."};
      try{
        if(new Set(text.match(/[$€£]/g)||[]).size>1)return {answer:"Use one currency throughout."};
        const [goal,p,c,f]=[m[1],m[2],m[3],m[4]||"0"].map(s=>Math.round(Number(s.replace(/^[$€£]/,"").replace(",","."))*100));
        if(goal<=0||Math.max(goal,p,c,f)>999999999||!p)return fail;
        if(p<=c)return {answer:"Each sale earns zero or less after unit cost. A positive profit target is unreachable at that price."};
        const predict=u=>Math.round(100*item.model.run([u,p/100,c/100,f/100]));
        let lo=1,hi=1000000;
        while(lo<hi){
          const mid=Math.floor((lo+hi)/2);
          if(predict(mid)>=goal)hi=mid;else lo=mid+1;
        }
        const check=u=>core.economics({price:p,cost:c,fixed:f},u).net;
        const now=check(lo),prior=check(lo-1);
        if(now!==predict(lo)||prior!==predict(lo-1)||prior>=goal||now<goal)return fail;
        return {answer:"You need "+lo+(lo===1?" unit":" units")+". That gives "+(now/100).toFixed(2)+" profit. One fewer gives "+(prior/100).toFixed(2)+".",
          method:"Learned from local trials · "+item.rule+". Both totals verified in cents. Only the costs you gave are included."};
      }catch{return fail;}
    }
    return {open,advance,report,target,clear(){cached=null;storage()?.removeItem(key);}};
  }
  return {experiment,extend,device};
})();
