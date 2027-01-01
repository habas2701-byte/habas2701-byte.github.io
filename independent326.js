/* Observations come from existing outcomes or a bounded local measurement.
   Never add a model prediction to its own evidence. The twelve review rows
   can veto the final candidate, never steer a search. */
const Independent326=(()=>{
  "use strict";
  const mark="AURON-HISTORY/1\n";
  const show=n=>String(Number(n.toPrecision(10)));
  function gaps(model){
    return model.ok?model.model.pool.filter(g=>g.field!==undefined).map(g=>({
      field:g.field,lo:g.lo,hi:g.hi,gate:g.gate?[g.gate.i,g.gate.v]:null
    })):[];
  }
  function replay(table){
    Independent40.validate(table);
    const {fields,target,rows}=table;
    if(rows.length<=48)throw Error("Add recorded outcomes after the first 48 rows.");
    const train=rows.slice(0,36),past=rows.slice(48);
    const fit=()=>Boundary43.fit({fields,target,rows:train},"central");
    let draft=fit(),surprises=0,unseen=0,uncertain=0,rounds=0;
    const before=gaps(draft);
    // Compare each block only to the preceding draft. Even apparently
    // uninformative records can disprove a rule, so never discard them.
    for(let i=0,size=16;i<past.length;i+=size,size*=2){
      const block=past.slice(i,i+size);
      for(const row of block){
        const p=Boundary43.predict(draft,row.slice(0,-1));
        if(p.value==null)unseen++;
        else if(p.value!==row.at(-1))surprises++;
        else if(p.estimated)uncertain++;
      }
      train.push(...block);rounds++;
      draft=fit();
    }
    const model=Boundary43.study(table,48,"central");
    const report={records:past.length,surprises,unseen,uncertain,rounds,before,after:gaps(model)};
    if(!model.ok)return {ok:false,fields,target,held:12,reason:model.reason,report};
    const rule=model.model.pool.map(g=>g.field===undefined?"Group by "+fields[g.category]:
      (g.gate?"Exception for "+fields[g.gate.i]+" = "+g.gate.v+". ":"")+fields[g.field]+" changes between "+show(g.lo)+" and "+show(g.hi)).join(". ");
    return {ok:true,kind:"policy",fields,target,used:model.used,held:model.held,extra:past.length,rule,report,
      predict:x=>Boundary43.predict(model,x)};
  }
  function change(report,fields){
    const changes=[];
    for(const g of report.after){
      const old=report.before.find(o=>o.field===g.field&&JSON.stringify(o.gate)===JSON.stringify(g.gate));
      if(old&&old.hi-old.lo>g.hi-g.lo)
        changes.push(fields[g.field]+" narrowed from "+show(old.lo)+"–"+show(old.hi)+" to "+show(g.lo)+"–"+show(g.hi)+".");
    }
    return changes.join(" ");
  }
  // Existing tables keep their approved order and fixed holdout. Accept
  // a complete export or only its new rows. Never cross table boundaries.
  function append(text,more){
    const base=Independent40.parse(text);
    if(base.rows.length<48)throw Error("Start with a history of at least 48 rows to lock the review set.");
    const lines=more.trim().split(/\r?\n/);
    if(lines.length<2||lines[0].trim()!==text.trim().split(/\r?\n/)[0].trim())
      throw Error("Use the same header and column order as the saved history.");
    const header=lines.shift(),sep=header.includes("\t")?"\t":header.includes(";")?";":",";
    const index=new Map(),newLines=[];
    const key=row=>JSON.stringify(row.slice(0,-1).map(x=>/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(x)&&Math.abs(+x)<=1e10?+x:x));
    for(const row of base.rows)index.set(key(row),row.at(-1));
    for(const line of lines){
      if(!line.trim())continue;
      const row=Apprentice39.cells(line,sep),k=key(row);
      if(row.length!==base.fields.length+1)throw Error("Check the column count.");
      if(index.has(k)){
        if(index.get(k)!==row.at(-1))throw Error("Two outcomes disagree for the same input.");
        continue;
      }
      index.set(k,row.at(-1));newLines.push(line);
    }
    if(!newLines.length)throw Error("No new inputs. Repeated rows don’t count.");
    const combined=text.trim()+"\n"+newLines.join("\n");
    if(combined.length>99980)throw Error("Keep the combined table under 99,980 characters.");
    Independent40.parse(combined);
    return combined;
  }
  function recall(saved,subject,values){
    if(!Array.isArray(saved)||saved.length>6)throw Error("Check saved histories.");
    const tables=saved.filter(t=>typeof t==="string"&&t.startsWith(mark)&&t.length<=100000)
      .map(t=>Independent40.parse(t.slice(mark.length))).filter(t=>t.target.toLowerCase()===subject.toLowerCase());
    if(tables.length!==1)return {answer:tables.length?"Several histories match. Choose one in Independent learning.":"I don’t have a saved history for that outcome."};
    const skill=replay(tables[0]);
    if(!skill.ok)return {answer:skill.reason};
    const inputs=values.split(/\s*,\s*|\s+and\s+/i);
    if(inputs.length!==skill.fields.length)return {answer:"Give these inputs in order · "+skill.fields.join(", ")+". "};
    const p=skill.predict(inputs);
    return {answer:p.value===null?p.why:(p.estimated?"Estimate · ":"")+skill.target+" · "+p.value+". "+p.why,
      method:skill.rule+". Checked against 12 reserved outcomes."};
  }
  // A read-only local instrument can supply observations without a file.
  // Search a bracket for a change in a discrete, ordered measurement.
  function measure(low,high,observe){
    if(!Number.isSafeInteger(low)||!Number.isSafeInteger(high)||high-low<96||high-low>1e8)
      throw Error("Invalid measurement interval.");
    const seen=new Set(),rows=[];
    const read=n=>{
      if(seen.has(n))throw Error("Repeated measurement.");
      seen.add(n);rows.push([String(n),observe(n)]);
    };
    for(let i=0;i<36;i++)read(low+Math.floor(i*(high-low)/35));
    const fit=()=>Boundary43.fit({fields:["minute"],target:"offset",rows},"central");
    const first=gaps(fit())[0];
    for(let i=0;i<28;i++){
      const g=gaps(fit())[0];
      if(!g||g.hi-g.lo<=1)break;
      read(Math.floor((g.lo+g.hi)/2));
    }
    const final=fit(),g=gaps(final)[0];
    if(!g||g.hi-g.lo!==1)return null;
    // Independent checks, sampled after the last fit. No retries on failure.
    let checks=0;
    for(let i=0;i<32;i++){
      let x=low+Math.floor((i+.5)*(high-low)/32);
      while(seen.has(x)&&x<high)x++;
      if(seen.has(x))return null;
      seen.add(x);
      if(Boundary43.predict(final,[String(x)]).value!==observe(x))return null;
      checks++;
    }
    return {at:g.hi,before:final.model.pool[0].left,after:final.model.pool[0].right,
      startWidth:first.hi-first.lo,observations:rows.length,checks};
  }
  function clocks(zone,now=Date.now()){
    const fmt=new Intl.DateTimeFormat("en-GB",{timeZone:zone,timeZoneName:"longOffset",hour:"2-digit",minute:"2-digit",hourCycle:"h23",day:"numeric",month:"short",year:"numeric"});
    const observe=n=>fmt.formatToParts(n*60000).find(p=>p.type==="timeZoneName").value;
    const start=Math.floor(now/60000),day=1440;
    let previous=observe(start);
    for(let i=1;i<=366;i++){
      const end=start+i*day,current=observe(end);
      if(previous!==current){
        const m=measure(end-day,end,observe);
        if(!m)return {answer:"I couldn’t verify the change independently."};
        return {...m,answer:fmt.resolvedOptions().timeZone+" · "+fmt.format((m.at-1)*60000)+" → "+fmt.format(m.at*60000)+".",
          method:"I scanned "+i+" days of device time-zone data, narrowed a "+m.startWidth+"-minute gap to one minute using "+m.observations+" measurements and checked 32 other minutes. Device rules may change."};
      }
      previous=current;
    }
    return {answer:"No offset change found in daily samples for "+fmt.resolvedOptions().timeZone+" over the next 366 days."};
  }
  return {replay,change,append,mark,measure,clocks,recall};
})();
