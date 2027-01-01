/* A bounded arithmetic learner. Only numbers and operator IDs cross the
   experiment boundary. Neither executable code nor private tables are saved. */
const Cognition327=(()=>{
  "use strict";
  const valid=x=>Number.isFinite(x)&&Math.abs(x)<=1e10;
  const near=(a,b)=>valid(a)&&valid(b)&&Math.abs(a-b)<=1e-8+1e-10*Math.abs(b);
  const number=x=>String(+x.toPrecision(10));
  const bases=[
    [(x,y)=>x+y,(x,y)=>"("+x+" + "+y+")"],
    [(x,y)=>Math.abs(x-y),(x,y)=>"abs("+x+" − "+y+")"],
    [(x,y)=>x*y,(x,y)=>"("+x+" × "+y+")"],
    [Math.max,(x,y)=>"max("+x+", "+y+")"],
    [Math.min,(x,y)=>"min("+x+", "+y+")"],
    [(x,y)=>Math.ceil(x/y),(x,y)=>"ceil("+x+" ÷ "+y+")"],
    [(x,y)=>Math.ceil(y/x),(x,y)=>"ceil("+y+" ÷ "+x+")"]
  ];
  const transformations=[
    [(v,k)=>v%k,(v,k)=>"("+v+" mod "+k+")"],
    [(v,k)=>Math.min(v,k),(v,k)=>"min("+v+", "+k+")"],
    [(v,k)=>Math.ceil(v/k),(v,k)=>"ceil("+v+" ÷ "+k+")"],
    [(v,k)=>Math.floor(v/k),(v,k)=>"floor("+v+" ÷ "+k+")"],
    [(v,k)=>Math.max(0,v-k),(v,k)=>"max(0, "+v+" − "+k+")"],
    [(v,k,s)=>(v+s)%k,(v,k,s)=>"(("+v+" + "+s+") mod "+k+")"]
  ];
  const key=p=>p[0]*transformations.length+p[1];
  function decode(p){
    if(!Array.isArray(p)||p.length!==6||!p.every(valid))return null;
    const [f,t,k,a,b,c]=p;
    if(![f,t,k].every(Number.isInteger)||!bases[f]||!transformations[t]||k<2||k>256||!a||
       (t===5?(!Number.isInteger(c)||c<1||c>=k||k>32):c&&t!==4))return null;
    const [base,label]=bases[f],[op,format]=transformations[t];
    const slope=t===5?0:c;
    return {p,run:([x,y])=>{
      const v=base(x,y);
      return valid(v)?a*op(v,k,c)+b+slope*v:NaN;
    },show:([x,y])=>{
      const v=label(x,y);
      return (a===1?"":number(a)+" × ")+format(v,k,c)+(slope?" + "+number(slope)+" × "+v:"")+(b?" + "+number(b):"");
    }};
  }
  // Start with a two-input feature, mutate its response curve and fit
  // coefficients. When a single slope fails, evolve a continuous second
  // segment. The training sample alone determines every surviving program.
  function synthesize(rows,templates){
    const peers=[],Y=rows.map(r=>r[2]);
    const low=Y.indexOf(Math.min(...Y)),high=Y.indexOf(Math.max(...Y));
    let tried=0,first=0;
    if(low===high)return {tried,peers,first};
    const features=bases.map(([fn])=>rows.map(r=>fn(r[0],r[1])));
    for(const id of templates){
      const f=Math.floor(id/6),t=id%6,V=features[f],op=transformations[t][0];
      if(!V.every(valid))continue;
      const i=V.indexOf(Math.min(...V)),j=V.indexOf(Math.max(...V));
      const span=V[j]-V[i];if(!span)continue;
      const order=t===4?V.map((_,l)=>l).sort((a,b)=>V[a]-V[b]):[];
      for(let k=2;k<=(t===5?32:256);k++)for(let shift=t===5?1:0;shift<(t===5?k:1);shift++){
        tried++;
        const l=op(V[low],k,shift),h=op(V[high],k,shift);
        function propose(a,b,c=0){
          if(!valid(a)||!valid(b)||!valid(c)||near(a,0))return;
          // z − positive(z − k) is exactly min(z,k).
          if(c&&a===-c&&templates.includes(f*6+1))return;
          for(let n=0;n<V.length;n++)if(!near(a*op(V[n],k,shift)+b+c*V[n],Y[n]))return;
          const rule=decode([f,t,k,a,b,shift||c]);
          if(rule){peers.push(rule);if(!first)first=tried;}
        }
        if(l!==h){
          const a=(Y[high]-Y[low])/(h-l);
          propose(a,Y[low]-a*l);
        }
        if(t===4&&V[i]<k&&V[j]>k){
          const q=order.find(n=>V[n]>V[i]&&V[n]<=k);
          if(q===undefined||!order.some(n=>V[n]>k&&V[n]<V[j]))continue;
          const c=(Y[q]-Y[i])/(V[q]-V[i]),b=Y[i]-c*V[i];
          if(!near(c,0))propose((Y[j]-c*V[j]-b)/(V[j]-k),b,c);
        }
      }
    }
    return {peers,tried,first};
  }
  function random(seed){
    let s=seed>>>0;
    return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return 1+(s>>>25);};
  }
  // Paired interventions hold one variable fixed. No inference about
  // real-world causes from observational tables is allowed.
  const grid=[[1,1],[128,1],[1,128],[128,128],[7,4],[19,31],[98,23],[74,87],[2,3],[56,41],[4,91],[84,6]];
  // A scale-free representation of a response curve. Learn the order
  // between measured values without manual labels. Mask the last four
  // observations when ranking previous programs, then score the four
  // missing positions before allowing the prior to steer search order.
  function signature(ys){
    const out=[];
    for(let i=1;i<ys.length;i++)for(let j=0;j<i;j++)out.push(Math.sign(ys[i]-ys[j]));
    return out;
  }
  function rank(rows,memory){
    const target=signature(rows.map(r=>r[2])),distance=(s,a,b)=>s.slice(a,b).reduce((n,v,i)=>n+Number(v!==target[i+a]),0);
    const old=memory.map(m=>{
      const sig=signature(grid.map(x=>m.run(x)));
      return {id:key(m.p),miss:distance(sig,0,28),check:distance(sig,28,target.length)};
    }).sort((a,b)=>a.miss-b.miss);
    const best=old[0],use=best&&best.check<=4;
    const order=[...new Set([...(use?[best.id]:[]),...Array.from({length:bases.length*transformations.length},(_,i)=>i)])];
    return {order,prior:use?best.id:null,maskedErrors:best?.check??null};
  }
  const inRange=([a,b])=>[a,b].every(v=>Number.isInteger(v)&&v>=1&&v<=128);
  const votes=(peers,x)=>new Set(peers.map(m=>number(m.run(x)))).size;
  function experiment(observe,seed,memory=[],plan=0){
    const rand=random(seed),seen=new Set(),rows=[];
    const read=x=>{
      const k=x.join();
      if(seen.has(k)||!inRange(x))throw Error("Invalid or repeated probe.");
      seen.add(k);
      const v=observe(x[0],x[1]);
      if(!valid(v))throw Error("Measurement unavailable.");
      return v;
    };
    for(const x of grid)rows.push([...x,read(x)]);
    const meta=rank(rows,memory);
    const {peers,tried,first}=synthesize(rows,meta.order);
    let pool=peers;
    const log=[];
    // Generate interventions where surviving programs actually disagree.
    // The audit set is drawn only after choosing and freezing a program.
    for(let step=0;step<12&&pool.length>1&&pool.length<=128;step++){
      let best,score=1,selected;
      function consider(x){
        if(!inRange(x)||seen.has(x.join()))return;
        const n=votes(pool,x);
        if(n>score){best=x;score=n;selected=strategy;}
      }
      let strategy=plan;
      for(const type of [plan,1-plan]){
        strategy=type;
        if(type===0)for(let i=0;i<64;i++)consider([rand(),rand()]);
        else for(const {p:[,,k]} of pool)for(const d of [-1,0,1]){
          const v=k+d;
          consider([v,1]);consider([128,v-128]);consider([v,128]);consider([1,v]);
        }
        if(score===pool.length)break;
      }
      if(!best)break;
      const y=read(best);
      pool=pool.filter(p=>near(p.run(best),y));
      log.push({x:best,choices:score,left:pool.length,selected});
    }
    const stats={tried,first,inputs:seen.size,initial:peers.length,remaining:pool.length,log,
      prior:meta.prior,maskedErrors:meta.maskedErrors,effects:[rows[1][2]-rows[0][2],rows[2][2]-rows[0][2]]};
    if(pool.length!==1)return {...stats,ok:false,reason:pool.length?"Competing rules remain.":"No rule explains the observations."};
    const winner=pool[0],tests=[];
    let correct=0;
    while(tests.length<32){
      const x=[rand(),rand()];
      if(seen.has(x.join()))continue;
      const y=read(x);tests.push([...x,y]);
      if(near(winner.run(x),y))correct++;
    }
    if(correct!==32)return {...stats,ok:false,correct,reason:"Fresh measurements rejected this rule."};
    return {...stats,ok:true,correct,p:winner.p,tests};
  }
  // The instruments are fixed and read-only. The learner receives a
  // measurement function, never an instrument index or a target expression.
  const instruments=[
    ["Parcel tiers","simulation",(x,y)=>{const total=x+y;return 9+Math.min(83,total)*3+Math.max(0,total-83)*7;}],
    ["Clock hours","device",(x,y)=>new Date(Date.UTC(2024,0,1,x+y)).getUTCHours()],
    ["Byte wrapping","device",(x,y)=>new Uint8Array([x*y])[0]],
    ["Team capacity","simulation",(x,y)=>{let load=x+y,n=0;while(load>0){n++;load-=13;}return n*6+5;}],
    ["Clamped pixels","device",(x,y)=>new Uint8ClampedArray([x*y])[0]],
    ["Weekday","device",(x,y)=>new Date(Date.UTC(2024,0,6+x+y)).getUTCDay()],
    ["Surplus units","simulation",(x,y)=>5*Math.max(0,Math.abs(x-y)-28)+11],
    ["Batch rebate","simulation",(x,y)=>{const n=Math.max(x,y);return n<49?4*n+3:195+2*(n-48);}],
    ["Warehouse cycles","simulation",(x,y)=>{let count=x+y;while(count>=17)count-=17;return count;}]
  ];
  // Recombine five ways of pooling loads with different billing policies.
  // Rates, thresholds and behavior vary per seed. The seed belongs to
  // the instrument, never to the inference or scoring routines.
  function workshop(seed){
    const r=random(seed),group=r()%5,billing=r()%5,limit=9+r()%38,fee=r(),rate=1+r()%7;
    return (x,y)=>{
      const units=[x+y,x>y?x-y:y-x,x*y,x>y?x:y,x>y?y:x][group];
      const whole=Math.trunc(units/limit),left=units-whole*limit;
      const charge=[left,units>limit?limit:units,whole+Number(left>0),whole,units>limit?units-limit:0][billing];
      return fee+rate*charge;
    };
  }
  const keyName="auron.cognition.327",period=6*3600000;
  function verify(e,index){
    const rule=decode(e?.p);
    if(!rule||!Array.isArray(e.tests)||e.tests.length!==32)return null;
    if(index===-1&&(!Number.isInteger(e.seed)||e.seed<0||e.seed>4294967295))return null;
    const unique=new Set(grid.map(x=>x.join()));
    const measure=index===-1?workshop(e.seed):instruments[index][2];
    for(const r of e.tests){
      if(!Array.isArray(r)||r.length!==3||!inRange(r))return null;
      const id=r.slice(0,2).join();
      if(unique.has(id)||!near(measure(r[0],r[1]),r[2])||!near(rule.run(r),r[2]))return null;
      unique.add(id);
    }
    return grid.every(x=>near(rule.run(x),measure(...x)))?rule:null;
  }
  function device(storage,clock=Date.now){
    function load(){
      const raw=storage()?.getItem(keyName)||"";
      const d=raw&&raw.length<=60000?JSON.parse(raw):{round:0,time:0,items:[],last:null};
      if(raw.length>60000||!Number.isSafeInteger(d?.round)||d.round<0||!Number.isFinite(d.time)||
         !Array.isArray(d.items)||d.items.length>instruments.length)throw Error("Check cognition storage.");
      let restored=0;
      const programs=[];
      for(let i=0;i<instruments.length;i++){
        const item=d.items[i];if(!item)continue;
        let rule=verify(item,i);
        if(!rule){
          restored++;
          rule=verify(item.backup,i);
          d.items[i]=rule?item.backup:null;
        }
        if(rule)programs.push({...rule,index:i});
      }
      const library=d.library??[];
      if(!Array.isArray(library)||library.length>25)throw Error("Check practice library.");
      d.library=[];
      for(const entry of library){
        const rule=verify(entry,-1);
        if(!rule){restored++;continue;}
        d.library.push(entry);programs.push({...rule,index:-1,seed:entry.seed});
      }
      return {raw,d,programs,restored};
    }
    function commit(raw,d){
      const db=storage();
      if(!db||(db.getItem(keyName)||"")!==raw)throw Error("Storage changed. No update saved.");
      const text=JSON.stringify(d);
      if(text.length>60000)throw Error("Practice archive full.");
      db.setItem(keyName,text);
    }
    function open(){
      const s=load();
      if(s.restored){s.d.recoveries=(s.d.recoveries||0)+s.restored;commit(s.raw,s.d);}
      return s;
    }
    function advance(seed,manual=false){
      if(!storage())return false;
      const {d,raw,programs,restored}=load(),now=clock();
      if(!manual&&!restored&&d.round&&now>=d.time&&now-d.time<period)return false;
      if(restored)d.recoveries=(d.recoveries||0)+restored;
      const index=d.round%instruments.length,previous=d.items[index];
      // Explore each probing policy, then favor the one that has resolved
      // disagreements with fewer readings. Count failures as zero reward.
      const stats=d.probes??[[0,0],[0,0]];
      if(!Array.isArray(stats)||stats.length!==2||!stats.every(s=>Array.isArray(s)&&s.length===2&&
        Number.isSafeInteger(s[0])&&s[0]>=0&&valid(s[1])&&s[1]>=0&&s[1]<=s[0]))throw Error("Invalid practice record.");
      const score=([n,r])=>n?r/n+Math.sqrt(2*Math.log(2+d.round)/n):Infinity;
      const plan=Number(score(stats[1])>score(stats[0]));
      const result=experiment(instruments[index][2],seed,programs,plan);
      if(result.ok){
        const {p,tests}=result,rule=decode(p);
        if(previous&&!previous.tests.every(r=>near(rule.run(r),r[2]))){
          result.ok=false;result.reason="Earlier measurements disagreed. Previous skill kept.";
        }else d.items[index]={p,tests,backup:previous?{p:previous.p,tests:previous.tests}:null};
      }
      const {tests,p,...report}=result;
      if(result.initial>1){
        stats[plan][0]++;
        if(result.ok)stats[plan][1]+=Number(result.log[0]?.selected===plan)/result.log.length;
      }
      d.probes=stats;
      const current=programs.filter(p=>p.index!==index||!result.ok);
      if(result.ok)current.push(decode(result.p));
      const trial=challenge((seed^0x738aab3)>>>0,current);
      const exerciseSeed=(Math.imul(seed,2654435761)+d.round)>>>0;
      const fresh=experiment(workshop(exerciseSeed),(seed+10903)>>>0,current,plan);
      const novel=fresh.ok&&d.library.length<25&&!current.some(m=>key(m.p)===key(fresh.p));
      if(novel)d.library.push({seed:exerciseSeed,p:fresh.p,tests:fresh.tests});
      d.round++;d.time=now;d.last={index,plan,trial,workshop:{ok:fresh.ok,novel,reason:fresh.reason},...report};
      commit(raw,d);
      return true;
    }
    return {advance,open,clear:()=>storage()?.removeItem(keyName)};
  }
  // Evolve a verified rounding operation into two parallel branches.
  // Fit the two independent coefficients and offset from three
  // non-collinear training points. All other training rows must agree.
  function parallel(X,Y,ids){
    const peers=[];
    let tried=0;
    const ops=[...new Set(ids.map(id=>id%6).filter(t=>t===2||t===3))];
    if(!ops.length||X.length<16||!X.every(inRange))return {peers,tried};
    function features(j){
      const list=[];
      for(const type of ops)for(let k=2;k<=128;k++){
        const [apply,format]=transformations[type],v=X.map(r=>apply(r[j],k));
        const distinct=new Set(v).size;
        if(distinct<2)continue;
        list.push({v,run:x=>apply(x[j],k),show:n=>format(n[j],k)});
      }
      return list;
    }
    const left=features(0),right=features(1);
    for(const a of left){
      const u=a.v,i=u.findIndex(v=>v!==u[0]),dx=u[i]-u[0],dy=Y[i]-Y[0];
      for(const b of right){
        tried++;
        const v=b.v,dz=v[i]-v[0];
        let j=1,det=0;
        for(;j<X.length;j++){
          det=dx*(v[j]-v[0])-dz*(u[j]-u[0]);
          if(det)break;
        }
        if(!det)continue;
        const beta=(dx*(Y[j]-Y[0])-dy*(u[j]-u[0]))/det;
        const alpha=(dy-beta*dz)/dx,bias=Y[0]-alpha*u[0]-beta*v[0];
        if(!valid(alpha)||!valid(beta)||!valid(bias)||near(alpha,0)||near(beta,0))continue;
        let matches=true;
        for(let l=0;l<X.length;l++)if(!near(alpha*u[l]+beta*v[l]+bias,Y[l])){matches=false;break;}
        if(!matches)continue;
        peers.push({run:x=>inRange(x)?alpha*a.run(x)+beta*b.run(x)+bias:NaN,
          show:n=>number(alpha)+" × "+a.show(n)+" + "+number(beta)+" × "+b.show(n)+" + "+number(bias)});
        if(peers.length>64)return {peers,tried};
      }
    }
    return {peers,tried};
  }
  // Use only verified operator pairs, refitting rates and thresholds on a
  // new table. Keep the vocabulary frozen for saved skills. Never select
  // among conflicting rules using the user's reserved outputs.
  function transfer(original,lab){
    const search=(X,Y,names,replay)=>{
      const pinned=replay?.format===327;
      const base=original(X,Y,names,pinned?undefined:replay);
      if(base.run||names.length!==2||X.length<10||replay!=null&&!pinned)return base;
      const ids=pinned?replay.ids:[...new Set(lab.open().programs.map(m=>key(m.p)))].sort((a,b)=>a-b);
      if(!Array.isArray(ids)||ids.length>34||!ids.every(i=>Number.isInteger(i)&&i>=0&&i<42))
        throw Error("Invalid learned methods.");
      if(!ids.length)return base;
      let {peers,tried}=synthesize(X.map((x,i)=>[...x,Y[i]]),ids);
      if(!peers.length){
        const pair=parallel(X,Y,ids);
        peers=pair.peers;tried+=pair.tried;
      }
      if(!peers.length||peers.length>64)return base;
      return {tried:base.tried+tried,count:peers.length,methods:{format:327,ids},
        rule:peers[0].show(names),source:"Autonomous cognition"+(peers.length>1?" · "+peers.length+" possible rules":""),
        run:x=>{
          const v=peers[0].run(x);
          return valid(v)&&peers.every(m=>near(m.run(x),v))?v:NaN;
        }};
    };
    search.direct=original.direct;
    search.previous=original.previous;
    return search;
  }
  // An unlabeled table of operating conditions is generated locally. Learn
  // to reconstruct masked costs from the rest of the same simulated ledger.
  // The simulator supplies facts only. It never gives search the parameters.
  function challenge(seed,programs){
    const rand=random(seed),threshold=35+rand(),fee=rand(),first=1+rand()%5,second=first+1+rand()%8;
    const cost=(a,b)=>{
      const units=a+b;
      return fee+Math.min(units,threshold)*first+Math.max(0,units-threshold)*second;
    };
    const seen=new Set(),draw=()=>{
      let x;do{x=[rand(),rand()];}while(seen.has(x.join()));
      seen.add(x.join());return x;
    };
    const rows=Array.from({length:24},()=>{const x=draw();return [...x,cost(...x)];});
    const ids=[...new Set(programs.map(m=>key(m.p)))];
    const {peers}=synthesize(rows,ids);
    let correct=0,unknown=0;
    for(let i=0;i<32;i++){
      const x=draw(),y=cost(...x),v=peers[0]?.run(x);
      if(!valid(v)||!peers.every(p=>near(v,p.run(x))))unknown++;
      else if(near(v,y))correct++;
    }
    return {correct,unknown,alternatives:peers.length};
  }
  function compare(program,x,y,x2,y2){
    if(!inRange([x,y])||!inRange([x2,y2]))throw Error("Use whole numbers from 1 to 128.");
    const before=program.run([x,y]),after=program.run([x2,y2]);
    const measure=program.index===-1?workshop(program.seed):instruments[program.index][2];
    if(!near(before,measure(x,y))||!near(after,measure(x2,y2)))throw Error("The measured result disagrees. I can’t use this estimate.");
    return {before,after,change:after-before};
  }
  // Expose the operator vocabulary without any practice data or rates.
  // Include both orders of the directional packing calculation.
  function features(fields,nums){
    const out=[];
    for(const i of nums)for(const j of nums)if(i<j){
      for(const k of [1,3,4,5,6]){
        const [fn,show]=bases[k];
        out.push({title:show(fields[i],fields[j]),value:x=>fn(+x[i],+x[j])});
      }
    }
    return out;
  }
  return {device,experiment,decode,transfer,compare,challenge,features,
    list:instruments.map(([name,type])=>({name,type}))};
})();
