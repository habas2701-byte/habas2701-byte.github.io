/* A catalog of callable tools. Never concatenate code or execute a search
   result automatically. Equivalent display names keep their distinct jobs. */
const Ultimate324=(()=>{
  "use strict";
  const norm=s=>s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu,"").replace(/[^\p{L}\d]+/gu," ").trim();
  const title=s=>s.replace(/\s+(?:[IVX]+|\d+\.\d+)$/,"").replace(/^Genesis Core$/,"Understanding");
  function directory(groups){
    const seen=new Set(),items=[];
    for(const group of groups){
      for(const [name,note,open] of group){
        if(!name||!note||typeof open!=="function")throw Error("Check tool "+name);
        const label=title(name),key=norm(label+" "+note);
        if(seen.has(key))continue;
        seen.add(key);
        items.push({name:label,note,open,words:key,alias:norm(name),key:norm(label)});
      }
    }
    function search(input){
      const q=norm(input),words=q.split(" ").filter(w=>w&&!/^(?:a|an|my|me|with|for|i|to|the|help|please|can|you|how|do|want|need)$/.test(w));
      if(!words.length)return [];
      const hits=[];
      for(const item of items){
        const exact=item.key===q||item.alias===q;
        if(!exact&&!words.every(w=>item.words.includes(w)))continue;
        const score=exact?100:item.key.startsWith(q)?80:item.key.includes(q)?60:
          words.reduce((n,w)=>n+(item.key.includes(w)?8:0),0);
        hits.push({score,item});
      }
      hits.sort((a,b)=>b.score-a.score);
      // Put one result per name first. Alternatives remain reachable.
      const first=[],more=[],names=new Set();
      for(const {item} of hits){
        (names.has(item.key)?more:first).push(item);names.add(item.key);
      }
      return first.concat(more);
    }
    return {search,items};
  }
  function kind(raw){
    const text=raw.trim(),lines=text.split(/\r?\n/).filter(s=>s.trim());
    if(!text||text.length>80000||lines.length<2)return null;
    if(lines[0].toLowerCase()===Venture317.header)return "weekly";
    if(text.length>24000)return lines.length>49&&/[;,\t]/.test(lines[0])&&!/=>|→/.test(text)?"policy":null;
    const pairs=lines.filter(line=>/=>|→/.test(line));
    if(pairs.length){
      if(pairs.length===lines.length&&pairs.every(line=>{
        const [q,y]=line.split(/=>|→/);
        return (q.match(/\d+(?:\.\d+)?/g)||[]).length>=2&&/^-?\d+(\.\d+)?$/.test(y.trim());
      }))return "questions";
      return "procedure";
    }
    const sep=lines[0].includes("\t")?"\t":lines[0].includes(";")?";":",";
    const cols=lines[0].split(sep).length;
    const nums=lines.slice(1).every(l=>l.split(sep).every(s=>/^(?:\?|[+-]?\d+(?:\.\d+)?)?$/.test(s.trim())));
    if(cols===2&&sep==="\t"&&!nums)return "procedure";
    if(cols>=2)return !nums?"policy":"table";
    return null;
  }
  function revise(sale,q){
    const change=q.match(/^(?:and |now |what if |what about |change |set )?(?:the |my )?(unit costs?|cost|price|fixed costs?|units|sales|volume) (?:was |is |were |to |of )?([$€£]?)\s*(\d+(?:[.,]\d{1,2})?)(?: instead)?$/i);
    if(!change)return null;
    const [,label,sign,n]=change;
    const field=/^price/i.test(label)?"price":/^fixed/i.test(label)?"fixed":/cost/i.test(label)?"cost":"units";
    if(field==="units"&&(sign||! /^\d+$/.test(n)))throw Error("Give a whole number of sales.");
    if(sign&&sign!==Core.currencies[sale.code])throw Error("Keep the amounts in "+sale.code+" for this estimate.");
    const next={...sale,[field]:field==="units"?Number(n):Core.cents(n)};
    return {...next,...Core.economics(next,next.units)};
  }
  // Reuse the sale interpreter's integer cents, then check the inferred
  // ratios independently. No real ledger or cost assumption is modified.
  function review(sale,tutor){
    const {units,price,cost,fixed,code}=sale;
    const base=Core.economics({price,cost,fixed},units);
    if(!Object.hasOwn(Core.currencies,code)||base.net!==sale.net||base.revenue!==sale.revenue)
      throw Error("Please repeat the original estimate.");
    const amt=n=>Core.amount(n,code);
    const ratio=(name,denom)=>{
      if(!denom)return "undefined";
      const task=tutor.get().tasks.find(t=>t.name===name&&t.verified);
      const n=task?.formula.predict([price,cost]);
      if(!Number.isFinite(n)||Math.abs(n-100*base.margin/denom)>1e-7)return "unverified";
      return String(+n.toFixed(2))+"%";
    };
    const margin=ratio("Gross margin",price),markup=ratio("Markup",cost);
    const lower=Math.floor(units*4/5),down=Core.economics({price,cost,fixed},lower);
    const risk=base.margin<=0?"Each sale contributes "+amt(base.margin)+". Check your price or costs before scaling.":
      base.even===0?"There are no fixed costs to recover.":
      "Break-even takes "+base.even+" sales. "+(down.net<0?"Lower volume would leave a loss.":"The lower volume still covers costs.");
    return {subject:"Offer review",heading:amt(base.net)+" before tax",
      answer:"Gross margin "+margin+" · markup "+markup+". At 20% fewer sales rounded down ("+lower+"), profit would be "+amt(down.net)+". "+risk,
      method:units+" sales × ("+amt(price)+" price − "+amt(cost)+" unit cost) − "+amt(fixed)+" fixed costs. Gross margin uses price as the denominator, markup uses cost. Both exclude fixed costs. The lower volume is a scenario, not a forecast.",
      privateTurn:true,scenario:sale};
  }
  return {directory,kind,review,revise};
})();

// Only static tool descriptions are indexed. Keep private records out of search.
function catalog324(modern){
  const legacy=[tools37,tools36,tools35,tools34,tools33,tools32,tools31,tools30,tools29,tools28,
    tools27,tools26,tools25,tools24,tools23,tools22,tools21,tools20,tools19,tools18,tools17,
    tools16,tools15,tools14,tools13,tools12,tools11,Object.values(awakeningTools)];
  return Ultimate324.directory([modern,[
    ["Linked facts","Reason about totals, claims or conclusions",home46],
    ["Learn a policy","Check delivery thresholds with local records",policy46],
    ["Learn an app","Test controls on a practice file in this browser",home45],
    ["Learning experiments","Discover rules in simulations or local tables",home44],
    ["Check a cutoff","Investigate a threshold in historical data",()=>cutoff43()],
    ["Project workbench","Compare plans, design a poster or draft a restock order",home42],
    ["Test my data","Check a rule against earlier records",replay42],
    ["Pick up a thread","Resume a decision or a draft after an interruption",home41],
    ["Study past outcomes","Learn a cutoff from existing records",home40],
    ["Find a rule","Train on examples and check corrections",learner39],
    ["Work through a problem","Explore assumptions and change the inputs",foundation38],
    ["Capability record","See evidence and limits of past experiments",scores42],
  ],intellect,investigations,abilities.filter(a=>a[0]!=="Ascension"),
  utilities.filter(a=>["Memory","Learning","Profit planner"].includes(a[0])),
  ...legacy.map(group=>group.map(([name,note,,fn])=>[name,note,fn])),
  upgrades.map(([name,note,id])=>[name,note,orbitRoutes[id]])]);
}
