/* Pure, local portfolio review. Currency inputs become integer cents.
   Never send records, create orders or perform a transfer. */
const Venture317=(()=>{
  "use strict";
  const header="week,offer,visits,orders,revenue,refunds,costs,ads,fixed,competitor";
  const example=header+"\n"+[
    "2026-03-02,Trail kit,800,32,1152,36,480,250,100,38",
    "2026-03-09,Trail kit,900,42,1512,72,630,290,100,38",
    "2026-03-16,Trail kit,980,49,1764,36,735,305,100,37",
    "2026-03-23,Trail kit,1050,55,1980,72,825,340,100,37",
    "2026-03-02,Desk mat,340,13,390,30,169,130,80,28",
    "2026-03-09,Desk mat,400,12,360,0,156,160,80,28",
    "2026-03-16,Desk mat,500,11,330,30,143,200,80,27",
    "2026-03-23,Desk mat,540,10,300,30,130,200,80,26"
  ].join("\n");
  function cash(s){
    if(typeof s!=="string"||!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(s))throw Error("Use nonnegative amounts under 100 million, with at most two decimals.");
    const [main,cents=""]=s.split(".");
    return Number(main)*100+Number(cents.padEnd(2,"0"));
  }
  function parse(text){
    if(typeof text!=="string"||text.length>80000)throw Error("Keep the weekly table under 80,000 characters.");
    const [head,...lines]=text.trim().split(/\r?\n/);
    if(head.toLowerCase()!==header||!lines.length||lines.length>520)throw Error("Use the example header and 1 to 520 weekly rows.");
    const map=new Map(),seen=new Set();
    for(const [i,line] of lines.entries()){
      const [week,offer,visits,orders,...data]=line.split(",").map(x=>x.trim());
      const valid=/^\d{4}-\d\d-\d\d$/.test(week)&&Number.isFinite(Date.parse(week))&&new Date(week).toISOString().slice(0,10)===week;
      if(data.length!==6||!valid||!/^[\p{L}\d][\p{L}\d &._-]{0,40}$/u.test(offer)||
        ![visits,orders].every(x=>/^\d{1,8}$/.test(x))||+orders>+visits)
        throw Error("Check week, name and counts at row "+(i+2)+". Use one purchase per converting visit.");
      const key=offer.toLowerCase().replace(/ +/g," "),id=week+" "+key;
      if(seen.has(id))throw Error("Duplicate week for "+offer+".");
      seen.add(id);
      const [gross,refund,cost,ads,fixed,rival]=data.map(cash);
      if(!+orders&&gross>0)throw Error("Revenue without orders at row "+(i+2)+".");
      const net=gross-refund,contribution=net-cost,profit=contribution-ads-fixed;
      const r={week,offer,visits:+visits,orders:+orders,gross,refund,cost,ads,fixed,rival,net,contribution,profit};
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(r);
    }
    if(map.size>24)throw Error("Review up to 24 offers together.");
    const end=[...map.values()].flat().map(x=>x.week).sort().at(-1);
    for(const series of map.values()){
      series.sort((a,b)=>a.week.localeCompare(b.week));
      if(series.at(-1).week!==end)throw Error("Use the same final week for all offers.");
      for(let j=1;j<series.length;j++)if(Date.parse(series[j].week)-Date.parse(series[j-1].week)!==604800000)
        throw Error("Fill missing weeks for "+series[j].offer+".");
    }
    return map;
  }
  // Predictions use only preceding periods. Update the chosen method from
  // completed forecast errors. Record the last forecast before its outcome.
  function forecast(rows){
    const rules=[
      ["last week",p=>p.at(-1)],
      ["three-week mean",p=>Math.round(p.slice(-3).reduce((a,b)=>a+b)/Math.min(p.length,3))],
      ["damped trend",p=>Math.round(p.at(-1)+.5*(p.at(-1)-p.at(-2)))]];
    const losses=rules.map(()=>0),history=[];
    const choose=()=>losses.indexOf(Math.min(...losses));
    const values=rows.map(r=>r.profit);
    for(let i=2;i<rows.length;i++){
      const predictions=rules.map(([,fn])=>fn(values.slice(0,i))),k=choose();
      history.push({method:rules[k][0],prediction:predictions[k],actual:values[i],week:rows[i].week});
      predictions.forEach((v,j)=>losses[j]+=Math.abs(v-values[i]));
    }
    const k=choose();
    return {method:rules[k][0],next:rules[k][1](values),history,
      mae:history.length?Math.round(history.reduce((s,t)=>s+Math.abs(t.prediction-t.actual),0)/history.length):null};
  }
  function offer(rows){
    const r=rows.at(-1),prev=rows.at(-2),f=forecast(rows);
    const cpa=r.orders?Math.round(r.ads/r.orders):null;
    const conversion=r.visits?r.orders/r.visits:null;
    const gap=r.rival&&r.orders?r.gross/r.orders/r.rival-1:null;
    const growth=prev?.orders?r.orders/prev.orders-1:null;
    const margin=r.net>0?r.profit/r.net:null;
    const unit=r.orders?r.contribution/r.orders:null;
    const be=unit>0?Math.ceil((r.ads+r.fixed)/unit):null;
    const downside=Math.floor(Math.min(0,r.contribution)+Math.max(0,r.contribution)*.8-r.ads-r.fixed);
    const conservative=Math.floor(Math.min(r.profit,downside,f.next-(f.mae||0)));
    const flags=[];
    if(rows.length<4||r.orders<20)flags.push("Insufficient history or volume");
    if(r.net<=0||r.profit<=0||conservative<=0)flags.push("Loss or weak downside protection");
    if(r.refund>r.gross*.1)flags.push("Refunds above 10% of revenue");
    if(growth!==null&&growth<-.15)flags.push("Orders fell more than 15%");
    const score=flags.length?0:Math.floor(conservative*Math.min(1.25,Math.max(.75,1+(growth||0))));
    const action=r.profit<=0?"Trace the largest loss before testing more demand.":flags.length?
      "Verify refunds, traffic and order history before expansion.":gap!==null&&gap>.1?
      "Test whether buyers value the price premium.":"Test one revised offer with existing traffic.";
    const plan=[
      "Interview five potential buyers about the problem behind "+r.offer+".",
      action,
      "Compare a full week with the current "+r.orders+" orders. Track contribution, returns and total profit.",
      "Stop if profit falls below the baseline or refunds exceed 10% of revenue."
    ];
    return {...r,forecast:f,cpa,conversion,growth,margin,gap,be,downside,flags,score,plan};
  }
  function review(data){
    const {text,available,reserve,limit,currency}=data;
    if(!["EUR","USD","GBP"].includes(currency))throw Error("Choose one currency.");
    const free=Math.max(0,cash(available)-cash(reserve));
    const rows=[...parse(text).values()].map(offer).sort((a,b)=>b.score-a.score||b.profit-a.profit);
    const sum=k=>rows.reduce((s,r)=>s+r[k],0);
    const profit=sum("profit"),net=sum("net"),total=sum("score");
    const cap=Math.min(free,cash(limit),Math.floor(Math.max(0,profit)/4),Math.max(0,sum("downside")),total);
    let remaining=cap;
    for(const r of rows){
      r.cap=total?Math.min(remaining,Math.floor(cap*(r.score/total))):0;
      remaining-=r.cap;
    }
    const check=sum("gross")-sum("refund")-sum("cost")-sum("ads")-sum("fixed");
    if(check!==profit||remaining<0||cap>free)throw Error("Reconciliation failed. No allocation.");
    return {week:rows[0].week,rows,net,profit,cap:cap-remaining,currency,free};
  }
  // Queue is derived entirely from validated records. Only local work
  // items and due dates are generated. Never infer a real task is done.
  function queue(report,start){
    if(!Number.isFinite(Date.parse(start)))throw Error("Invalid start date.");
    const records=report.rows.map(r=>({name:r.offer,priority:r.flags.length?0:1,step:r.plan[1]}))
      .sort((a,b)=>a.priority-b.priority);
    return records.map((r,i)=>({...r,due:new Date(Date.parse(start)+86400000*i).toISOString().slice(0,10)}));
  }
  // Language in a snippet is a lead to inspect, never proof of demand.
  function signals(sources){
    const groups=[
      ["Unmet need",/\b(shortage|unavailable|missing|difficult|expensive|frustrating|out of stock|waiting list)\b/i],
      ["Demand lead",/\b(demand|sold out|waitlist|preorders?|adoption|growing market|rising sales)\b/i],
      ["Competition",/\b(alternatives?|competitors?|pricing|discounts?|cheaper|saturated)\b/i]
    ];
    const seen=new Set(),leads=[];
    for(const [i,row] of sources.entries()){
      const text=(row.title+" "+row.body).replace(/\s+/g," ").trim();
      const key=(row.body||row.title).toLowerCase().replace(/\W/g,"").slice(0,100);
      if(seen.has(key))continue;
      seen.add(key);
      for(const [label,re] of groups){
        const k=text.search(re);if(k<0)continue;
        leads.push({label,source:i+1,snippet:text.slice(Math.max(0,k-55),k+90)});break;
      }
    }
    return leads.slice(0,5);
  }
  return {header,example,review,queue,signals};
})();
