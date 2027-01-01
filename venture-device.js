function ventureDevice(store,today){
  const key="auron.venture.317";
  const raw=()=>store()?.getItem(key)||"";
  function load(){
    const token=raw();
    if(!token)return {token};
    if(token.length>100000)throw Error("Saved review is too large.");
    const {data,start,done,last,log}=JSON.parse(token),report=Venture317.review(data);
    const tasks=Venture317.queue(report,start);
    if(!Array.isArray(done)||!done.every(x=>Number.isInteger(x)&&x>=0&&x<tasks.length)||
      !Array.isArray(log)||log.length>14||typeof last!=="string")throw Error("Invalid review.");
    return {token,data,start,done,last,log,report,tasks};
  }
  function commit(value,token){
    const s=store();
    if(!s||raw()!==token)throw Error("Storage changed. Reopen Business lab.");
    if(!value)s.removeItem(key);else s.setItem(key,JSON.stringify(value));
  }
  function record(data,start,done,log,token){
    const report=Venture317.review(data),tasks=Venture317.queue(report,start),last=today();
    const due=tasks.filter((r,i)=>!done.includes(i)&&r.due<=last).length;
    commit({data,start,done,log:[...log.filter(r=>r.day!==last),{day:last,due,profit:report.profit}].slice(-14),last},token);
    return due;
  }
  function save(data,token){return record(data,today(),[],[],token);}
  function toggle(i,token){
    const s=load();
    if(!Number.isInteger(i)||!s.tasks?.[i])throw Error("No saved task.");
    return record(s.data,s.start,s.done.includes(i)?s.done.filter(x=>x!==i):[...s.done,i],s.log,token);
  }
  function tick(){
    const s=load();
    if(!s.data||s.last===today())return null;
    return record(s.data,s.start,s.done,s.log,s.token);
  }
  return {load,save,toggle,tick,clear:token=>commit(null,token)};
}
function ventureBranch(body,device,open,search,draft=""){
  const V=Venture317;
  let saved;
  try{saved=device.load();}catch{
    add(body,"p","Saved review could not be verified. No calculations ran.");return;
  }
  const link=(el,label,fn)=>button(el,label,fn,"flow-link");
  const details=(el,title)=>{const d=add(el,"details","","flow-evidence");add(d,"summary",title);return d;};
  const field=(el,label,value,kind="input")=>{
    const f=add(el,kind,"","skill-data");f.placeholder=label;f.setAttribute("aria-label",label);f.value=value;return f;
  };
  const percent=v=>v==null?"unknown":(v*100).toFixed(1)+"%";
  const delta=v=>v==null?"unknown":(v>=0?"+":"")+percent(v);
  const review=add(body,"div");
  function show(data,stored=false,demo=false){
    review.replaceChildren();
    let result;
    try{result=V.review(data);}catch(e){add(review,"p",e.message);return;}
    const money=n=>n===null?"unknown":new Intl.NumberFormat("en",{style:"currency",currency:result.currency}).format(n/100);
    const best=result.rows[0];
    add(review,"small",(demo?"Sample data":stored?"Saved locally":"Preview")+" · week of "+result.week);
    add(review,"h2",money(result.profit)+" operating profit");
    add(review,"p",best.score?best.offer+" ranks first after a stress test. "+best.plan[1]:"No offer qualifies for expansion. Check the flagged risks first.");
    add(review,"small","Net sales "+money(result.net)+" · combined test ceiling "+money(result.cap)+". Nothing spent.");
    if(stored){
      const q=details(review,"Local work queue · "+saved.done.length+"/"+saved.tasks.length+" done");
      for(const [i,t] of saved.tasks.entries()){
        add(q,"p",t.due+" · "+t.name+" · "+t.step);
        link(q,(saved.done.includes(i)?"Reopen ":"Mark done · ")+t.name,()=>{device.toggle(i,saved.token);open(true);});
      }
      add(q,"small","Last local review "+saved.last+". Rechecks this snapshot daily while visible. Import new weeks to update financial results.");
      link(q,"Stop and forget",()=>{if(confirm("Delete this local business table and its queue?")){device.clear(saved.token);open();}});
      q.open=true;
    }
    for(const r of result.rows){
      const d=details(review,r.offer+" · "+money(r.profit)+" · "+(r.flags.length?"Review":"Candidate"));
      add(d,"strong","Profit and demand");
      add(d,"p","Margin "+percent(r.margin)+" · ad cost per order "+money(r.cpa)+" · break-even "+(r.be===null?"unknown":r.be+" orders")+" at current costs. Orders "+delta(r.growth)+" week over week.");
      add(d,"strong","Specialist review");
      add(d,"p","Growth · "+percent(r.conversion)+" conversion. Market · average order value versus your comparable price "+delta(r.gap)+". Check equivalent quantities.");
      add(d,"p","Finance · "+money(r.downside)+" profit if positive contribution falls 20%. Risk · "+(r.flags.join(". ")||"No rule triggered")+". Maximum proposed test "+money(r.cap)+".");
      const f=r.forecast;
      add(d,"strong","Forecast review");
      add(d,"p",f.history.length?"Next week estimate "+money(f.next)+" using "+f.method+". Mean error "+money(f.mae)+" over "+f.history.length+" weekly forecasts.":"Add at least three weeks to compare forecasts.");
      for(const h of f.history.slice(-3))add(d,"small",h.week+" · "+h.method+" · predicted "+money(h.prediction)+" · actual "+money(h.actual));
      add(d,"strong","Validation plan");
      r.plan.forEach((s,i)=>add(d,"p",(i+1)+". "+s));
    }
    const guard=details(review,"How the limits work");
    add(guard,"p","Rank by conservative weekly profit with order growth capped at ±25%. The combined ceiling cannot exceed available cash after reserves, your limit, a quarter of positive profit or stressed portfolio profit. A failed risk check makes an offer ineligible.");
    add(guard,"small","Based only on supplied records. No bank or store access. Estimates exclude any costs left out of the table.");
    if(!stored&&!demo)link(review,"Enable local reviews",()=>{
      if(confirm("Save this weekly table on this device and create a daily review queue? This replaces any previous queue. No external actions.")){
        device.save(data,saved.token);open(true);
      }
    });
  }
  if(saved.data&&!draft)show(saved.data,true);
  else add(review,"p","Rank offers, review profit and prepare a small test. Keep your numbers on this device.");
  const edit=details(body,saved.data?"Update weekly figures":"Weekly figures");edit.open=!saved.data;
  add(edit,"small","Use the same currency, one row per offer each week. Enter gross sales, refunds, variable costs, advertising and allocated fixed costs separately. Enter 0 for an unknown comparable price.");
  const box=field(edit,"Weekly records",saved.data?.text||V.header+"\n","textarea");
  box.rows=5;box.maxLength=80000;box.spellcheck=false;
  if(draft){box.value=draft;edit.open=true;}
  const inputs=details(edit,"Cash limits and currency");
  if(draft)inputs.open=true;
  const unit=field(inputs,"Currency","","select");
  for(const name of ["EUR","USD","GBP"])add(unit,"option",name).value=name;
  unit.value=draft?"EUR":saved.data?.currency||"EUR";
  const numbers={};
  for(const [k,label] of [["available","Available cash"],["reserve","Protected cash"],["limit","Maximum test spend"]]){
    add(inputs,"small",label);numbers[k]=field(inputs,label,draft?"0":saved.data?.[k]||"0");numbers[k].inputMode="decimal";
  }
  const bar=grid(edit,"flow-actions");
  const dirty=()=>{review.replaceChildren();if(saved.data)link(review,"Restore saved review",()=>open());};
  edit.oninput=dirty;edit.onchange=dirty;
  link(bar,"Try sample",()=>{
    box.value=V.example;unit.value="EUR";numbers.available.value="1000";numbers.reserve.value="800";numbers.limit.value="50";run();
  });
  function run(){
    const data={text:box.value.trim(),currency:unit.value,...Object.fromEntries(Object.entries(numbers).map(([k,v])=>[k,v.value.trim()]))};
    show(data,false,data.text===V.example);review.scrollIntoView({block:"nearest"});
  }
  link(bar,"Analyze",run);
  const market=details(body,"Research a public market");
  add(market,"small","Only the public topic below goes to search providers. Do not enter company records or private names.");
  const term=field(market,"Public topic","");term.maxLength=65;
  link(market,"Find market evidence",()=>search(term.value.trim()));
}
