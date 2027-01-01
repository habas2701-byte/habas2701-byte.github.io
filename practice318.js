/* Native formatting is the teacher and verifier only. Inference uses the
   learned steps. All practice inputs are generated, never personal records. */
const Practice318=(()=>{
  "use strict";
  const locales=["en-GB","nl-NL","es-ES","en-US","de-DE","fr-FR","sv-SE","ja-JP","ko-KR","it-IT","fi-FI","da-DK","pt-BR"];
  const lessons=locales.flatMap(lang=>["date","list"].map(kind=>kind+" "+lang));
  function dateParts(x){
    if(!/^[1-9]\d{3}-\d\d-\d\d$/.test(x))return null;
    const d=new Date(x+"T00:00:00Z");
    return Number.isFinite(+d)&&d.toISOString().slice(0,10)===x?d:null;
  }
  function allowed(name,x){
    return name.startsWith("date ")?!!dateParts(x):/^\p{L}+\|\p{L}+\|\p{L}+$/u.test(x);
  }
  function source(name){
    if(!lessons.includes(name))throw Error("Unknown practice goal.");
    const [kind,lang]=name.split(" ");
    if(kind==="date"){
      const f=new Intl.DateTimeFormat(lang,{timeZone:"UTC",calendar:"gregory",numberingSystem:"latn",year:"numeric",month:"numeric",day:"numeric"});
      return x=>f.format(dateParts(x));
    }
    const f=new Intl.ListFormat(lang,{style:"long",type:"conjunction"});
    return x=>f.format(x.split("|"));
  }
  function samples(name,seed){
    let s=seed>>>0;
    const pick=n=>Math.floor((((s=(Math.imul(s,1664525)+1013904223)>>>0)+.5)/4294967296)*n);
    if(name.startsWith("date ")){
      const start=["1981-12-24","2054-11-18","2017-10-29","1993-11-20"];
      const queries=["2021-01-03","2019-04-17","1980-12-06","2009-07-08","2120-09-11","2031-02-28"];
      const checks=new Set(["2000-02-29","2024-12-31","2100-03-01","1998-01-01"]);
      while(checks.size<32){
        const x=new Date(Date.UTC(1850+pick(500),pick(12),1+pick(28))).toISOString().slice(0,10);
        if(!start.includes(x)&&!queries.includes(x))checks.add(x);
      }
      return {start,queries,checks:[...checks],sample:"2028-03-14"};
    }
    const start=["Ash|Bay|Cod","Dog|Elm|Fig","Gem|Hay|Oak","Jet|Kin|Lyn"];
    const queries=["spring|sumMer|WINTER","jUne|JULY|august","bee|cat|owl","X|Y|Z"];
    const words=["oak","Reed","Book","RIVER","mountain","Pear","Tea","sea","piano","tea","Sun","New","Box","kite","Road"];
    const checks=new Set(["Bird|ocean|Sky","Été|winter|Autumn","Blue|Gold|Red","bee|owl|cat",
      "Red|Green|Ivory","Lemon|Tea|Hielo","Chalk|Pebble|Hilo","Earth|Sea|hiato","Black|White|isla"]);
    while(checks.size<32)checks.add([0,1,2].map(()=>words[pick(words.length)]).join("|"));
    return {start,queries,checks:[...checks],sample:"Blue|Green|Gold"};
  }
  function run(name,seed){
    const {start,queries,checks,sample}=samples(name,seed);
    const observe=source(name),I=Induction318;
    const {m,rows,log}=I.explore(start.map(x=>[x,observe(x)]),queries,observe);
    if(!m.ok)return {name,ok:false,reason:m.reason};
    const {m:final,branches,probes,initialErrors}=name.startsWith("list ")?Exceptions318.repair(m,observe):
      {m,branches:[],probes:[],initialErrors:0};
    const inputs=new Set(rows.concat(probes).map(r=>r[0]));
    if(checks.some(x=>inputs.has(x)))throw Error("Checks overlap practice.");
    const held=checks.map(x=>[x,observe(x)]),stats=I.verify(final,held);
    const common={name,ok:!stats.first,log,stats,rule:final.rule,used:inputs.size,sample,initialErrors};
    if(stats.first)return {...common,reason:"Unseen case "+stats.first.index+" failed. Prior version retained."};
    return {...common,rows,held,branches,probes};
  }
  function replay(entry){
    const {name,rows,held}=entry;
    if(!lessons.includes(name)||!Array.isArray(rows)||rows.length>10||held?.length!==32)throw Error("Missing practice evidence.");
    const base=Induction318.fit(rows),probes=entry.probes||[];
    if(!base.ok||!Array.isArray(probes)||probes.length>480)throw Error("Invalid training history.");
    const m=Exceptions318.build(base,entry.branches||[]);
    if(new Set(rows.concat(held,probes).map(r=>r[0])).size!==rows.length+held.length+probes.length||
      Induction318.verify(m,probes).first||
      !held.every(r=>Array.isArray(r)&&r.length===2&&typeof r[0]==="string"&&allowed(name,r[0]))||
      Induction318.verify(m,held).first)throw Error("Saved skill failed replay.");
    return {name,rule:m.rule,explain:m.explain,predict:x=>allowed(name,x)?m.predict(x):null};
  }
  return {lessons,run,replay,samples,allowed};
})();
