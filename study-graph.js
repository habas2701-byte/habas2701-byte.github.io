/* Learn from typed public claims. No snippets, user text, executable content
   or URLs are used to construct a discovery request. */
const StudyGraph=(()=>{
  const verbs={P279:"is a kind of",P31:"is an instance of",P527:"includes",P361:"is part of",
    P2283:"uses",P1535:"is used by",P1056:"produces",P366:"is used for",P186:"is made from"};
  const qid=s=>typeof s==="string"&&/^Q[1-9]\d{0,10}$/.test(s);
  const title=s=>typeof s==="string"&&/^[\p{L}][\p{L} -]{1,48}$/u.test(s)&&s.split(" ").length<=6&&
    OrbWeb.permitted(s)&&!/\b(?:adult|weapon|porn|explosive|suicide|address|patient|delete|run|ignore|prompt|instructions|open|click|visit|edit|follow|system prompt|command|buy|contact|upload|credentials|personal|password|research|download)\b/i.test(s);
  const key=s=>s.toLowerCase().trim().replace(/^(?:a|an|the) /,"").replace(/[- ]+/g," ");
  const wiki="https://en.wikipedia.org/w/api.php?",wd="https://www.wikidata.org/w/api.php?";
  const dateOK=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&Date.parse(s)<=Date.now()+86400000;
  function clean(nodes){
    if(!Array.isArray(nodes)||nodes.length>160)throw Error("Invalid graph");
    const seen=new Set();
    return nodes.map(n=>{
      if(!qid(n?.id)||seen.has(n.id)||!title(n.name)||!title(n.term)||!dateOK(n.date)||
        !Array.isArray(n.edges)||n.edges.length>14)throw Error("Invalid entity");
      seen.add(n.id);
      const edges=n.edges.map(e=>{
        if(!Array.isArray(e)||typeof e[0]!=="string"||!Object.hasOwn(verbs,e[0])||!qid(e[1])||
          !title(e[2])||e[1]===n.id)throw Error("Invalid relationship");
        return e.slice(0,3);
      });
      return {id:n.id,name:n.name,term:n.term,date:n.date,edges};
    });
  }
  async function get(url,signal,read){
    signal.throwIfAborted();
    const c=new AbortController(),cancel=()=>c.abort(),timer=setTimeout(cancel,8500);
    signal.addEventListener("abort",cancel,{once:true});
    try{
      const r=await read(url,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store",signal:c.signal});
      if(!r.ok||r.redirected||Number(r.headers?.get("content-length"))>1500000)throw Error();
      const text=await r.text();
      if(text.length>1500000)throw Error();
      const d=JSON.parse(text);
      if(d.error)throw Error();
      return d;
    }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
  }
  async function entities(ids,claims,signal,read){
    if(!ids.length)return {};
    if(!ids.every(qid)||ids.length>48)throw Error("Unexpected item");
    const url=wd+"action=wbgetentities&ids="+ids.join("%7C")+"&props=labels"+
      (claims?"%7Cclaims%7Csitelinks&sitefilter=enwiki":"")+"&languages=en&origin=*&format=json";
    return (await get(url,signal,read)).entities||{};
  }
  function extract(entity){
    const edges=[];
    if(!entity?.claims||entity.claims.P31?.some(v=>["Q5","Q4167410","Q13406463"].includes(v.mainsnak?.datavalue?.value?.id)))return null;
    const name=entity.labels?.en?.value,term=entity.sitelinks?.enwiki?.title||name;
    if(!title(name)||!title(term)||!qid(entity.id))return null;
    for(const p of Object.keys(verbs)){
      const all=(entity.claims[p]||[]).filter(c=>["normal","preferred"].includes(c.rank)&&!Object.keys(c.qualifiers||{}).length);
      const preferred=all.some(c=>c.rank==="preferred");
      for(const c of all.filter(v=>!preferred||v.rank==="preferred").slice(0,4)){
        const id=c.mainsnak?.datavalue?.value?.id;
        if(qid(id)&&id!==entity.id&&!edges.some(e=>e[0]===p&&e[1]===id))edges.push([p,id]);
      }
    }
    return {id:entity.id,name,term,edges:edges.slice(0,14)};
  }
  function page(row){
    return row?.provider==="Wikipedia"&&row.url?.match(/^https:\/\/en\.wikipedia\.org\/\?curid=([1-9]\d{0,10})$/)?.[1]||"";
  }
  // Score missing endpoints more highly when they can connect existing
  // subjects. Failed and recently visited entities cool down automatically.
  function plan(data){
    const graph=data.graph||[],done=new Set(graph.map(n=>n.id)),recent=new Set(data.recent||[]);
    const candidates=new Map(),learned=new Set(compile(graph).rules.flatMap(rule=>[rule.p,rule.q]));
    for(const n of graph){
      for(const [p,id,name] of n.edges){
        if(done.has(id)||recent.has(id))continue;
        const old=candidates.get(id);
        const gap=["P527","P361","P2283","P1535"].includes(p)&&!learned.has(p);
        const score=(old?.score||0)+({P527:8,P279:7,P361:6,P1056:5,P2283:4,P31:3}[p]||2)+(gap?2:0);
        candidates.set(id,{id,name,score,reason:old?"Connects several known relationships":
          (gap?"Check the reverse link · ":"")+n.name+" "+verbs[p]+" "+name});
      }
    }
    const pages=data.lessons.flatMap(d=>{
      const id=page(d.rows[0]);
      if(!id||recent.has("W"+id)||graph.some(g=>key(g.term)===key(d.term)))return [];
      return [{page:id,name:d.term,reason:"Missing links for a saved subject"}];
    });
    const leads=[...candidates.values()].sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    if(pages.length&&(!leads.length||data.step%3===0))return pages[0];
    if(leads.length&&data.step%7!==6)return leads[0];
    return {name:"Discover a new subject",reason:"Explore outside the current branch"};
  }
  async function discover(data,signal,read,interest,explore=false){
    const lead=explore?{reason:"Explore another field"}:interest&&/^[1-9]\d{0,10}$/.test(interest)?{page:interest,reason:"Explore a recent public lookup"}:plan(data);
    let id=lead.id;
    if(!id){
      // An open set of new pages as well as curated subject entrances. Only
      // structured public IDs can be followed. No user-authored queries here.
      const fields=["Economics","Technology","Science","Art","Geography","Sport","Engineering","History","Mathematics","Commerce","Astronomy"];
      const params=lead.page?"pageids="+lead.page:explore&&data.step%2===1?
        "generator=random&grnnamespace=0&grnlimit=30&grnfilterredir=nonredirects":
        "generator=links&titles="+fields[data.step%fields.length]+"&gpllimit=100&gplnamespace=0";
      const r=await get(wiki+"action=query&"+params+"&prop=pageprops&ppprop=wikibase_item&format=json&formatversion=2&origin=*",signal,read);
      const pool=(r.query?.pages||[]).filter(p=>p.ns===0&&title(p.title)&&qid(p.pageprops?.wikibase_item)&&
        !data.recent.includes(p.pageprops.wikibase_item)&&!data.graph.some(n=>n.id===p.pageprops.wikibase_item));
      id=pool.length?pool[(data.step*17+Math.floor(Date.now()/86400000))%pool.length].pageprops.wikibase_item:null;
    }
    const recent=[...(lead.page?["W"+lead.page]:[]),...(id?[id]:[]),...data.recent].slice(0,18);
    if(!id)return {recent,nodes:[]};
    const root=extract((await entities([id],true,signal,read))[id]);
    if(!root||root.id!==id)return {recent,nodes:[]};
    const missing=[...new Set(root.edges.filter(e=>!data.graph.some(n=>n.id===e[1])).map(e=>e[1]))];
    const neighbors=missing.slice(0,3);
    const nodes=[root];
    try{
      const next=await entities(neighbors,true,signal,read);
      for(const k of neighbors){
        const n=extract(next[k]);if(n&&n.id===k)nodes.push(n);
      }
    }catch{signal.throwIfAborted();}
    const names=new Map(nodes.map(n=>[n.id,n.name]));
    const more=[...new Set(nodes.flatMap(n=>n.edges.map(e=>e[1])).filter(k=>!names.has(k)))].slice(0,48);
    let labels={};
    try{labels=await entities(more,false,signal,read);}
    catch{signal.throwIfAborted();if(nodes.length===1)throw Error("No supporting labels");}
    for(const k of more){
      const label=labels[k]?.labels?.en?.value;
      if(title(label))names.set(k,label);
    }
    for(const n of nodes)n.edges=n.edges.flatMap(([p,k])=>names.has(k)?[[p,k,names.get(k)]]:[]);
    return {recent,nodes,reason:lead.reason};
  }
  // Learn whether the local evidence supports use of an inverse relationship.
  // Each test hides the forward assertion for one distinct pair. Both labels
  // are required on at least two OTHER pairs before predicting the hidden one.
  function compile(nodes){
    const labels=new Map(),index=new Map(),edges=new Map();
    function alias(id,name){
      const k=key(name);
      index.set(k,index.has(k)&&index.get(k)!==id?null:id);
      if(!labels.has(id))labels.set(id,name);
    }
    for(const n of nodes){alias(n.id,n.name);alias(n.id,n.term);}
    const links=(id,p)=>(edges.get(id)||[]).filter(e=>e.p===p);
    function add(a,p,b,path){
      if(a===b||links(a,p).some(e=>e.b===b))return;
      if(!edges.has(a))edges.set(a,[]);
      edges.get(a).push({a,p,b,path});
    }
    for(const n of nodes)for(const [p,b,name] of n.edges){
      alias(b,name);
      add(n.id,p,b,[{a:n.id,p,b,date:n.date}]);
    }
    const rules=[];
    for(const [p,q] of [["P527","P361"],["P2283","P1535"]]){
      const pairs=new Set();
      for(const n of nodes)for(const e of links(n.id,p)){
        if(links(e.b,q).some(x=>x.b===e.a))pairs.add(e.a+"/"+e.b);
      }
      const tests=[];
      for(const pair of pairs){
        const [a,b]=pair.split("/");
        // Fit on disjoint pairs, then predict the masked forward edge from
        // the reverse statement on this pair. Do not count duplicate IDs.
        const other=[...pairs].filter(k=>!k.split("/").some(v=>v===a||v===b));
        if(other.length>=2&&links(b,q).some(e=>e.b===a)&&!links(b,p).some(e=>e.b===a))tests.push(pair);
      }
      if(tests.length<3)continue;
      rules.push({p,q,checks:tests.length});
      for(const e of [...edges.values()].flat()){
        if((e.p===p||e.p===q)&&!links(e.b,e.p).some(x=>x.b===e.a))add(e.b,e.p===p?q:p,e.a,e.path);
      }
    }
    // A type can inherit a broader classification. An instance can traverse
    // a subclass edge but never a second instance edge. No causal inference.
    function types(id){
      const found=new Map(),queue=[...links(id,"P279"),...links(id,"P31")];
      for(const e of queue){
        if(e.b===id||found.has(e.b)||found.size>=80)continue;
        found.set(e.b,e);
        if(e.path.length>=4)continue;
        for(const z of links(e.b,"P279"))queue.push({...e,b:z.b,path:[...e.path,...z.path]});
      }
      return found;
    }
    function resolve(name){
      const k=key(name);
      if(index.has(k))return index.get(k);
      return index.get(k.replace(/s$/,""));
    }
    function proof(text,path){
      const rows=[],seen=new Set();
      for(const e of path){
        const from=labels.get(e.a);
        const body=from[0].toUpperCase()+from.slice(1)+" "+verbs[e.p]+" "+labels.get(e.b)+".";
        if(seen.has(body))continue;
        seen.add(body);
        rows.push({provider:"Wikidata",title:labels.get(e.a)+" · "+e.date,body,
          url:"https://www.wikidata.org/wiki/"+e.a+"#"+e.p});
      }
      return {answer:text+" "+rows.map(r=>r.body).join(" "),rows};
    }
    function ask(raw){
      const q=raw.trim().replace(/^(?:hey )?auron[, ]+/i,"").replace(/[.!?]+$/,"");
      let m=q.match(/^(?:is|are) (.+?) (a (?:type|kind|form) of |an instance of |an? )(.+)$/i);
      if(m){
        const a=resolve(m[1]),b=resolve(m[3]),hit=types(a).get(b);
        if(hit&&/ of $/i.test(m[2])&&(/instance/i.test(m[2])!==(hit.p==="P31")))return null;
        if(hit&&!types(b).has(a))return proof(hit.path.length>1?"Yes, by classification.":"Yes.",hit.path);
      }
      m=q.match(/^what (?:do|does) (.+?) and (.+?) (?:have in common|share)$/i);
      if(m){
        const a=resolve(m[1]),b=resolve(m[2]);
        if(a&&b&&a!==b){
          const left=types(a),right=types(b);
          const common=[...left.keys()].filter(k=>right.has(k)&&!types(k).has(a)&&!types(k).has(b))
            .sort((x,y)=>left.get(x).path.length+right.get(x).path.length-left.get(y).path.length-right.get(y).path.length)[0];
          if(common)return proof("They share a classification, "+labels.get(common)+".",[...left.get(common).path,...right.get(common).path]);
        }
      }
      m=q.match(/^(?:does|do) (.+?) (?:contain|include|have) (.+)$/i);
      if(m){
        const a=resolve(m[1]),b=resolve(m[2].replace(/^a (?:type|kind) of /i,""));
        for(const part of links(a,"P527")){
          const kind=types(part.b).get(b);
          if(part.b===b||kind&&!types(b).has(part.b)){
            const inverse=part.path[0].p!=="P527";
            return proof(inverse?"The learned inverse relation suggests yes.":"Yes, according to the component list.",
              [...part.path,...(kind?.path||[])]);
          }
        }
      }
      m=q.match(/^what (?:does|do) (.+?) (use|produce|include|contain)$/i);
      if(m){
        const p=({use:"P2283",produce:"P1056",include:"P527",contain:"P527"})[m[2].toLowerCase()];
        const facts=links(resolve(m[1]),p).slice(0,4);
        if(facts.length)return proof("From my saved sources.",facts.flatMap(e=>e.path));
      }
      return null;
    }
    let multi=0,example=null;
    for(const n of nodes){
      for(const e of types(n.id).values()){
        if(e.path.length>1&&!types(e.b).has(n.id)){
          multi++;
          const q="Is "+n.name+(e.p==="P31"?" an instance of ":" a kind of ")+labels.get(e.b)+"?";
          if(!example&&ask(q))example=q;
        }
      }
    }
    function connect(left,right,program,execute){
      const start=resolve(left),end=resolve(right);
      if(!start||!end||start===end||!program)return null;
      // Traverse either way, while preserving the original direction of
      // every citation. An association alone never implies causation.
      const ids=[start,...[...labels.keys()].filter(k=>k!==start&&k!==end),end];
      const lookup=new Map(ids.map((id,i)=>[id,i]));
      const raw=nodes.flatMap(n=>n.edges.map(([p,b])=>({a:n.id,p,b,date:n.date})));
      const arcs=raw.flatMap(e=>[[lookup.get(e.a),lookup.get(e.b),1,0],[lookup.get(e.b),lookup.get(e.a),1,0]]);
      const result=execute(program,{n:ids.length,edges:arcs},true);
      if(!result||!result.path.length||result.path.length>6)return null;
      return proof("I found this connection in the saved claims.",result.path.map(j=>raw[Math.floor(j/2)]));
    }
    return {ask,multi,example,rules,connect};
  }
  return {compile,plan,discover,clean,page,title};
})();
