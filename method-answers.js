/* Apply accepted programs locally. Whole-request parsing only. No handed-off
   commands, network lookups, imports or writes are available to programs. */
const MethodAnswers=(()=>{
  const num=n=>String(Math.round(n*100)/100);
  const name=s=>s.trim().replace(/\s+/g," ").toLowerCase();
  const names=["Cheapest route from A to C. A to C costs 12, A to B costs 3, B to C costs 4",
    "Best projects with a budget of 100. Ads cost 60 return 90, Photos cost 40 return 75, Video costs 100 returns 145",
    "If it rains then the road is wet. If the road is wet then traffic slows. Given it rains, can we conclude that traffic slows?",
    "Lowest expected loss route from A to C. A to C 100 at 10%, A to B 20 at 20%, B to C 40 at 5%"];
  const inactive=()=>({answer:"I don’t have a verified method for this yet. Try another round in Reasoning lab."});
  function reply(kind,program,text){
    return {answer:text,subject:"Reasoning",method:MethodLab.describe(program),kind};
  }
  function parts(body){
    return body.split(/\s*(?:[,;]|\.\s+|\n+|\s+and then\s+)\s*/i).map(s=>s.trim()).filter(Boolean);
  }
  function graph(pairs,from,to){
    const labels=new Map([[name(from),from]]);
    for(const [a,b] of pairs)for(const t of [a,b])if(name(t)!==name(to)&&!labels.has(name(t)))labels.set(name(t),t);
    labels.set(name(to),to);
    const keys=[...labels.keys()];
    if(keys.length<2||name(from)===name(to))return null;
    return {n:keys.length,labels:[...labels.values()],edges:pairs.map(([a,b,x,f])=>[keys.indexOf(name(a)),keys.indexOf(name(b)),x,f||0])};
  }
  function trace(p,g){
    const result=MethodLab.execute(p,g,true);
    if(!result||result.value===null||!result.path.length)return null;
    let at=0;
    for(const j of result.path){
      const edge=g.edges[j];
      if(!edge||edge[0]!==at)return null;
      at=edge[1];
    }
    return at===g.n-1?{...result,route:[g.labels[0],...result.path.map(j=>g.labels[g.edges[j][1]])]}:null;
  }
  function route(m,get){
    const kind=({"cheapest":"cost","shortest":"cost","fastest":"cost","highest capacity":"capacity","widest":"capacity",
      "most reliable":"reliability","lowest risk":"risk","fewest stops":"links","lowest expected loss":"loss"})[name(m[1])];
    const fail={answer:"Give each directed leg one nonnegative number, like “A to B costs 4, B to C costs 3”. Use percentages up to 100 for reliability."};
    const pairs=[];
    for(const leg of parts(m[4])){
      if(kind==="loss"){
        const hit=leg.match(/^([a-z][a-z0-9 -]{0,20}?) (?:to|→|->) ([a-z][a-z0-9 -]{0,20}?) (\d{1,5}) at (\d{1,3})%$/i);
        if(!hit||+hit[4]>100)return {answer:"Give the loss amount and its chance on each leg, like “A to B 100 at 10%”."};
        pairs.push([hit[1],hit[2],+hit[3],+hit[4]]);continue;
      }
      const hit=leg.match(/^([a-z][a-z0-9 -]{0,20}?)\s*(?:\bto\b|→|->)\s*([a-z][a-z0-9 -]{0,20}?)\s*(?:(?: costs?| takes?| is| has capacity| carries| risk| reliability|:)?\s+)(\d{1,6}(?:\.\d{1,2})?)(%)?$/i);
      if(!hit||+hit[3]>100000||kind==="reliability"&&+hit[3]>100||hit[4]&&kind!=="reliability")return fail;
      pairs.push([hit[1],hit[2],+hit[3]]);
    }
    const g=graph(pairs,m[2],m[3]);
    if(!g||g.n>10||!pairs.length||pairs.length>16)return fail;
    const p=get(kind);
    if(!p)return inactive();
    const out=trace(p,g);
    let expected;
    try{expected=MethodLab.oracle(kind,g);}catch{return fail;}
    if(expected===null)return {answer:"No directed route connects those endpoints in the legs you gave me."};
    if(!out||Math.abs(out.value-expected)>1e-7||
      Math.abs(MethodLab.score(kind,out.path.map(j=>g.edges[j]))-expected)>1e-7)return inactive();
    const label={cost:"Total",capacity:"Bottleneck capacity",risk:"Peak risk",loss:"Expected loss assuming every leg runs",reliability:"Reliability assuming independent legs",links:"Legs"}[kind];
    return reply(kind,p,out.route.join(" → ")+". "+label+" is "+num(expected)+(kind==="reliability"?"%":"")+".");
  }
  function budget(m,get){
    const limit=+m[1],items=[],fail={answer:"Use a whole budget from 1 to 500 and up to 12 separate projects. For example, “Best projects with a budget of 100. Ads cost 60 return 90, Photos cost 40 return 75”."};
    for(const part of parts(m[2])){
      const item=part.match(/^([a-z][a-z0-9 -]{0,25}?) costs? (\d{1,5})(?: and)? (?:returns?|brings? in|earns?) (\d{1,6})$/i);
      if(!item||items.some(x=>name(x.name)===name(item[1])))return fail;
      items.push({name:item[1],cost:+item[2],value:+item[3],fee:+item[2]});
    }
    const p=get("net");
    if(!p)return inactive();
    const result=MethodLab.allocate(p,limit,items);
    if(!result)return fail;
    const selected=result.selected.map(i=>items[i]);
    if(result.spent>limit||result.value!==MethodLab.subsetOracle(limit,items)||
        selected.reduce((a,x)=>a+x.value-x.cost,0)!==result.value)return inactive();
    if(result.value<=0)return reply("net",p,"No combination gives a positive net return on those figures. Keep the budget unspent.");
    return reply("net",p,"Choose "+selected.map(x=>x.name).join(" and ")+". Estimated net return is "+result.value+
      " after spending "+result.spent+" of "+limit+". That assumes the projects are independent and each return is gross.");
  }
  function logic(text,get){
    const m=text.replace(/[.,;]?\s+(?:and )?if (?=[^.;]+? then )/gi,". if ")
      .replace(/([^.;])\s+given /i,"$1. given ")
      .replace(/,? can we conclude that (.+)$/i,", does $1 follow")
      .match(/^(.+?)[.;]\s*given (.+?)[,;.]?\s+does (.+?) follow$/i);
    if(!m)return null;
    const rules=parts(m[1]).map(s=>s.match(/^if (.+?) then (.+)$/i));
    const safe=s=>/^[a-z][a-z0-9 -]{0,50}$/i.test(s)&&!/\b(and|or|unless|not|never|might|maybe|except|could|sometimes|usually|probably|if|then)\b/i.test(s);
    if(!safe(m[2])||!safe(m[3])||!rules.length||rules.length>14||rules.some(r=>!r||!safe(r[1])||!safe(r[2])))
      return {answer:"I can check simple, unconditional “if … then …” rules with one condition per step."};
    const p=get("links");
    if(!p)return inactive();
    if(name(m[2])===name(m[3]))return reply("links",p,"Yes. It is the premise you gave me.");
    const g=graph(rules.map(r=>[r[1],r[2],1]),m[2],m[3]);
    const out=trace(p,g);
    return reply("links",p,out?"Yes, from your rules. "+out.route.join(" → ")+".":"That conclusion doesn’t follow from the rules given. It might still be true.");
  }
  const scheduleExample="Plan ads with at most 2 days in a row. Daily profits 80, 90, 100, 40, 50, 80, 90";
  function schedule(raw,get,operation){
    if(!/\b(?:plan (?:my )?(?:ads|ad campaign|workdays|shifts)|check schedule)\b/i.test(raw))return null;
    const text=SpokenRequest.clean(raw.replace(/([.:])(?=\s|$)/g," ").replace(/,/g," ")).replace(/\bminus (\d+)/g,"-$1");
    const m=text.match(/^plan (?:my )?(ads|ad campaign|workdays|shifts) (?:with )?(.+?) (?:daily )?(profits?|returns?|values?|scores?) (?:are |of )?(.+)$/);
    const check=text.match(/^check schedule ([01]{1,28}) (?:with )?(.+)$/);
    if(!m&&!check)return null;
    if(/\d,\d{3}\b/.test(raw))return {answer:"I can’t tell where one value ends. Use a space between days and no thousands separators."};
    const hint={answer:"Try “"+scheduleExample+"”. Use whole numbers for up to 28 days and windows of up to 8 days."};
    const terms=(m?m[2]:check[2]).split(/ and /).map(s=>{
      const seq=s.match(/^avoid ([01]{2,8})$/);
      if(seq)return "!"+seq[1];
      const cap=s.match(/^(?:at most|no more than|max) ([1-7])(?: active)?(?: days?)? in (?:any )?(a row|[2-8])(?: days?)?$/);
      return cap?cap[1]+"/"+(cap[2]==="a row"?Number(cap[1])+1:cap[2]):"";
    });
    const code=terms.join("&");
    if(!OperationLab.spec(code))return hint;
    const series=m?m[4].split(" "):[];
    if(series.length>28||series.some(v=>!/^[-]?\d{1,6}$/.test(v)))return hint;
    const op=operation?.(code);
    if(!op)return {answer:"I couldn’t verify a memory rule for that combination. Try a shorter window."};
    const method=OperationLab.describe(code)+" · "+op.table.length+" learned states. Each 1 means an active day and 0 means a break.";
    if(check){
      const ok=OperationLab.apply(op.table,check[1]);
      return {subject:"Schedule check",answer:ok?"That schedule meets the limits.":"That schedule breaks at least one limit.",method};
    }
    const out=OperationLab.solve(op,series.map(Number),get("net"),MethodLab.execute);
    if(!out)return {answer:"I couldn’t verify a plan with those limits."};
    const label=/^(profit|return)/.test(m[3])?"Estimated net return":"Total score";
    const days=out.days.length?"Choose "+(out.days.length===1?"day ":"days ")+out.days.join(", ")+".":"Leave every day open.";
    return {subject:"Schedule",answer:days+" "+label+" is "+out.value+" over "+series.length+" days. Day 1 is the first value you gave me.",
      method:method+" Checked against a separate schedule solver. Plan "+out.word+"."};
  }
  function answer(raw,get,operation){
    const text=raw.trim().replace(/[.!?]+$/,"").replace(/^(?:hey )?auron[, ]+/i,"");
    if(text.length>800)return null;
    const planDays=schedule(text,get,operation);
    if(planDays)return planDays;
    if(/^if /i.test(text))return logic(text,get);
    const plan=text.match(/^(?:best projects|choose projects)(?: with)? (?:a )?budget(?: of)? (\d{1,6})[.:,;]\s*(.+)$/i);
    if(plan)return budget(plan,get);
    const path=text.match(/^(?:(?:find|what is|what's) (?:the )?)?(cheapest|shortest|fastest|highest capacity|widest|most reliable|lowest risk|fewest stops|lowest expected loss) (?:route|path) from ([a-z][a-z0-9 -]{0,20}?) to ([a-z][a-z0-9 -]{0,20}?)[?:.,;]\s*(.+)$/i);
    if(path)return route(path,get);
    return null;
  }
  return {answer,names,scheduleExample};
})();
