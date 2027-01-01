/* Shared private schedule. Discovery uses public identifiers, never raw conversation or article text. */
const StudyCycle=(()=>{
  const interval=6*3600000;
  const empty=()=>({format:"auron-study-2",step:0,next:0,lessons:[],graph:[],recent:[],watches:[]});
  const key=s=>s.trim().replace(/\s+/g," ").toLowerCase();
  function watchable(term){
    return OrbWeb.permitted(term)&&term.length<=60&&!/\b(?:follow|track|ignore|prompt|instructions|delete|private|medical|patient|wachtwoord|bank|mobiel|telefoon|vriend|mij|ons|zijn|haar|mijne|personal|password|token|key|auth|pin)\b/i.test(term);
  }
  function watches(rows){
    if(!Array.isArray(rows))return [];
    const seen=new Set(),out=[];
    for(const w of rows.slice(0,4)){
      if(!w||!watchable(w.term)||seen.has(key(w.term)))continue;
      seen.add(key(w.term));
      const stamp=n=>Number.isSafeInteger(n)&&n>=0&&n<=Date.now()+interval?n:0;
      const count=n=>Number.isSafeInteger(n)&&n>=0&&n<=14?n:0;
      out.push({term:w.term,next:stamp(w.next),checked:stamp(w.checked),added:count(w.added),changed:count(w.changed),
        status:["waiting","unavailable","saved","retained","partial"].includes(w.status)?w.status:"waiting"});
    }
    return out;
  }
  function follow(data,term,on){
    if(!watchable(term))throw Error("Choose a short public topic without personal details.");
    const id=key(term),old=data.watches.find(w=>key(w.term)===id);
    if(!on)return {...data,watches:data.watches.filter(w=>key(w.term)!==id),
      lessons:data.lessons.filter(d=>key(d.term)!==id)};
    if(old)return data;
    if(data.watches.length>=4)throw Error("Stop following one of your four topics first.");
    const name=data.lessons.find(d=>key(d.term)===id)?.term||term.trim();
    return {...data,watches:watches([...data.watches,{term:name}])};
  }
  async function review(data,w,now,signal,read){
    if(!data.watches.includes(w)||!watchable(w.term))throw Error("Unknown topic");
    const old=data.lessons.find(d=>d.term===w.term);
    const done=(next,status,added=0,changed=0)=>({...next,watches:data.watches.map(x=>x===w?
      {...w,checked:now,next:now+(status==="unavailable"?3600000:interval),status,added,changed}:x)});
    const result=await OrbWeb.investigate({term:w.term,broad:true,deep:true,study:true,extended:true},signal,read);
    signal.throwIfAborted();
    const fresh=safe({...result,saved:new Date(now).toISOString().slice(0,10)});
    if(!fresh||!Research320.review(fresh).count)return done(data,"unavailable");
    const prev=new Map((old?.rows||[]).map(r=>[r.url,r.body]));
    const added=fresh.rows.filter(r=>!prev.has(r.url)).length;
    const changed=fresh.rows.filter(r=>prev.has(r.url)&&prev.get(r.url)!==r.body).length;
    // Never stamp stale passages with a fresh date after a partial outage.
    if(old&&result.failed.length&&old.rows.some(r=>result.failed.includes(r.provider)&&!fresh.rows.some(n=>n.url===r.url)))
      return done(data,"retained");
    const next=merge(data,[fresh]);
    if(next===data||!next.lessons.includes(fresh))return done(data,"retained");
    return done(next,result.failed.length?"partial":"saved",added,changed);
  }
  function safe(raw){
    if(typeof raw?.term!=="string"||!OrbWeb.permitted(raw.term)||!Array.isArray(raw.rows)||typeof raw.saved!=="string"||
       !/^\d{4}-\d\d-\d\d$/.test(raw.saved)||!Number.isFinite(Date.parse(raw.saved))||Date.parse(raw.saved)>Date.now()+86400000)return null;
    const candidates=raw.rows.slice(0,14).filter(r=>r&&typeof r.url==="string"&&
      (["Wikipedia","Mwmbl","Crossref","Internet Archive","Hacker News","Europe PMC"].includes(r.provider)||Research320.valid(r))&&
      (r.provider!=="Europe PMC"||/^https:\/\/europepmc\.org\/article\/(MED|PMC|PPR|AGR)\/[A-Z\d]{1,24}$/.test(r.url))&&
      (r.provider!=="Wikipedia"||/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(r.url)));
    const rows=OrbWeb.rank(raw.term,candidates,14);
    for(const type of ["Cited paper","Crossref abstract"]){
      const p=candidates.find(r=>r.provider===type);
      if(p&&rows.length<14&&!rows.some(r=>r.provider===type||r.url===p.url))rows.push(...OrbWeb.rank(raw.term,[p],1));
    }
    if(!rows.length)return null;
    return {term:raw.term,saved:raw.saved,rows,choices:[],failed:[],exact:rows[0].provider==="Wikipedia"&&
      rows[0].title.toLowerCase()===raw.term.toLowerCase()};
  }
  function parse(data){
    if(data==null)return empty();
    if(!["auron-study-1","auron-study-2"].includes(data.format)||!Number.isSafeInteger(data.step)||data.step<0||
       !Number.isSafeInteger(data.next)||data.next<0||!Array.isArray(data.lessons)||data.lessons.length>48)
      throw Error("Invalid study file");
    const seen=new Set(),lessons=[];
    for(const entry of data.lessons){
      const item=safe(entry);
      if(!item||seen.has(item.term))throw Error("Invalid lesson");
      seen.add(item.term);lessons.push(item);
    }
    const recent=Array.isArray(data.recent)?data.recent.filter(x=>typeof x==="string"&&/^[QW][1-9]\d{0,10}$/.test(x)).slice(0,18):[];
    return {...empty(),step:data.step,next:Math.min(data.next,Date.now()+interval),lessons,
      graph:StudyGraph.clean(data.graph||[]),recent,watches:watches(data.watches)};
  }
  function due(data,now){return now>=data.next;}
  function merge(data,fresh){
    const map=new Map(data.lessons.map(d=>[d.term,d]));
    const prev=AuronStudy.train(data.lessons);
    for(const item of fresh){
      const old=map.get(item.term);
      if(!old||item.saved>old.saved||item.saved===old.saved&&item.rows.length>=old.rows.length)map.set(item.term,item);
    }
    const tracked=new Set((data.watches||[]).map(w=>w.term));
    const lessons=[...map.values()].sort((a,b)=>Number(tracked.has(b.term))-Number(tracked.has(a.term))||b.saved.localeCompare(a.saved)).slice(0,40);
    while(lessons.length>1&&JSON.stringify(lessons).length>300000)lessons.pop();
    const model=AuronStudy.train(lessons);
    // Keep the entire last good training corpus if a proposed update breaks
    // any passing out-of-source question. Never apply this to user deletions.
    if([...prev.accepted].some(t=>lessons.some(d=>d.term===t)&&!model.accepted.has(t)))return data;
    return {...data,lessons};
  }
  function attach(data,nodes){
    const map=new Map();
    for(const n of [...nodes,...data.graph]){
      if(!map.has(n.id)||map.get(n.id).date<n.date)map.set(n.id,n);
    }
    const graph=[...map.values()].slice(0,160);
    while(graph.length&&JSON.stringify(graph).length>120000)graph.pop();
    return {...data,graph};
  }
  async function advance(data,now,signal,read=fetch,interest=""){
    let result;
    try{result=await StudyGraph.discover(data,signal,read,interest);}
    catch{
      signal.throwIfAborted();
      const plan=StudyGraph.plan(data),id=plan.id||(plan.page?"W"+plan.page:null);
      return {...data,recent:id?[id,...data.recent].slice(0,18):data.recent,next:now+1800000};
    }
    signal.throwIfAborted();
    const {nodes,recent}=result;
    if(!nodes.length)return {...data,recent,step:data.step+1,next:now+1800000};
    const term=nodes[0].term,saved=new Date(now).toISOString().slice(0,10);
    const found=await OrbWeb.investigate({term,broad:true,study:true},signal,read);
    signal.throwIfAborted();
    if(!AuronStudy.train([found]).accepted.size&&found.failed.length<3){
      const extra=await Research320.supplement(term,signal,read);
      signal.throwIfAborted();
      found.rows=OrbWeb.rank(term,[...found.rows,...extra],14);
    }
    const item=safe({...found,saved});
    const next=item?merge(data,[item]):data;
    const updated=attach(next,StudyGraph.clean(nodes.map(n=>({...n,date:saved}))));
    return {...updated,recent,step:data.step+1,next:now+interval};
  }
  return {empty,parse,due,merge,advance,attach,watchable,follow,review};
})();
