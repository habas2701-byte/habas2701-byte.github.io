/* Shared private schedule. Discovery uses public identifiers, never raw conversation or article text. */
const StudyCycle=(()=>{
  const interval=6*3600000;
  const empty=()=>({format:"auron-study-2",step:0,next:0,lessons:[],graph:[],recent:[]});
  function safe(raw){
    if(typeof raw?.term!=="string"||!OrbWeb.permitted(raw.term)||!Array.isArray(raw.rows)||typeof raw.saved!=="string"||
       !/^\d{4}-\d\d-\d\d$/.test(raw.saved)||!Number.isFinite(Date.parse(raw.saved))||Date.parse(raw.saved)>Date.now()+86400000)return null;
    const rows=OrbWeb.rank(raw.term,raw.rows.slice(0,14).filter(r=>r&&typeof r.url==="string"&&
      ["Wikipedia","Mwmbl","Crossref","Internet Archive","Hacker News","Europe PMC"].includes(r.provider)&&
      (r.provider!=="Europe PMC"||/^https:\/\/europepmc\.org\/article\/(MED|PMC|PPR|AGR)\/[A-Z\d]{1,24}$/.test(r.url))&&
      (r.provider!=="Wikipedia"||/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(r.url))),14);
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
      graph:StudyGraph.clean(data.graph||[]),recent};
  }
  function due(data,now){return now>=data.next;}
  function merge(data,fresh){
    const map=new Map(data.lessons.map(d=>[d.term,d]));
    const prev=AuronStudy.train(data.lessons);
    for(const item of fresh){
      const old=map.get(item.term);
      if(!old||item.saved>old.saved||item.saved===old.saved&&item.rows.length>=old.rows.length)map.set(item.term,item);
    }
    const lessons=[...map.values()].sort((a,b)=>b.saved.localeCompare(a.saved)).slice(0,40);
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
      const extra=await OrbWeb.papers(term,signal,read);
      signal.throwIfAborted();
      found.rows=OrbWeb.rank(term,[...found.rows,...extra],14);
    }
    const item=safe({...found,saved});
    const next=item?merge(data,[item]):data;
    const updated=attach(next,StudyGraph.clean(nodes.map(n=>({...n,date:saved}))));
    return {...updated,recent,step:data.step+1,next:now+interval};
  }
  return {empty,parse,due,merge,advance,attach};
})();
