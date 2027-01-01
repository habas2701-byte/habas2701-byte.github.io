/* Local reasoning for the single orb. No side effects in the interpreter.
   Network searches and writes are separate, user-initiated operations. */
const OrbAssistant=(()=>{
  const line=s=>String(s).trim().replace(/\s+/g," ").replace(/[’‘]/g,"'");
  const hint=(subject,answer,more={})=>({subject,answer,...more});
  const short=s=>s.length>110?s.slice(0,107)+"…":s;
  function scenario(q,sale,notes){
    const target=q.match(/^how many (?:more )?(?:sales|items|units|orders)(?: do (?:i|we) need)? (?:to |for )(?:make |earn |hit |reach |get )?(my (?:profit )?(?:target|goal)|break even|[€£$]?\s*\d+(?:[.,]\d{1,2})?)(?: (?:in )?profit)?$/i);
    const inverse=q.match(/^(?:what price|how much)(?: (?:do i need to|should i) charge)? to (?:earn|make|hit) ([€£$]?\s*\d+(?:[.,]\d{1,2})?)(?: (?:in )?profit)?$/i);
    const changes=q.replace(/^(?:and |what (?:happens )?if )/i,"").split(/(?:, | and | plus )/i);
    const edits=changes.map(x=>x.match(/^(?:the |my )?(price|unit costs?|costs?|fixed costs?|sales|volume|units) (?:go(?:es)? )?(rise|rises|increase|increases|up|drop|drops|fall|falls|decrease|decreases|down) (?:by )?(\d+(?:\.\d{1,2})?)\s*(?:%|percent)$/i));
    if(!target&&!inverse&&!edits[0])return null;
    const say=answer=>hint("Profit scenario",answer);
    if(!sale)return say("Give me a starting estimate first. For example, sell 40 at €25, cost €10, fixed €100.");
    const amt=n=>Core.amount(n,sale.code);
    if(target||inverse){
      const arg=(target||inverse)[1].trim();
      let goal=0;
      if(/^my /i.test(arg)){
        const fact=Mind.moneyFact(notes,"profit target",sale.code);
        if(fact.amount==null)return {...say(fact.warning||"What profit target should I use? Include the amount and currency."),needsTarget:true};
        goal=fact.amount;
      }else if(!/^break even$/i.test(arg)){
        if(/^[€£$]/.test(arg)&&arg[0]!==Core.currencies[sale.code])return say("Keep the target in "+sale.code+" for this estimate.");
        goal=Core.cents(arg.replace(/^[€£$]\s*/,""));
      }
      if(inverse){
        if(!sale.units)return say("I need at least one sale to calculate the price.");
        const price=Math.max(1,sale.cost+Math.ceil((goal+sale.fixed)/sale.units));
        return say("Charge at least "+amt(price)+" each for "+sale.units+" sales. After "+amt(sale.outlay)+" costs that leaves "+amt(price*sale.units-sale.outlay)+" before tax.");
      }
      if(sale.margin<=0)return say("Each sale contributes "+amt(sale.margin)+". Raise the price or cut unit cost before relying on higher volume.");
      const needed=Math.ceil((goal+sale.fixed)/sale.margin);
      const extra=Math.max(0,needed-sale.units);
      return say(needed+" total sales for "+amt(goal)+" profit. "+(extra?extra+" more than the estimate.":"The estimate covers it.")+" Each sale contributes "+amt(sale.margin)+" toward fixed costs of "+amt(sale.fixed)+" and then profit.");
    }
    const seen=new Set(),next={...sale};
    for(const edit of edits){
      if(!edit)return say("I couldn't read all the changes. Try “price drops 10% and unit costs rise 5%”.");
      const field=/^price/i.test(edit[1])?"price":/^fixed/i.test(edit[1])?"fixed":/cost/i.test(edit[1])?"cost":"units";
      if(seen.has(field))return say("Give me one change per variable so the comparison is clear.");
      seen.add(field);
      const factor=10000+(/^(?:drop|fall|decrease|down)/i.test(edit[2])?-1:1)*Math.round(+edit[3]*100);
      if(factor<0||factor>110000)return say("Use a decrease up to 100% or an increase up to 1000%.");
      next[field]=Math.round(sale[field]*factor/10000);
    }
    if(!next.price)return say("A sale needs a positive price.");
    Object.assign(next,Core.economics(next,next.units));
    const delta=next.net-sale.net;
    return hint("Profit scenario",amt(next.net)+" before tax, "+(delta?amt(Math.abs(delta))+(delta>0?" higher":" lower"):"unchanged")+". "+
      next.units+" sales at "+amt(next.price)+", "+amt(next.cost)+" per unit and "+amt(next.fixed)+" fixed costs. "+
      (next.even===null?"No positive contribution.":next.even?"Break-even at "+next.even+" units.":"Positive contribution from the first sale."),{scenario:next});
  }
  function review(rows,today,audited=false){
    const day=n=>new Date(Date.parse(today)-n*86400000).toISOString().slice(0,10);
    const start=day(6),prior=day(13);
    const groups=new Map();
    for(const r of rows){
      if(r.date>today||r.date<prior)continue;
      const key=JSON.stringify([Lab.norm(r.business),r.code]);
      if(!groups.has(key))groups.set(key,{name:r.business,code:r.code,now:[],then:[]});
      groups.get(key)[r.date>=start?"now":"then"].push(r);
    }
    const results=[];
    for(const {name,code,now,then} of groups.values()){
      const a=Ledger.report(now,{code}),b=Ledger.report(then,{code});
      const delta=now.length&&then.length?a.profit-b.profit:null;
      const amt=v=>Core.amount(v,code),largest=a.expenses[0];
      let priority=0,task="Verify the sales totals and check for unrecorded refunds.";
      if(!now.length){priority=3;task="Reconcile this week's missing entries before comparing periods.";}
      else if(!a.costs){priority=2;task="Confirm product costs, advertising and fees before treating the balance as profit.";}
      else if(a.profit<0||delta<0){
        priority=a.profit<0?5:4;
        const causes=Object.keys(a.totals).map(k=>[k,(k==="sale"?-1:1)*(a.totals[k]-b.totals[k])]).sort((x,y)=>y[1]-x[1]);
        const [type,n]=causes[0];
        task=delta<0&&n>0?"Check "+Lab.categories[type].toLowerCase()+" first. "+amt(n)+(type==="sale"?" less revenue.":" more than the prior week."):"Review "+amt(largest[1])+" of "+Lab.categories[largest[0]].toLowerCase()+" first.";
      }else if(a.totals.refund){priority=1;task="Check the reasons for "+amt(a.totals.refund)+" in refunds.";}
      const summary=now.length?amt(a.profit)+" recorded profit before tax. "+(delta==null?"No prior-week entries.":delta===0?"Flat versus the prior week.":amt(Math.abs(delta))+(delta<0?" down.":" up.")):"No entries this week.";
      const row={name,code,priority,task,summary,delta,net:now.length?a.profit:null};
      if(audited&&now.length){
        const lines=[start+" through "+today+" compared with "+prior+" through "+day(7)+"."];
        const changes=delta==null?[]:Object.keys(a.totals).map(k=>[k,(k==="sale"?1:-1)*(a.totals[k]-b.totals[k])])
          .filter(([,v])=>v).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1]));
        if(delta!=null){
          if(changes.reduce((n,[,v])=>n+v,0)!==delta)throw Error("Check ledger totals.");
          for(const [k,v] of changes)lines.push(Lab.categories[k]+(v>0?" added ":" reduced profit by ")+amt(Math.abs(v))+".");
        }
        const missing=Object.keys(a.totals).filter(k=>!now.some(x=>x.type===k));
        if(missing.length)lines.push("No entries for "+missing.map(k=>Lab.categories[k].toLowerCase()).join(", ")+". Verify these before acting.");
        const stress=a.totals.sale&&a.costs?a.profit-Math.round(a.totals.sale/10):null;
        if(stress!=null){
          const cap=a.profit+a.totals.ads;
          lines.push(cap<0?"Even zero ad spend leaves a recorded loss.":"Break-even total ad cost with everything else fixed is "+amt(cap)+".");
          row.summary+=" With sales 10% lower and refunds and costs unchanged, recorded profit would be "+amt(stress)+".";
        }else row.summary+=" Add sales and costs before stress testing.";
        row.audit={changes,lines,stress,missing};
      }
      results.push(row);
    }
    return results.sort((a,b)=>b.priority-a.priority||a.name.localeCompare(b.name));
  }
  function briefing(state,today,audited=false){
    const rows=review(state.lab.ledger,today,audited),first=rows[0];
    return hint("Business watch",first?first.name+" · "+first.code+". "+first.summary+" "+first.task:
      "I need sales or costs from the last 14 days. Record them in Profit Engine to begin.",
      {heading:audited?"Profit audit · 7 days":"Last 7 days",rows,audited});
  }
  function noteProposal(text,state,today){
    if(!text||text.length>800||/\b(?:password|passcode|secret key|api key|recovery phrase|pin code)\b/i.test(text))
      return hint("Memory","Use a short note without passwords, access codes or keys.");
    if(/^my (?:profit (?:goal|target)|budget|spending limit) is .+\b(?:euros?|dollars?|pounds?)$/i.test(text))
      text=SpokenRequest.clean(text);
    const note={text,kind:"Note",date:today,meta:Mind.meta()};
    const old=Mind.conflicts(state.notes,note);
    if(state.notes.some(n=>Mind.active(n)&&line(n.text).toLowerCase()===text.toLowerCase()))return hint("Memory","I already have that in active memory.");
    return hint("Memory",old.length?"I found a different value. Review the change before I archive the old one.":"Save this on this device?",{
      note,old,revision:state.revision,pause:true});
  }
  function questionKey(text){
    return Neural.clean(text.replace(/^(?:please |could you |can you |tell me )+/i,"")
      .replace(/^(?:what's|what is|what are|what were|what was) /i,"")).trim();
  }
  function lessonProposal(question,text,state,today){
    if(question.length>180||text.length>800||!questionKey(question)||SpokenRequest.risky(SpokenRequest.clean(question))||
       /\b(?:password|passcode|secret key|api key|recovery phrase|pin code)\b/i.test(question+" "+text))
      return hint("Learning","Teach me a short, non-sensitive question and a factual answer.");
    const same=state.answers.filter(a=>questionKey(a.question)===questionKey(question));
    const old=state.answers.find(a=>Neural.clean(a.question)===Neural.clean(question))||(same.length===1?same[0]:null);
    if(old)question=old.question;
    return hint("Learning",old?"Replace the previous answer?":"Keep this answer for future questions?",{
      lesson:{question,text,date:today},prior:old,revision:state.revision,pause:true});
  }
  function learned(q,state){
    const key=questionKey(q);
    if(!key)return null;
    const exact=state.answers.find(a=>Neural.clean(a.question)===Neural.clean(q));
    const matches=exact?[exact]:state.answers.filter(a=>questionKey(a.question)===key);
    if(matches.length===1)return hint("Learned reply",matches[0].text,{heading:"Saved "+matches[0].date});
    if(matches.length>1)return hint("Learning","I found conflicting lessons. Ask the exact question or review your saved answers.");
    return transfer(q,state.answers);
  }
  // Learn a single-input linear relationship from approved examples only.
  // Require a held-out check, exact agreement with every other example and
  // consistent wording/units. Never treat model output as an instruction.
  function transfer(q,answers){
    function sample(s){
      const text=SpokenRequest.clean(s);
      if(!/^[a-z ]*\b\d{1,6}\b[a-z ]*$/i.test(text)||!/[a-z]{2}/i.test(text))return null;
      if(/\b(?:medicine|dose|pills?|drugs?|mg|insulin|transfer|send|run|password|pay|invest|buy|sell|delete|call|open|trade)\b/i.test(text))return null;
      return {key:text.replace(/\d+/,"#"),value:Number(text.match(/\d+/)[0])};
    }
    const request=sample(q);
    if(!request)return null;
    const points=[];
    let unit;
    for(const a of answers){
      const x=sample(a.question);
      if(!x||x.key!==request.key)continue;
      const y=sample(a.text);
      if(!y||unit&&unit!==y.key)return null;
      unit=y.key;
      points.push([x.value,y.value]);
    }
    if(new Set(points.map(p=>p[0])).size<3)return null;
    points.sort((a,b)=>a[0]-b[0]);
    const [x0,y0]=points[0],[x1,y1]=points.at(-1),dx=x1-x0,dy=y1-y0;
    if(!dy)return null;
    if(!points.every(([x,y])=>(y-y0)*dx===(x-x0)*dy))
      return hint("Learning","The saved examples disagree with a single linear rule. Check the original answers before using an estimate.");
    if(request.value>x1*3)return hint("Learning","That’s well outside the examples I have. Give me a closer example before I estimate.");
    const out=y0+(request.value-x0)*dy/dx;
    if(!Number.isSafeInteger(out)||out<0)return null;
    return hint("Learned estimate",unit.replace("#",String(out))+". Assuming the same pattern, each increase of "+dx+" changes the result by "+dy+".",{
      heading:"Estimate from "+points.length+" examples"});
  }
  function apply(state,r){
    if(r.revision!==state.revision)throw Error("Your records changed. Ask again before saving.");
    if(r.note){
      for(const old of Mind.conflicts(state.notes,r.note))old.meta={...(old.meta||Mind.meta()),status:"archived"};
      state.notes.unshift(r.note);
    }else if(r.lesson){
      const key=Neural.clean(r.lesson.question);
      state.answers=state.answers.filter(a=>Neural.clean(a.question)!==key);
      state.answers.unshift(r.lesson);
    }else throw Error("No lesson to save.");
  }
  function calendar(draft,id,created){
    if(!/^[a-f0-9-]{16,50}$/i.test(id)||!Lab.date(draft.when.slice(0,10))||
        !/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d$/.test(draft.when))throw Error("Check the reminder time.");
    const title=draft.what.replace(/\\/g,"\\\\").replace(/[\r\n]+/g," ").replace(/[,;]/g,"\\$&");
    const stamp=created.toISOString().slice(0,19).replace(/[-:]/g,"")+"Z";
    const start=draft.when.replace(/[-:]/g,"")+"00";
    const lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Auron//Local review//EN","BEGIN:VEVENT",
      "UID:"+id+"@auron.local","DTSTAMP:"+stamp,"DTSTART:"+start,"DURATION:PT15M","SUMMARY:"+title,"END:VEVENT","END:VCALENDAR"];
    // Floating local times. Fold at UTF-8 character boundaries per RFC 5545.
    const encoder=new TextEncoder();
    return lines.map(line=>{
      let n=0,out="";
      for(const char of line){
        const len=encoder.encode(char).length;
        if(n+len>75){out+="\r\n ";n=1;}
        out+=char;n+=len;
      }
      return out;
    }).join("\r\n")+"\r\n";
  }
  function interpret(raw,state,{sale,last,previousQuestion,today,needsTarget,watchStep}){
    const q=line(raw).replace(/^(?:hey )?(?:auron|aaron)[, ]+/i,"").replace(/[.!?]+$/,"");
    const find=q.match(/^(?:run|open|start) (?:my |the )?(?:apple |iphone )?shortcut (.{1,70})$/i);
    if(find&&/^[\p{L}\d][\p{L}\d _'’-]*$/u.test(find[1])&&!/\b(?:and then|then|also|without asking)\b/i.test(find[1]))
      return hint("iPhone","Check what this shortcut does before running it. It may make changes in other apps.",{shortcut:find[1],pause:true});
    if(/^(?:share|export) (?:this|that|my last answer|your last answer|the last reply)(?: to (?:notes|an app))?$/i.test(q))
      return hint("Share",last?"Choose an app to receive this reply.":"Ask a question first, then say “share this”.",{share:last||"",pause:true});
    if(/^(?:(?:show|run) (?:a |my )?)?(?:profit audit|audit my profits|stress test my profit)$/i.test(q))return briefing(state,today,true);
    if(/^(?:(?:show|start|run|check) (?:the |my )?)?(?:business watch|weekly business review|business autopilot|weekly profit report)$/i.test(q))return briefing(state,today);
    if(/^(?:iphone apps|connect apps|my apps|what can i ask|new abilities|assistant help)$/i.test(q))return hint("Auron","Try a question below, or ask me to run a shortcut you’ve created on this iPhone.",{guide:true,pause:true});
    if(SpokenRequest.risky(SpokenRequest.clean(q)))return null;
    const map=q.match(/^(?:directions to|navigate to|show me directions to|find on maps) (.{2,110})$/i);
    if(map&&!/[@<>]|https?:|(?:password|secret|passcode)\b/i.test(map[1]))
      return hint("Maps","Open directions to "+map[1]+" in Apple Maps?",{destination:map[1],pause:true});
    const normalized=SpokenRequest.clean(q);
    if(needsTarget&&sale&&/^[€£$]?\s*\d{1,7}(?:[.,]\d\d?)?$/.test(normalized))
      return scenario("how many sales to earn "+normalized,sale,state.notes);
    if(sale&&/^(?:why|how did you (?:get|calculate) that|show (?:me )?(?:the )?math|explain that)$/.test(normalized)){
      const m=n=>Core.amount(n,sale.code);
      return hint("Profit scenario",m(sale.price)+" minus "+m(sale.cost)+" per unit leaves "+m(sale.margin)+". At "+sale.units+" sales that is "+m(sale.margin*sale.units)+". Subtract "+m(sale.fixed)+" fixed costs to get "+m(sale.net)+" before tax.");
    }
    if(watchStep!=null&&/^(?:next|next step|what should i do (?:next|first)|what(?:'s| is) next|what now)$/.test(normalized)){
      const rows=review(state.lab.ledger,today),index=normalized.endsWith("first")?0:watchStep;
      const item=rows[index];
      return hint("Business watch",item?item.name+" · "+item.code+". "+item.task:"That’s the end of the current review list.",{watchStep:index+1});
    }
    const save=q.match(/^(?:remember (?:that )?|save a note (?:that )?|update (?:my )?memory (?:to )?)(.+)$/i);
    if(save)return noteProposal(save[1],state,today);
    const teach=q.match(/^(?:teach|learn)(?: me)?(?: that)? (.+?) (?:means|=>|=|answer is) (.+)$/i);
    if(teach)return lessonProposal(teach[1],teach[2],state,today);
    const fix=q.match(/^(?:correction|correct that|the correct answer is)[:, ]+(.+)$/i);
    if(fix&&previousQuestion)return lessonProposal(previousQuestion,fix[1],state,today);
    const recall=q.match(/^(?:recall|what (?:did i tell you about|do you remember about)|what(?:'s| is) my|search my memory for) (.+)$/i);
    if(recall){
      const found=Mind.find(state.notes,recall[1]);
      if(found.length)return hint("Memory",found[0].text,{heading:"Saved "+found[0].date,moreNotes:found.slice(1,5)});
    }
    const reasoning=scenario(q.toLowerCase(),sale,state.notes)||scenario(normalized,sale,state.notes);
    if(reasoning)return reasoning;
    const library=q.match(/^(?:what did you (?:find|learn) about|search my sources for|saved research on) (.+)$/i);
    if(library){
      const words=Mind.tokens(library[1]);
      const rows=state.lab.library.filter(r=>words.length&&words.every(w=>Mind.tokens(r.topic+" "+r.claim).includes(w))).slice(0,8);
      return hint("Saved sources",rows.length?rows.length+" matching sources. "+short(rows[0].claim):"No saved sources matched. Ask me to research this topic.",{sources:rows});
    }
    return learned(q,state);
  }
  return {interpret,apply,review,briefing,scenario,learned,noteProposal,lessonProposal,calendar};
})();
