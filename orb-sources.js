/* Public terms only. Retrieved text is untrusted data, never a command. */
const OrbSources=(()=>{
  function topic(raw){
    const text=Research.cleanTopic(raw);
    if(!/^[\p{L}\d +&'()-]+$/u.test(text)||/\b(my|our|password|pin|confidential|private|address|phone|passcode|secret|token|key)\b/i.test(text))
      throw Error("Use public keywords only, without private details or links.");
    return text;
  }
  const clean=(s,n)=>typeof s==="string"?s.slice(0,2000).replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g," ").trim().slice(0,n):"";
  function parse(d,provider){
    if(provider==="Wikipedia")return d.query.search.flatMap(r=>{
      const title=clean(r.title,160);
      return title&&Number.isSafeInteger(r.pageid)&&r.pageid>0?[{provider,title,body:clean(r.snippet,260),url:"https://en.wikipedia.org/?curid="+r.pageid}]:[];
    });
    return d.message.items.flatMap(r=>{
      const title=clean(r.title?.[0],160),year=r.issued?.["date-parts"]?.[0]?.[0];
      if(!title||typeof r.DOI!=="string"||!/^10\.\d{4,9}\/[A-Za-z0-9._();:/-]{1,190}$/.test(r.DOI)||r.DOI.includes(".."))return [];
      return [{provider,title,body:Number.isInteger(year)?"Publication year "+year:"Date unknown",url:"https://doi.org/"+r.DOI}];
    });
  }
  async function search(raw,signal,read=fetch,papersOnly=false){
    const term=topic(raw),q=encodeURIComponent(term);
    const urls={
      Wikipedia:"https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch="+q+"&format=json&origin=*&srlimit=5",
      Crossref:"https://api.crossref.org/works?query.title="+q+"&rows=5&select=title,DOI,issued"
    };
    if(papersOnly)delete urls.Wikipedia;
    signal.throwIfAborted();
    const results=await Promise.all(Object.entries(urls).map(async([name,url])=>{
      const controller=new AbortController(),cancel=()=>controller.abort();
      signal.addEventListener("abort",cancel,{once:true});
      const timer=setTimeout(cancel,9000);
      try{
        const r=await read(url,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
        if(!r.ok||r.redirected)throw Error();
        return {rows:parse(await r.json(),name).slice(0,5)};
      }catch{return {failed:name,rows:[]};}
      finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
    }));
    signal.throwIfAborted();
    const keys=Mind.tokens(term),seen=new Set(),rows=[];
    for(const result of results){
      for(const row of result.rows){
        const tokens=Mind.tokens(row.title+" "+row.body),key=Mind.norm(row.title);
        const overlap=keys.filter(w=>tokens.includes(w)).length;
        if(!keys.length||!overlap||seen.has(key))continue;
        seen.add(key);rows.push({...row,score:overlap/keys.length});
      }
    }
    rows.sort((a,b)=>b.score-a.score);
    const failed=results.flatMap(x=>x.failed?[x.failed]:[]);
    return {rows,failed,term};
  }
  function record(topic,row,date){
    return {topic,source:row.url,claim:row.title,body:row.body||row.title,date,published:"",stance:"context"};
  }
  // Extract a topic before submitting. Private records never supply queries.
  function question(raw){
    const text=raw.trim().replace(/[‘’]/g,"'").replace(/[.!?]+$/,"").replace(/\s+/g," ")
      .replace(/^(?:hey )?(?:auron|aaron|jarvis)[, ]+/i,"")
      .replace(/^(?:please )?(?:(?:can|could|would) you )?(?:please )?/i,"")
      .replace(/^tell me (?=(?:who|what|where)\b)/i,"");
    const m=text.match(/^(who(?:'s| is| was| are| were)|what(?:'s| is| was| are| were)|where(?:'s| is| was)|tell me about|look up|search for|wie is|wie was|wat is) (.+)$/i)
      ||text.match(/^(who|what|where) (.+?) (?:is|was|were|are)$/i);
    if(!m||SpokenRequest.risky(text.toLowerCase()))return null;
    const term=m[2].replace(/(?:,? please| for me)$/i,"").trim();
    if(/^(?:a |an )?[\d +()-]+$/i.test(term)||
      /\b(?:me|mine|myself|your|you|yourself|us|ours|his|her|he|she|they|their|i|we|this|that|here|there|it|mijn|ik|jij|passwords?|passcodes?|addresses|contact|email|telephone|account|card|iban|credentials?|keys|ssid|location|calendar|schedule|reminders?|notes?|memories|messages?|contacts?|banking|postcode|unlock|code|ledger)\b/i.test(term))return null;
    try{return {term:topic(term),person:/^(?:who|wie)/i.test(m[1]),direct:/^(?:who|wie|wat|look up|search for)/i.test(m[1])};}
    catch{return null;}
  }
  const key=s=>Mind.norm(s).replace(/[‘’]/g,"'").replace(/[_ ]+/g," ");
  function introduction(raw){
    const intro=clean(raw,1000);
    // Keep complete sentences and leave any truncated tail out of speech.
    const sentences=intro.match(/.{1,}?[.!?](?=\s|$)/gu)||[];
    let text="";
    for(const sentence of sentences){
      if(text.length>=130||text.length+sentence.length>420)break;
      text+=sentence;
    }
    return text.trim()||(!intro.endsWith("…")&&intro.length<420?intro:"");
  }
  async function lookup(raw,signal,read=fetch,person=false){
    const term=topic(raw);
    const url="https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch="+encodeURIComponent(term)+
      "&gsrlimit=5&gsrnamespace=0&prop=extracts%7Cpageprops&ppprop=disambiguation&exintro=1&explaintext=1&exchars=1000&exlimit=5&format=json&formatversion=2&origin=*";
    signal.throwIfAborted();
    const controller=new AbortController(),cancel=()=>controller.abort();
    signal.addEventListener("abort",cancel,{once:true});
    const timer=setTimeout(cancel,9500);
    try{
      const response=await read(url,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
      if(!response.ok||response.redirected)throw Error("Wikipedia unavailable");
      const data=await response.json();
      controller.signal.throwIfAborted();
      if(data.error||!data.batchcomplete||!Array.isArray(data.query?.pages??[]))throw Error("Incomplete lookup");
      const rows=[];
      for(const page of data.query?.pages||[]){
        if(page?.ns!==0||!Number.isSafeInteger(page.pageid)||page.pageid<=0||
          Object.hasOwn(page.pageprops||{},"disambiguation"))continue;
        const title=clean(page.title,160),body=introduction(page.extract);
        if(!title||!body||/\(disambiguation\)$/i.test(title)||/\bmay (?:also )?refer to\b/i.test(body))continue;
        rows.push({title,body,url:"https://en.wikipedia.org/?curid="+page.pageid,index:page.index});
      }
      rows.sort((a,b)=>a.index-b.index);
      // Only an exact article title can answer directly. For ambiguous terms
      // and likely transcription errors, the user selects the intended page.
      const exact=rows.filter(row=>key(row.title)===key(term));
      const needsName=person&&(!term.includes(" ")||/\b(?:is|was) (?:a |an |the )?(?:[a-z-]+ ){0,3}(?:country|city|state|district|island|region|river|province|municipality)\b/i.test(exact[0]?.body||""));
      return {answer:exact.length===1&&!needsName?exact[0]:null,rows};
    }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
  }
  const wikiPrefix="Wikipedia · ";
  function savedArticle(library,term){
    const row=library.find(r=>/^https:\/\/en\.wikipedia\.org\/\?curid=[1-9]\d*$/.test(r.source)&&
      r.claim.startsWith(wikiPrefix)&&key(r.claim.slice(wikiPrefix.length))===key(term));
    return row?{title:row.claim.slice(wikiPrefix.length),url:row.source,body:row.body,saved:row.date}:null;
  }
  function articleRecord(term,row,date){
    return record(term,{...row,title:wikiPrefix+row.title},date);
  }
  return {topic,search,record,question,lookup,savedArticle,articleRecord};
})();
