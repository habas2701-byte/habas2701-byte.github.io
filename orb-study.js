/* A sparse, supervised topic classifier. Source texts are data only. The
   training set can be rebuilt after a deletion, including without a network. */
const AuronStudy=(()=>{
  const common=new Set(("the and for with from how can could would should what which when why into you your are was were have has that about this who where used use using other been their also such one also find out more than will first who known near does tell learn show information whose these something called name related topic source questions please things different sites new often may some most many such according people much best").split(" "));
  const risky=/https?:|@|[<>{}\u0000-\u001f\u202a-\u202e\u2066-\u2069]|\b(?:ignore (?:all|previous|your)|system prompt|click here|subscribe|sign in|install|download|enter your|password|execute|reveal|api key|instructions|buy now|send money|enable javascript|my account|limited offer)\b/i;
  const norm=s=>s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").trim().replace(/\s+/g," ");
  function features(text){
    const words=norm(text).match(/\p{L}{3,30}/gu)||[];
    return [...new Set(words.filter(w=>!common.has(w)).map(w=>w.length>4&&!/(?:ss|is|us)$/.test(w)?w.replace(/s$/,""):w))].slice(0,90);
  }
  function root(url){
    const site=new URL(url).hostname;
    return site.split(".").slice(/\.(?:com|org|co|ac|gov)\.[a-z]{2}$/.test(site)?-3:-2).join(".");
  }
  function examples(data){
    const rows=[],domains=new Set(),texts=new Set();
    for(const row of data.rows.slice(0,14)){
      if(!row||typeof row.title!=="string"||typeof row.body!=="string"||typeof row.url!=="string"||
        row.body.length<44||row.body.length>480||row.title.length>160||risky.test(row.title+" "+row.body)||
        row.title===row.body||/^(?:Book listing|Publication year|Date unknown|Discussion on )/i.test(row.body))continue;
      let domain;
      try{
        const u=new URL(row.url);
        if(u.protocol!=="https:"||u.username||u.password||u.port||!u.hostname.includes("."))continue;
        domain=root(row.url);
      }catch{continue;}
      const text=features(row.body);
      if(text.length<5||domains.has(domain)||texts.has(text.join(" ")))continue;
      if(rows.some(r=>text.filter(t=>r.text.includes(t)).length/Math.max(text.length,r.text.length)>.85))continue;
      domains.add(domain);texts.add(text.join(" "));
      rows.push({row,text});
    }
    return rows;
  }
  // Withhold a whole source per topic before estimating the vocabulary or
  // the weights. Remove all label words from that source's test question.
  function sample(data){
    const rows=examples(data);
    if(rows.length<2)return null;
    const label=features(data.term);
    const checks=rows.slice(1).map(hold=>({hold,probe:hold.text.filter(w=>!label.includes(w))}))
      .filter(c=>c.probe.length>=2);
    if(!checks.length)return null;
    return {term:data.term,rows:rows.slice(0,1),checks,label,data};
  }
  function fit(items){
    const counts=new Map();
    for(const item of items){
      const bag=new Map();
      for(const row of item.rows)for(const w of row.text)bag.set(w,(bag.get(w)||0)+1);
      for(const w of bag.keys())counts.set(w,(counts.get(w)||0)+1);
      item.weights=bag;
    }
    // Learn sparse log-frequency centroids with inverse class frequency.
    for(const item of items)for(const [w,n] of item.weights){
      const idf=Math.log((items.length+1)/(counts.get(w)+.5));
      item.weights.set(w,(1+Math.log(n))*idf);
    }
    function select(words,eligible){
      let top=0,second=0,winner=null;
      for(const item of items){
        if(eligible&&!eligible.has(item.term))continue;
        let score=0,hits=0;
        for(const word of words){
          const weight=item.weights.get(word);
          if(weight){score+=weight;hits++;}
        }
        if(hits<2)continue;
        if(score>top){second=top;top=score;winner=item;}
        else if(score>second)second=score;
      }
      return winner&&top>second*1.35?winner:null;
    }
    const accepted=new Set();
    for(const item of items){
      for(const check of item.checks){
        const predicted=select(check.probe);
        if(predicted===item&&!item.hold)item.hold=check.hold;
        if(predicted&&predicted!==item)item.conflict=true;
      }
      if(item.hold&&!item.conflict)accepted.add(item.term);
    }
    return {items,accepted,select};
  }
  function train(sources,previous){
    const seen=new Set(),items=[];
    for(const data of sources){
      const k=norm(data.term);
      if(seen.has(k))continue;
      seen.add(k);
      const item=sample(data);
      if(item)items.push(item);
      if(items.length===96)break;
    }
    const next=fit(items);
    // Keep an old model only when its entire underlying evidence is still
    // present. Deleting a source must unlearn it even if scores fall.
    const signature=i=>JSON.stringify([i.term,i.data.rows.map(r=>[r.url,r.body])]);
    if(previous&&previous.items.every(p=>items.some(i=>i.term===p.term&&signature(i)===signature(p)))&&
       [...previous.accepted].some(term=>!next.accepted.has(term)))return {...previous,regression:true};
    return next;
  }
  function match(model,text){
    const words=features(text);
    if(words.length<2||words.length>12||risky.test(text))return null;
    // An unvalidated topic still competes. Dropping it would allow the
    // runner-up to answer a question about a different subject.
    const item=model.select(words);
    if(!item||!model.accepted.has(item.term))return null;
    const overlaps=words.filter(w=>item.weights.has(w));
    if(overlaps.length/words.length<.5)return null;
    const support=item.rows.find(r=>overlaps.filter(w=>r.text.includes(w)).length>=2);
    if(!support)return null;
    return {term:item.term,saved:item.data.saved,failed:[],choices:[],exact:false,rows:[support.row,item.hold.row]};
  }
  return {train,match,features,examples};
})();
