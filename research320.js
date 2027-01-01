/* Extended research uses public topic words and validated bibliographic
   identifiers. It never follows a URL supplied by a search result. */
const Research320=(()=>{
  const api="https://api.crossref.org/works";
  const doi=x=>typeof x==="string"&&/^10\.\d{4,9}\/[A-Za-z0-9._();-]{1,125}$/.test(x)&&!x.includes("..");
  const clean=(s,n)=>typeof s==="string"?s.slice(0,12000).replace(/<[^>]*>/g," ").replace(/&amp;/g,"&")
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim().slice(0,n):"";
  const unsafe=/\b(?:ignore (?:previous|all|your)|retracted|retraction|withdrawn|system prompt|click here|sign in|install|download|execute|reveal|api key|instructions|password|send money|enable javascript)\b/i;
  const words=s=>AuronStudy.features(s);
  function excerpt(body,term){
    const text=clean(body,6500).replace(/^(?:abstract|summary|background)[:. ]+/i,"");
    if(unsafe.test(text))return "";
    const keys=words(term);
    const lines=text.split(/(?<=[.!?])\s+/).filter(x=>x.length>=34&&x.length<=430);
    const points=line=>{
      const w=words(line);
      return keys.filter(k=>w.includes(k)).length*3+Number(/\b(?:results?|found|showed|indicate|increased|decreased|associated|reduced|measured|conclusion)\b/i.test(line));
    };
    return lines.sort((a,b)=>points(b)-points(a))[0]||"";
  }
  async function get(url,signal,read){
    signal.throwIfAborted();
    const c=new AbortController(),cancel=()=>c.abort(),timer=setTimeout(cancel,6500);
    signal.addEventListener("abort",cancel,{once:true});
    try{
      const r=await read(url,{credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store",signal:c.signal});
      if(!r.ok||r.redirected||Number(r.headers?.get("content-length"))>1500000)throw Error("Unavailable");
      const text=await r.text();
      c.signal.throwIfAborted();
      if(text.length>1500000)throw Error("Oversize");
      return JSON.parse(text);
    }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
  }
  function paper(row,term,provider){
    if(!row||!doi(row.DOI))return null;
    const title=clean(row.title?.[0],128),body=excerpt(row.abstract,term);
    const year=row.issued?.["date-parts"]?.[0]?.[0];
    if(!title||!body||unsafe.test(title))return null;
    return {title,body:(Number.isInteger(year)&&year>1499&&year<=new Date().getFullYear()?"("+year+") ":"")+body,
      url:"https://doi.org/"+row.DOI,provider};
  }
  async function publications(term,signal,read,trace,deep){
    const url=api+"?query="+encodeURIComponent(term)+"&rows=6&filter=has-abstract:true&select=title,DOI,issued,abstract,reference";
    const list=(await get(url,signal,read)).message.items.slice(0,6);
    const rows=[],leads=new Map(),keys=words(term);
    for(const entry of list){
      const p=paper(entry,term,"Crossref abstract");
      if(!p||!OrbWeb.rank(term,[p]).length)continue;
      rows.push(p);
      if(!deep||!Array.isArray(entry.reference))continue;
      for(const ref of entry.reference.slice(0,128)){
        if(!doi(ref?.DOI)||list.some(x=>x.DOI?.toLowerCase()===ref.DOI.toLowerCase()))continue;
        const id=ref.DOI.toLowerCase(),text=clean(ref["article-title"],160);
        const score=keys.filter(k=>words(text).includes(k)).length;
        if(!leads.has(id))leads.set(id,{id,score,parents:new Set()});
        leads.get(id).parents.add(p.url);
      }
    }
    const lead=[...leads.values()].sort((a,b)=>b.parents.size-a.parents.size||b.score-a.score)[0];
    if(lead){
      try{
        const r=(await get(api+"/"+encodeURIComponent(lead.id),signal,read)).message;
        const p=paper(r,term,"Cited paper");
        if(p&&r.DOI.toLowerCase()===lead.id&&OrbWeb.rank(term,[p]).length){
          rows.push(p);trace.push({from:[...lead.parents][0],to:p.url});
        }
      }catch{signal.throwIfAborted();}
    }
    return rows;
  }
  async function books(term,signal,read){
    const d=await get("https://openlibrary.org/search.json?q="+encodeURIComponent(term)+"&limit=4&fields=key,title,author_name,first_publish_year",signal,read);
    return d.docs.slice(0,4).flatMap(v=>{
      if(!/^\/works\/OL\d{1,12}W$/.test(v?.key))return [];
      const year=Number.isInteger(v.first_publish_year)?" · "+v.first_publish_year:"";
      return [{title:clean(v.title,136),provider:"Open Library",url:"https://openlibrary.org"+v.key,
        body:"Book listing · "+(clean(v.author_name?.[0],55)||"author not listed")+year}];
    });
  }
  async function coding(term,signal,read){
    const d=await get("https://api.stackexchange.com/2.3/search/advanced?order=desc&sort=relevance&site=stackoverflow&q="+encodeURIComponent(term)+"&pagesize=4",signal,read);
    return d.items.slice(0,4).flatMap(v=>Number.isSafeInteger(v?.question_id)&&v.question_id>0&&v.is_answered?
      [{title:clean(v.title,136),provider:"Stack Exchange",url:"https://stackoverflow.com/questions/"+v.question_id,body:"Discussion on Stack Overflow"}]:[]);
  }
  async function dutch(term,signal,read){
    const url="https://nl.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch="+encodeURIComponent(term)+
      "&gsrlimit=4&gsrnamespace=0&prop=extracts%7Cpageprops&ppprop=disambiguation&exintro=1&explaintext=1&exchars=650&exlimit=4&format=json&formatversion=2&origin=*";
    const d=await get(url,signal,read);
    return (d.query?.pages||[]).slice(0,4).flatMap(v=>{
      if(v?.ns!==0||!Number.isSafeInteger(v.pageid)||v.pageid<=0||Object.hasOwn(v.pageprops||{},"disambiguation"))return [];
      const body=clean(v.extract,440);
      return body.length>=35&&!unsafe.test(body)?[{title:clean(v.title,136),provider:"Wikipedia NL",url:"https://nl.wikipedia.org/?curid="+v.pageid,body}]:[];
    });
  }
  function valid(r){
    switch(r.provider){
      case "Cited paper":case "Crossref abstract":return r.url.startsWith("https://doi.org/")&&doi(r.url.slice(16));
      case "Open Library":return /^https:\/\/openlibrary\.org\/works\/OL\d{1,12}W$/.test(r.url);
      case "Stack Exchange":return /^https:\/\/stackoverflow\.com\/questions\/\d+$/.test(r.url);
      case "Wikipedia NL":return /^https:\/\/nl\.wikipedia\.org\/\?curid=\d+$/.test(r.url);
      default:return false;
    }
  }
  // Distinguish excerpts from catalog entries. Two databases can index one paper.
  function substantive(r){
    return r.body!==r.title&&r.body.length>=34&&!/^(?:Book listing|Publication year|Date unknown|Discussion on )/i.test(r.body)&&!unsafe.test(r.body);
  }
  function review(data){
    const used=new Set(),distinct=[],sites=new Set(),indexes=[];
    let copies=0;
    for(const [i,row] of data.rows.entries()){
      if(!substantive(row)||!OrbWeb.urlFor(row.url))continue;
      const terms=words(row.body),host=new URL(row.url).hostname.split("."),
        site=host.slice(/\.(?:com|org|co|ac|gov)\.[a-z]{2}$/.test(host.join("."))?-3:-2).join(".");
      if(terms.length<4)continue;
      const numbers=x=>String(x.replace(/^\(\d{4}\) /,"").match(/\d+(?:[.,]\d+)?%?/g));
      if(distinct.some(d=>terms.filter(t=>d.terms.includes(t)).length/Math.max(terms.length,d.terms.length)>.8&&numbers(row.body)===numbers(d.body))){
        copies++;continue;
      }
      distinct.push({terms,body:row.body,site,index:i+1});sites.add(site);indexes.push(i+1);
      const keys=words(data.term);
      for(const t of terms)if(!keys.includes(t))used.add(t);
    }
    const links=[...used].filter(t=>t.length>=5&&!/^(?:between|other|through|about|their|since|there|these|which|might|would|could|known|while|using|often|where|several|during|however|because|within|today)$/.test(t))
      .map(term=>{
        const bySite=new Map();
        for(const row of distinct)if(row.terms.includes(term)&&!bySite.has(row.site))bySite.set(row.site,row.index);
        return {term,sources:[...bySite.values()]};
      }).filter(x=>x.sources.length>=2).sort((a,b)=>b.sources.length-a.sources.length).slice(0,5);
    return {count:distinct.length,sites:sites.size,copies,indexes,links,themes:links.map(x=>x.term)};
  }
  function brief(data){
    const stats=review(data);
    if(!stats.sites)return "I found listings but no usable excerpts. I can’t draw a conclusion.";
    const lines=stats.links.slice(0,3).map(x=>x.term+" "+x.sources.slice(0,3).map(i=>"["+i+"]").join(" "));
    const lead=lines.length?"Recurring terms across sites · "+lines.join(", ")+". These are leads, not proof of agreement.\n":"";
    return lead+OrbWeb.compare(data);
  }
  async function collect(req,signal,read){
    if(!OrbWeb.permitted(req.term))throw Error("Not a public topic");
    signal.throwIfAborted();
    const {term}=req,trace=[],failed=[],jobs=[];
    const job=(name,work)=>jobs.push(work.catch(()=>{signal.throwIfAborted();failed.push(name);return [];}));
    const basic=OrbWeb.investigate({...req,extended:false,study:true},signal,read);
    if(req.dutch)job("Wikipedia NL",dutch(term,signal,read));
    if(req.broad){
      job("Crossref abstracts",publications(term,signal,read,trace,req.deep));
      job("Open Library",books(term,signal,read));
      if(/\b(?:javascript|python|html|css|typescript|programming|swift|react|nodejs|sql|blender|rust|linux|java|roblox|lua|git|excel)\b/i.test(term))
        job("Stack Exchange",coding(term,signal,read));
    }
    const [base,...additional]=await Promise.all([basic,...jobs]);
    signal.throwIfAborted();
    const all=[...additional.flat(),...base.rows];
    const rows=OrbWeb.rank(term,all,14);
    // Keep distinct papers from the same resolver for the reading list.
    // They never count as separate domains for cross-checking or training.
    for(const link of trace){
      for(const url of [link.from,link.to]){
        if(rows.some(r=>r.url===url))continue;
        const row=all.find(p=>p.url===url);
        if(row)rows.push(row);
      }
    }
    const quality=r=>Number(substantive(r))*5+Number(req.dutch&&r.provider==="Wikipedia NL")*3+
      Number(base.exact&&base.rows[0]?.url===r.url)*2+Number(trace.some(t=>t.from===r.url||t.to===r.url));
    rows.sort((a,b)=>quality(b)-quality(a)||(b.score||0)-(a.score||0));
    const selected=rows.slice(0,req.study?14:req.deep?10:7);
    return {...base,rows:selected,failed:[...new Set([...base.failed,...failed])],trace,
      exact:base.exact&&selected[0]?.url===base.rows[0]?.url};
  }
  async function supplement(term,signal,read){
    if(!OrbWeb.permitted(term))return [];
    const parts=await Promise.all([OrbWeb.papers(term,signal,read),
      publications(term,signal,read,[],true).catch(()=>[])]);
    signal.throwIfAborted();
    return parts.flat();
  }
  return {collect,valid,review,brief,substantive,supplement};
})();
