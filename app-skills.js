/* iPhone skills inferred from the current iOS data sources.
   Rebuild the word index per request. Never persist a copy of the lists. */
const AppSkills=(()=>{
  "use strict";
  const clean=s=>String(s||"").normalize("NFKC").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
  const key=s=>clean(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const ignored=new Set("a about add and are at buy call can check de do een en er for from get het i ik in is list lijst make me met mijn my of on op or please put remind send take task tasks that the this to van voor with your".split(" "));
  const words=s=>Array.from(new Set(key(s).split(" ").filter(t=>t.length>=3&&!ignored.has(t)&&!/\d/.test(t)))).slice(0,12);
  function parse(raw){
    if(typeof raw!=="string"||raw.length>320)return null;
    const text=clean(raw).replace(/^(?:(?:hey|hi) )?(?:auron|aaron)[ ,]+/i,"").replace(/^(?:(?:please|can you|could you|kun je|kan je)[ ,]+)+/i,"");
    const q=text.replace(/[?.!]+$/,"");
    if(/^(?:discover apps|scan my apps|connected sources|my connected apps|ontdek apps|mijn bronnen)$/i.test(q))return {type:"discover"};
    if(/^(?:smart briefing|app briefing|slimme briefing)$/i.test(q))return {type:"digest"};
    if(/^(?:share (?:a )?photo|deel (?:een )?foto)$/i.test(q))return {type:"photo"};
    const handle=text.match(/^(?:handle this|organize this|verwerk dit)[:, ]+(.{1,240})$/i);
    if(handle)return {type:"organize",body:handle[1]};
    const target=text.match(/^(?:share (?:with|to)|save to|deel met|bewaar in) ([\p{L}0-9 .&-]{2,36})[:,] +(.{1,220})$/iu);
    if(target)return {type:"share",app:target[1],body:target[2]};
    let m=q.match(/^(?:show |read |check |toon |lees )?(?:(?:my|the|mijn|de) )?(calendar|agenda|list|lijst|tasks in|reminders in|taken in) (.{1,55})$/i);
    if(m){
      const calendar=/^(calendar|agenda)$/i.test(m[1]);
      let name=m[2],day="";
      if(calendar)name=name.replace(/ (today|tomorrow|vandaag|morgen)$/i,(_,d)=>{day=d.toLowerCase();return "";});
      if(!key(name)||/^(?:today|tomorrow|vandaag|morgen|sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/i.test(name))return null;
      return {type:calendar?"events":"items",name,day};
    }
    m=text.match(/^(?:add |put |zet )(.{1,110}?) (?:to (?:my |the )?|on (?:my |the )?|op (?:mijn |de )?)(?:list |lijst )?(.{1,44}?) (?:list|lijst)[.!?]?$/i)
      ||text.match(/^(?:add |put |zet )(.{1,110}?) (?:to |on |op )(?:my |the |mijn |de )?(?:list|lijst) (.{1,44}?)[.!?]?$/i);
    if(m)return {type:"file",body:m[1],name:m[2]};
    m=text.match(/^(?:sort (?:this )?task|file (?:a )?task|smart task|sorteer taak|slimme taak)[:, ]+(.{1,110})$/i);
    if(m)return {type:"file",body:m[1]};
    m=text.match(/^(draft (?:a |an )?(?:email|message)|share text|save (?:a )?text file|deel tekst|bewaar tekstbestand|maak een bericht|maak een e-mail)[:, ]+(.{1,240})$/i);
    if(m){
      const type=/mail/i.test(m[1])?"mail":/message|bericht/i.test(m[1])?"message":/file|bestand/i.test(m[1])?"export":"share";
      return {type,body:m[2]};
    }
    if(/^(?:draft (?:an? )?(email|message)|share text|save (?:a )?text file|sort (?:this )?task|file (?:a )?task|smart task|slimme taak|sorteer taak|deel tekst|bewaar tekstbestand)\b/i.test(q))return {type:"help"};
    return null;
  }
  // Score words by the fraction of lists using them. Common terms carry no
  // information. Strong disagreement or a small lead forces a manual choice.
  function suggest(body,lists,tasks,trained){
    const tokens=words(body);
    const index=lists.map(list=>{
      const freq=new Map();
      for(const row of tasks.get(list.identifier)||[]){
        for(const t of words(row.title))freq.set(t,1+(freq.get(t)||0));
      }
      return {list,freq,name:words(list.title)};
    });
    let total=0;
    for(const entry of index){
      entry.score=0;entry.evidence=[];
      for(const t of tokens){
        const hits=index.filter(x=>x.freq.has(t)||x.name.includes(t)).length;
        const prior=trained.find(x=>x.word===t);
        const learned=prior&&prior.id===entry.list.identifier&&prior.label===key(entry.list.title);
        const support=learned?5:entry.name.includes(t)?4:Math.min(3,entry.freq.get(t)||0);
        const points=learned?support:support/Math.max(1,hits);
        if(points){entry.score+=points;entry.evidence.push(t);total+=points;}
      }
    }
    index.sort((a,b)=>b.score-a.score);
    const best=index[0];
    return best&&best.score>=2&&best.score>(index[1]?.score||0)+1&&best.score>=total*0.68?best:null;
  }
  function learn(history,body,list){
    const tokens=words(body);
    return [...tokens.map(word=>({word,id:list.identifier,label:key(list.title)})),...history.filter(x=>!tokens.includes(x.word))].slice(0,48);
  }
  function match(name,rows){
    const needle=key(name);
    if(!needle)return null;
    const exact=rows.filter(x=>key(x.title)===needle);
    if(exact.length===1)return exact[0];
    const subset=rows.filter(x=>needle.split(" ").every(w=>key(x.title).split(" ").includes(w)));
    return !exact.length&&needle.length>=3&&subset.length===1?subset[0]:null;
  }
  function format(body){
    if(/^(?:https?:\/\/|www\.)/i.test(body))return "link";
    if(/^\s*(?:[-*•] |\d+[.)] )/m.test(body))return "list";
    if(/^(?:hi|dear|hello|hey|beste|hallo|hoi)\b/i.test(body))return "greeting";
    return body.length<=80?"short text":"long text";
  }
  function fingerprint(s){
    let n=0;for(const c of s)n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;
    return n.toString(36);
  }
  return {parse,suggest,learn,match,key,clean,format,fingerprint};
})();
