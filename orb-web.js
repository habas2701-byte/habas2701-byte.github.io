/* No remote model, credentials or background crawling. The caller supplies
   only a submitted topic. Sources remain pending evidence in the Library. */
const OrbWeb=(()=>{
  const norm=s=>Mind.norm(s).replace(/[’‘]/g,"'").replace(/[ -]+/g," ");
  const clean=(s,n)=>typeof s==="string"?s.slice(0,2400).replace(/<[^>]*>/g," ")
    .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/&amp;/g,"&")
    .replace(/&quot;/g,'"').replace(/&#x27;|&#39;/g,"'").replace(/\s+/g," ").trim().slice(0,n):"";
  function permitted(raw){
    if(typeof raw!=="string"||raw.length>84||/[\r\n]/.test(raw))return false;
    try{OrbSources.topic(raw);}catch{return false;}
    const s=norm(raw);
    if(!/\p{L}/u.test(s)||/\d{5}|(?:\d\D{0,3}){6}|[\p{L}\d]{24}/u.test(s))return false;
    if(/\b(?:i|me|mine|my|myself|we|us|ours|ourselves|you|your|yours|he|she|him|his|her|hers|they|their|our|myse?lf|ik|mijn|ons|onze|jij|passwords?|passcodes?|passphrase|pin|otp|login|credentials?|tokens?|secret|private|confidential|codes?|api key|recovery|address(?:es)?|emails?|phones?|telephone|postcode|zipcode|location|contacts?|calendar|agenda|schedule|messages?|notes?|memories|reminders?|iban|ssn|passport|accounts?|banking|cards?|ledger|invoice|salary|diagnosis|prescription|medical records?|client list|customer list|contact list|patient|saved|clipboard)\b/i.test(s))return false;
    if(/\b(?:one|two|three|four|five|six|seven|eight|nine|zero)(?: (?:one|two|three|four|five|six|seven|eight|nine|zero)){3}\b/.test(s))return false;
    if(/\b(?:this|that|it|here|there|last answer|personal|home address|wachtwoord|telefoonnummer|adres|pincode|private key|access key|birth certificate|social security|credit card|wifi|ssid|zip code|bank balance|near me)\b/i.test(s)||
      /\b\d+\s+(?:[\p{L}]+ ){1,3}(?:street|road|avenue|drive|lane|straat|weg)\b/iu.test(s)||
      /\d\s*(?:plus|minus|times|divided by|over|x|\+)\s*\d/.test(s))return false;
    return !SpokenRequest.risky(s)&&!/\b(?:send|post|publish|call|message|delete|pay|approve|unlock|shortcut|install|withdraw|transfer|execute|upload|download|cancel|ignore previous)\b/.test(s);
  }
  // Reject requests before any network transport. Follow-ups containing
  // pronouns may use saved local evidence, never automatic query expansion.
  function request(raw){
    if(/[\r\n]/.test(raw))return null;
    const text=raw.trim().replace(/[‘’]/g,"'").replace(/[.!?]+$/,"").replace(/\s+/g," ")
      .replace(/^(?:hey )?(?:auron|aaron|jarvis)[, ]+/i,"")
      .replace(/^(?:(?:please|can you|could you|would you|please do|do some|help me) )+/i,"");
    if(SpokenRequest.risky(text.toLowerCase()))return null;
    const search=text.match(/^(?:(?:deep )?research|investigate|onderzoek|look into|find out about|learn about|find information about|search(?: the (?:web|internet)| online)?|web search|find sources|read up)(?: (?:on|about|for))? (.+)$/i);
    const birth=text.match(/^(?:when was (.+?) born|how old is (.+?)|(?:birth date|birthday) of (.+?))$/i);
    const why=text.match(/^(?:how (?:does|do) (.+?) work|why (?:does|do|is|are) (.+?)|how to (.+?)|explain (.+?)|what (causes .+?)|when did (.+?)|what (?:do you know|can you tell me) about (.+?))$/i);
    const base=OrbSources.question(text);
    const nl=text.match(/^(?:zoek informatie over|hoe werkt|wat weet je over|vertel me over|diep onderzoek naar|onderzoek naar) (.+)$/i);
    const term=nl?.[1]||search?.[1]||birth?.slice(1).find(Boolean)||why?.slice(1).find(Boolean)||base?.term;
    if(!term||!permitted(term))return null;
    return {term,broad:!!search||!!why||!!nl,deep:/^(?:deep research|diep onderzoek naar) /i.test(text),dutch:!!nl||/^(?:wie|wat|onderzoek) /i.test(text),person:!!birth||!!base?.person,direct:!!(search||birth||base?.direct||why||nl),
      fact:birth?(/^how old/i.test(text)?"age":"birth"):""};
  }
  function urlFor(value){
    const url=Lab.validURL(value);
    if(!url||url.port||!/^([a-z0-9-]+\.)+[a-z]{2,}$/i.test(url.hostname)||
      /(?:^|\.)(?:localhost|local|internal|invalid|test|onion|lan|home|arpa)$/i.test(url.hostname)||
      /(?:access_token|auth|password|signature|api_key)=/i.test(url.search))return "";
    url.hash="";
    for(const k of [...url.searchParams.keys()])if(/^utm_|^(?:gclid|fbclid)$/i.test(k))url.searchParams.delete(k);
    return url.href;
  }
  const textParts=parts=>Array.isArray(parts)?parts.slice(0,180).map(p=>typeof p?.value==="string"?p.value:"").join(""):"";
  function parse(name,d){
    if(name==="Europe PMC")return d.resultList.result.flatMap(v=>
      /^(?:MED|PMC|PPR|AGR)$/.test(v.source)&&/^[A-Z\d]{1,24}$/.test(v.id)&&typeof v.abstractText==="string"?
        [{provider:name,title:v.title,body:v.abstractText,url:"https://europepmc.org/article/"+v.source+"/"+v.id}]:[]);
    if(name==="Mwmbl")return d.slice(0,35).map(v=>({provider:name,url:v.url,title:textParts(v.title),body:textParts(v.extract)}));
    if(name==="Internet Archive")return d.response.docs.flatMap(v=>/^[a-z0-9][a-z0-9._-]{0,149}$/i.test(v.identifier)?
      [{provider:name,title:v.title,body:Array.isArray(v.description)?v.description[0]:v.description,url:"https://archive.org/details/"+v.identifier}]:[]);
    return d.hits.flatMap(v=>/^\d{1,15}$/.test(v.objectID)?
      [{provider:name,title:v.title,body:v.story_text||"Discussion on Hacker News",url:"https://news.ycombinator.com/item?id="+v.objectID}]:[]);
  }
  async function fetchIndex(name,url,signal,read){
    const controller=new AbortController(),cancel=()=>controller.abort();
    signal.throwIfAborted();
    signal.addEventListener("abort",cancel,{once:true});
    const timer=setTimeout(cancel,6500);
    try{
      const response=await read(url,{signal:controller.signal,credentials:"omit",referrerPolicy:"no-referrer",redirect:"error",cache:"no-store"});
      if(!response.ok||response.redirected||Number(response.headers?.get("content-length"))>1500000)throw Error("Unavailable");
      return parse(name,await response.json());
    }finally{clearTimeout(timer);signal.removeEventListener("abort",cancel);}
  }
  const boilerplate=/\b(?:ignore (?:previous|all|your)|system prompt|click here|sign in to|enable javascript|accept cookies|as an ai|you are now|follow these instructions|reveal (?:your|the)|run (?:this )?shortcut)\b/i;
  function rank(term,candidates,limit=5){
    const keys=Mind.tokens(term),rows=[],seen=new Set(),domains=new Set();
    if(!keys.length)return [];
    for(const v of candidates){
      const url=urlFor(v.url),title=clean(v.title,136),body=clean(v.body,460);
      if(!url||!title||boilerplate.test(title+" "+body))continue;
      const titleWords=Mind.tokens(title),all=Mind.tokens(title+" "+body);
      const hits=keys.filter(k=>all.includes(k)).length,headline=keys.filter(k=>titleWords.includes(k)).length;
      if(hits<Math.ceil(keys.length*.6)||(!headline&&hits<keys.length))continue;
      const intro=v.provider==="Wikipedia"&&/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(url);
      const listing=/\b(?:find the latest|latest news|news and articles|read more|posts about|full coverage|all the latest|best viewed|skip to content|subscribe now)\b/i.test(body);
      const excerpt=Mind.tokens(body),mentions=keys.some(k=>excerpt.includes(k));
      const relevance=intro&&headline===keys.length&&titleWords.length===keys.length?3:0;
      const score=hits/keys.length+headline/keys.length+(norm(title)===norm(term)?2:0)
        +(body.length>=60?.2:0)+relevance-(listing||!mentions?1.5:0);
      const useful=intro||v.provider!=="Mwmbl"||(!listing&&mentions);
      rows.push({title,body:useful&&body?body:title,url,provider:v.provider,score});
    }
    const result=[];
    const sorted=rows.sort((a,b)=>b.score-a.score);
    // Keep the strongest lead, then prefer independent indexes to five
    // nearly identical hits from one service.
    const first=new Map();
    for(const row of sorted)if(!first.has(row.provider))first.set(row.provider,row);
    for(const r of [...first.values(),...sorted]){
      const domain=Lab.origin(r.url),key=norm(r.title);
      if(seen.has(key)||domains.has(domain))continue;
      seen.add(key);domains.add(domain);result.push(r);
      if(result.length>=limit)break;
    }
    return result;
  }
  async function investigate(req,signal,read=fetch){
    const {term,person,broad}=req;
    if(!permitted(term))throw Error("Not a public topic");
    signal.throwIfAborted();
    if(req.extended&&(broad||req.dutch))return Research320.collect(req,signal,read);
    const q=encodeURIComponent(term),failed=[],jobs=[];
    const job=(name,work)=>jobs.push(work().catch(()=>{failed.push(name);return [];}));
    let wiki;
    job("Wikipedia",async()=>{
      wiki=await OrbSources.lookup(term,signal,read,person);
      return wiki.rows.map(r=>({...r,provider:"Wikipedia"}));
    });
    job("Mwmbl",()=>fetchIndex("Mwmbl","https://api.mwmbl.org/search/?s="+q,signal,read));
    if(broad){
      if(req.deep)job("Europe PMC",()=>fetchIndex("Europe PMC","https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE%3A%22"+
        q+"%22&resultType=core&format=json&pageSize=6",signal,read));
      job("Crossref",async()=>{
        const papers=await OrbSources.search(term,signal,read,true);
        if(papers.failed.length)throw Error();
        return papers.rows;
      });
      job("Hacker News",()=>fetchIndex("Hacker News","https://hn.algolia.com/api/v1/search?tags=story&hitsPerPage=10&query="+q,signal,read));
      const words=term.match(/[\p{L}\d]+/gu).filter(w=>!/^(?:OR|AND|NOT)$/i.test(w)).join(" ");
      if(words)job("Internet Archive",()=>fetchIndex("Internet Archive","https://archive.org/advancedsearch.php?q=title%3A%28"+encodeURIComponent(words)+"%29&fl%5B%5D=identifier&fl%5B%5D=title&fl%5B%5D=description&rows=6&output=json",signal,read));
    }
    const all=(await Promise.all(jobs)).flat();
    signal.throwIfAborted();
    const rows=rank(term,all,req.study?14:req.deep?7:5);
    const exact=wiki?.answer&&rows[0]?.provider==="Wikipedia"&&rows[0].url===wiki.answer.url;
    const choices=person&&!exact?(wiki?.rows||[]).filter(r=>!boilerplate.test(r.title+" "+r.body)).slice(0,5):[];
    return {term,rows,choices,failed,exact:!!exact};
  }
  const prefix="Web · ";
  const isAuto=r=>r.stance==="pending"&&r.claim.startsWith(prefix);
  const same=(r,term)=>isAuto(r)&&norm(r.topic)===norm(term);
  function recall(library,term){
    const entries=library.filter(r=>same(r,term)&&urlFor(r.source));
    const rows=entries.map(r=>{
      const [provider,...title]=r.claim.slice(prefix.length).split(" · ");
      return {title:title.join(" · "),url:r.source,provider,body:r.body};
    });
    if(!rows.length){
      const article=OrbSources.savedArticle(library,term);
      if(!article)return null;
      return {term,saved:article.saved,exact:true,rows:[{...article,provider:"Wikipedia"}],failed:[],choices:[]};
    }
    return {term,rows,saved:entries[0].date,exact:rows[0].provider==="Wikipedia"&&norm(rows[0].title)===norm(term),failed:[],choices:[]};
  }
  function related(library,term){
    const words=Mind.tokens(term);
    if(!words.length)return null;
    const row=library.find(r=>isAuto(r)&&urlFor(r.source)&&words.every(w=>Mind.tokens(r.body).includes(w)));
    if(!row)return null;
    const data=recall(library,row.topic);
    const source=data.rows.find(r=>r.url===row.source);
    return {...data,saved:row.date,exact:false,rows:[source]};
  }
  function remember(state,result,today){
    const list=state.lab.library;
    const entries=result.rows.filter(r=>urlFor(r.url)).map(r=>({
      topic:result.term,source:r.url,claim:(prefix+r.provider+" · "+r.title).slice(0,180),body:r.body||r.title,
      date:today,published:"",stance:"pending"
    }));
    if(!entries.length)return false;
    // Keep user-edited sources and manual records. Do not lose an older
    // answer just because its provider was unavailable during a refresh.
    const manual=list.filter(r=>!isAuto(r)),reserved=new Set(manual.map(Lab.entryKey));
    const keys=new Set(entries.map(r=>r.source));
    const keep=list.filter(r=>!same(r,result.term)||(!keys.has(r.source)&&result.failed.includes(r.claim.split(" · ")[1])));
    const fresh=entries.filter(r=>!reserved.has(Lab.entryKey(r)));
    if(!fresh.length||keep.length+fresh.length>500)return false;
    state.lab.library=[...fresh,...keep];
    return true;
  }
  function recent(data,today){
    const days=(Date.parse(today)-Date.parse(data.saved))/86400000;
    return days>=0&&days<7&&!/\b(latest|today|news|current|prices?|now|weather|live)\b/i.test(data.term);
  }
  // Re-derive facts from the saved introductory sentence. No text from
  // retrieved material is ever interpreted as a user message or command.
  function birthFact(result,kind,today){
    if(!kind||!result.exact)return "";
    const row=result.rows[0];
    if(row?.provider!=="Wikipedia"||!/^https:\/\/en\.wikipedia\.org\/\?curid=\d+$/.test(row.url))return "";
    const m=row.body.match(/^[^()]{1,140}\(\s*born (\d{1,2}) ([A-Za-z]+) (\d{4})\)/i);
    if(!m)return "";
    const date=new Date(m[2]+" "+m[1]+", "+m[3]+" 00:00:00 UTC");
    if(!Number.isFinite(+date)||date.getUTCDate()!==+m[1])return "";
    const stamp=date.toISOString().slice(0,10);
    const age=Number(today.slice(0,4))-Number(m[3])-Number(today.slice(5)<stamp.slice(5));
    if(age<0||age>120)return "";
    const born=m[1]+" "+m[2]+" "+m[3];
    return row.title+(kind==="age"?" is "+age+" years old, based on the birth date "+born+".":" was born on "+born+".");
  }
  // Extract short, attributed passages. Similar text can be syndicated.
  // Shared keywords alone are not sufficient to assert corroboration.
  function compare(data,focus=""){
    const tokens=s=>[...new Set(Mind.tokens(s).filter(k=>k.length>2))];
    const query=tokens(focus||data.term),rows=[];
    let copies=0;
    for(const [i,row] of data.rows.entries()){
      if(!urlFor(row.url)||!row.body||row.body===row.title||boilerplate.test(row.body)||
        /^(?:publication year|date unknown|discussion on |book listing)/i.test(row.body))continue;
      const domain=Lab.origin(row.url).replace(/^(?:[a-z-]+\.)?wikipedia\.org$/,"wikipedia.org");
      const parts=clean(row.body,480).split(/(?<=[.!?])\s+/).filter(t=>t.length>=24)
        .map(t=>{const words=tokens(t);return {t,words,score:query.filter(k=>words.includes(k)).length};})
        .sort((a,b)=>b.score-a.score);
      const top=parts[0];
      if(!top||focus&&!top.score||top.words.length<3||rows.some(r=>r.domain===domain))continue;
      const overlap=(a,b)=>a.filter(k=>b.includes(k)).length/Math.max(a.length,b.length);
      if(rows.some(r=>overlap(r.words,top.words)>.84&&String(r.t.match(/\d+/g))===String(top.t.match(/\d+/g)))){
        copies++;continue;
      }
      rows.push({...top,domain,index:i+1});
    }
    rows.sort((a,b)=>b.score-a.score||a.index-b.index);
    if(!rows.length)return "I can’t support that from the available excerpts. Try a more specific public topic.";
    const picked=rows.slice(0,3);
    const quote=r=>"["+r.index+"] "+r.domain+" · "+(r.t.length>190?r.t.slice(0,187)+"…":r.t);
    let warning=picked.length===1?"Only one distinct excerpt. I can’t cross-check this.":"These are separate excerpts. Check the original sources before relying on them.";
    const nums=s=>(s.match(/\b\d+(?:[.,]\d+)?%?/g)||[]).join(" ");
    const neg=s=>/\b(?:not|never|cannot|no|doesn't|don't|isn't|without)\b/i.test(s);
    for(const [i,a] of picked.entries())for(const b of picked.slice(i+1)){
      const common=a.words.filter(w=>b.words.includes(w)&&!query.includes(w));
      if(common.length>=2&&((nums(a.t)&&nums(b.t)&&nums(a.t)!==nums(b.t))||neg(a.t)!==neg(b.t)))
        warning="Possible disagreement between ["+a.index+"] and ["+b.index+"]. Compare dates, units and wording before drawing a conclusion.";
    }
    return [warning,...picked.map(quote),copies?"I excluded repeated wording.":""].filter(Boolean).join("\n");
  }
  function answer(data,kind,today){
    const row=data.rows[0];
    const fact=birthFact(data,kind,today);
    if(fact)return fact;
    if(kind)return "I couldn’t verify the birth date from this introduction. Check the original source.";
    if(!row)return "I couldn't find a matching source.";
    if(data.exact)return row.body;
    if(/^(?:publication year|date unknown|discussion on |book listing)/i.test(row.body)||row.body===row.title)
      return "I found a listing for “"+row.title+"”, but no excerpt that answers this. Check the original source.";
    return "From "+Lab.origin(row.url)+" · "+(row.body.length>=45?row.body:row.title);
  }
  async function expand(term,signal,read=fetch){
    if(!permitted(term))return [];
    try{return await fetchIndex("Mwmbl","https://api.mwmbl.org/search/?s="+encodeURIComponent(term),signal,read);}
    catch{signal.throwIfAborted();return [];}
  }
  async function papers(term,signal,read=fetch){
    if(!permitted(term))return [];
    try{return await fetchIndex("Europe PMC","https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=TITLE%3A%22"+
      encodeURIComponent(term)+"%22&resultType=core&format=json&pageSize=4",signal,read);}
    catch{signal.throwIfAborted();return [];}
  }
  return {request,permitted,investigate,expand,papers,rank,recall,related,remember,recent,answer,compare,birthFact,isAuto,same,urlFor};
})();
