/* Only these read-only tasks can be run by an acoustic match. Anything more
   powerful remains in the existing tools, with their own review controls. */
function makeOrbTasks({Core,Ledger,Mind,Planner,Lab,Deliberate}){
  const phrases={
    day:"Plan my day",review:"Review my business",profit:"Check my profit",
    hunt:"Find opportunities",brief:"Brief me",due:"What’s due today?",
    launch:"Start a business",time:"What time is it?",study:"Help me study",recap:"What did we talk about?"
  };
  const names={day:"Personal",due:"Reminders",brief:"Briefing",review:"War Room",
    hunt:"Opportunity Hunter",launch:"Business",profit:"Money",time:"Time",
    study:"Knowledge",sale:"Profit estimate",research:"Research",notes:"Memory",recap:"Conversation"};
  const short=(s,n=72)=>s.length<=n?s:s.slice(0,n-1).trimEnd()+"…";
  const clean=s=>s.trim().replace(/\s+/g," ").replace(/[’‘]/g,"'").replace(/[.!?]+$/,"")
    .replace(/^(?:hey\s+)?(?:auron|jarvis|genesis)\b[,! ]*/i,"")
    .replace(/^(?:please |could you |would you |can you |wil je |kun je )+/i,"")
    .replace(/,? please$/i,"").trim();
  function intent(value){
    const text=clean(value),q=text.toLowerCase();
    if(!q)return null;
    const match=(kind,extra={})=>({kind,...extra});
    if(/^(?:what (?:did we (?:talk about|discuss|cover)|were we (?:talking about|discussing)|have we (?:talked about|discussed|covered))|what (?:was my last question|did i just ask(?: you)?)|recap(?: (?:our|this|the) (?:conversation|chat))?|summari[sz]e (?:our|this|the) (?:conversation|chat)|waar hadden we het over|wat hebben we besproken)$/.test(q))return match("recap");
    if(q==="start war room"||q==="start the war room")return match("review");
    if(/^(?:time|what(?:'s| is) the time|what time is it(?: now)?|hoe laat is het)$/.test(q))return match("time");
    if(/^(?:brief me|give me (?:my |a )?(?:morning |daily )?briefing|daily brief(?:ing)?|day scan|good morning|goedemorgen|wat speelt er)$/.test(q))return match("brief");
    if(/^(?:(?:show|list|check) )?(?:(?:my |open )?reminders(?: for today)?|what(?:'s| is) due(?: today| soon)?|what do i have today|anything urgent|deadlines|herinneringen|wat moet ik vandaag doen)$/.test(q))return match("due");
    if(/^(?:what(?:'s| is) next|what should i (?:do|work on)(?: next| today| now)?|personal|school|today|my day|plan mijn dag|wat is mijn planning|what(?:'s| is) on my schedule(?: today)?|plan (?:the |my )?next hour|how busy am i)$/.test(q))return match("day");
    const day=q.match(/^(?:plan (?:(?:my |the )?(?:day|today|next)(?: for)? )?|i have |what can i do in |plan mijn dag voor )(\d{1,3})\s*(m|min(?:ute)?s?|minuten|h|hrs?|hours?|uur)(?: free)?$/);
    if(day)return match("day",{minutes:+day[1]*(/^(h|uur)/.test(day[2])?60:1)});
    if(/^(?:plan (?:my |the )?(?:day|today)|make a plan for today|help me plan my day)$/.test(q))return match("day");
    if(/^(?:(?:run|check|review|analyse|analyze|compare|show|show me|evaluate) )?(?:(?:the |a |my )?(?:war room|business(?:es)?|store|shop|offers|business plans|business ideas|bedrijf|winkel|onderneming)|ecom(?:merce)?)$/.test(q)||
       /^(?:how(?: is|'s| are) my (?:business|store|shop|offers|businesses) doing|which offer (?:is best|should i test)|what(?:'s| is) my best offer|hoe gaat het met mijn (?:bedrijf|winkel))$/.test(q))return match("review");
    const profit=q.match(/^(?:(?:(?:show|check|calculate|review|analyze|analyse|show me|tell me|work out|estimate) )?(?:my |the )?(?:profit(?:s)?|profit and loss|p&l|money|finances?|winst|geld)|how much (?:did i|have i) (?:make|earn|made|earned)|what(?:'s| is| was) my profit|hoeveel (?:winst heb ik gemaakt|heb ik verdiend))(?: (today|this month|last month|vandaag|deze maand))?$/);
    if(profit)return match("profit",{period:profit[1]});
    const sale=Core.quick(text.replace(/^(?:calculate (?:the )?profit (?:if |on )?|what(?:'s| is) (?:my |the )?profit if |how much (?:profit )?(?:will|would|do) i make if )/i,"").replace(/([€$£])\s+/g,"$1"));
    if(sale)return match("sale",{sale});
    const hunt=text.match(/^(?:opportunity hunter|(?:run |start )?(?:the )?opportunity hunter|(?:find|hunt for|look for|show me|scan for|discover|research) (?:me )?(?:new |business |market )?(?:opportunities|an opportunity|business ideas|a business idea)|kansen|zoek kansen)(?: (?:for |in |on |about )?(.{2,64}))?$/i);
    if(hunt)return match("hunt",{topic:hunt[1]||""});
    const launch=text.match(/^(?:(?:how (?:can|do) i |help me |i want to |i wanna |let's )?(?:start|launch|build|create|plan) (?:a |my |an )?(?:new )?(?:business|store|shop|startup|ecommerce business)|(?:make|create|write) (?:me )?a (?:launch|business) plan|start een bedrijf)(?: (?:for |selling |about |around |in |called )?(.{2,64}))?$/i);
    if(launch)return match("launch",{topic:launch[1]||""});
    const research=text.match(/^(?:research|investigate|onderzoek|look into|deep research) (?:on |about )?(.{2,64})$/i);
    if(research)return match("research",{topic:research[1]});
    const notes=text.match(/^(?:search (?:my )?notes(?: for)?|find (?:my )?notes (?:on|about)|what do (?:my notes say|you remember) about) (.{2,64})$/i);
    if(notes)return match("notes",{topic:notes[1]});
    if(/^(?:help me study|knowledge|study|study plan|help me learn|kennis|help me leren)$/.test(q))return match("study");
    return null;
  }
  function run(task,s,today,now,recent=[]){
    const {kind,topic="",minutes=60,period=""}=task;
    if(!Object.hasOwn(names,kind))throw Error("Choose a supported task.");
    const result=(title,text,link=null,extra={})=>({kind,subject:names[kind],title,text,link,...extra});
    if(kind==="recap"){
      const turns=recent.slice(-3);
      if(!turns.length)return result("We just started","I can recap the last three exchanges until you close the orb.");
      const last=turns.at(-1);
      return result(turns.length===1?"You asked “"+short(last.question,74)+"”":"Our last "+turns.length+" exchanges",
        turns.length===1?short(last.answer,210):turns.map(t=>"“"+short(t.question,46)+"” · "+short(t.answer,88)).join("\n\n"));
    }
    const timeLabel=stamp=>stamp.slice(0,10)===today?stamp.slice(11,16):stamp.slice(0,10)+" · "+stamp.slice(11,16);
    const reminders=s.lab.reminders.filter(t=>!t.done).sort((a,b)=>a.when.localeCompare(b.when));
    const due=reminders.filter(t=>t.when.slice(0,10)<=today);
    const profitRows=s.lab.ledger.filter(r=>r.date<=today);
    const markets=Core.rankEvidence(s.leads.filter(l=>l.date<=today&&(!topic||Lab.norm(l.market).includes(Lab.norm(topic)))));
    const best=markets[0];
    const goal=Mind.goals(s.notes,today)[0]?.n;
    if(kind==="time")return result(now.slice(11,16),today+" · Local time");
    if(kind==="due"){
      const next=reminders[0];
      if(!next)return result("Nothing due","There are no open reminders on this device.","reminders");
      return result(short(next.what),timeLabel(next.when)+" · "+(next.when<=now?"Due now. ":"")+due.length+" open through today.","reminders");
    }
    if(kind==="day"||kind==="brief"){
      if(minutes<1||minutes>480)return result("How long do you have?","Choose a time between 1 and 480 minutes.","plan");
      const d=Planner.day(s.notes,minutes,today);
      const steps=d.plan.flatMap(g=>g.chosen);
      const first=steps[0];
      const next=due[0],urgent=next&&next.when<=now;
      const signals=[];
      if(kind==="brief"){
        if(profitRows.length){
          const codes=[...new Set(profitRows.map(r=>r.code))];
          if(codes.length===1)signals.push(Core.amount(Ledger.report(profitRows,{code:codes[0]}).profit,codes[0])+" recorded profit before tax.");
          else signals.push("Review profit separately in "+codes.join(" and ")+".");
        }
        if(best)signals.push("Check "+short(best.name,39)+" first. "+best.action);
        else if(s.book.offers.length)signals.push(Core.compare(s.book).title+".");
      }
      if(urgent)signals.unshift("Due at "+timeLabel(next.when)+".");
      if(first)signals.push((urgent?"Then "+short(first.label,45)+" for "+first.minutes+" min. ":"Start with "+first.minutes+" min. ")+steps.length+" planned "+(steps.length===1?"step":"steps")+" · "+d.free+" min free.");
      if(next&&!urgent)signals.unshift("Next reminder at "+timeLabel(next.when)+" · "+short(next.what,50)+".");
      if(signals.length)return result(urgent?short(next.what):first?short(first.label):"Your next priority",signals.join(" "),
        urgent?"reminders":first?"plan":next?"reminders":profitRows.length?"profit":"hunt",{minutes,steps});
      if(goal)return result(short(goal.text),d.deferred.length?"The next timed step needs more than "+minutes+" minutes. Try a longer block.":"Choose a first step and estimate its duration to schedule this goal.","goals");
      const prep=Math.min(5,Math.floor(minutes/10)),finish=minutes>=50?10:Math.ceil(minutes/10);
      return result("A "+minutes+"-minute plan",prep?
        "No goals saved yet. Pick one outcome in "+prep+" min, work on it for "+(minutes-prep-finish)+" min, then spend "+finish+" min reviewing it.":
        "No goals saved yet. Use this short block to write down your first priority.","goals");
    }
    if(kind==="sale"){
      const r=task.sale,amt=v=>Core.amount(v,r.code);
      return result(amt(Math.abs(r.net))+(r.net<0?" loss":" profit"),amt(r.revenue)+" revenue less "+amt(r.outlay)+" costs. "+
        (r.even==null?"There’s no positive margin.":r.even?"Break-even at "+r.even+" units.":"Contribution of "+amt(r.margin)+" per unit."),"calculation",{sale:r});
    }
    if(kind==="profit"||(kind==="review"&&!s.book.offers.length&&profitRows.length)){
      const month=/last month/.test(period)?Ledger.previous(today.slice(0,7)):/month|maand/.test(period)?today.slice(0,7):"";
      const items=profitRows.filter(r=>/today|vandaag/.test(period)?r.date===today:r.date.startsWith(month));
      const codes=[...new Set(items.map(r=>r.code))];
      if(!codes.length)return result("No recorded transactions",period?"No entries for "+period+". Try a different period.":"Add your sales and costs or ask me to estimate a sale.","profit");
      const totals=codes.map(code=>({code,...Ledger.report(items,{code})}));
      const r=totals[0],amt=n=>Core.amount(n,r.code);
      if(totals.length>1)return result("Profit by currency",totals.map(t=>Core.amount(t.profit,t.code)).join(" · ")+". Separate totals before tax for "+(period||"all recorded dates")+".","profit",{month,totals});
      return result(amt(Math.abs(r.profit))+(r.profit<0?" loss":" profit"),amt(r.sales)+" net sales less "+amt(r.costs)+" costs, before tax. "+
        (period||"All recorded dates")+". "+(!r.costs?"No costs recorded yet. Check for missing expenses.":r.expenses.length?"Largest cost · "+Lab.categories[r.expenses[0][0]]+" "+amt(r.expenses[0][1])+".":""),"profit",{month,totals});
    }
    if(kind==="review"&&s.book.offers.length){
      const review=Core.compare(s.book),w=review.winner;
      const comparison=w?"Modeled profit "+Core.amount(w.expected,s.book.currency)+" · "+Math.round(w.loss*100)+"% chance of loss. ":
        review.list.find(x=>x.reasons.length)?.reasons[0];
      return result(review.title,(comparison||"")+" "+review.next,"war",{review});
    }
    if(kind==="launch"){
      const target=topic||best?.name||s.book.offers[0]?.name||"one buyer problem";
      const trial=Deliberate.launch(target,"",0,s.book.currency,30);
      return result("Test "+short(target,45),"I drafted a three-day test with no upfront spend. Start with three potential buyers and ask what they use today.","launch",
        {topic:target==="one buyer problem"?"":target,trial,steps:trial.steps});
    }
    if(kind==="review"||kind==="hunt"){
      if(best)return result(short(best.name),best.signals.size+" independent paid "+(best.signals.size===1?"source":"sources")+" · "+best.risks+" objections. "+best.action,"evidence",{topic:best.name});
      if(!topic&&s.book.offers.length)return run({kind:"review"},s,today,now);
      return result(topic?"Test demand for "+short(topic,48):"Start with buyer evidence",
        topic?"No saved evidence yet. Compare recent complaints with paid alternatives. Ask three buyers what they already pay for.":"No buyer evidence saved. Ask three people about a recurring problem and what they pay to solve it. I can rank their answers.",topic?"market":kind==="review"?"war":"hunt",{topic});
    }
    const notes=Core.recall(s.notes.filter(n=>Mind.active(n)),topic).map(x=>x.row);
    if(kind==="research")return result(short(topic),notes.length?
      "I found "+notes.length+" matching local "+(notes.length===1?"note":"notes")+". "+short(notes[0].text,115):
      "No matching notes here. Try a short public research topic without private details.","research",{topic});
    if(kind==="notes")return result(notes.length?short(notes[0].text):"No matching notes",notes.length?notes.length+" matches for “"+topic+"” in memory.":"Try a different keyword.","notes",{topic});
    const focus=topic||notes[0]?.text;
    return result("A 15-minute study session","Spend five minutes recalling "+(focus?"“"+short(focus,48)+"”":"a topic from memory")+", five checking your gaps and five testing yourself again.","library");
  }
  return {intent,run,phrases,names};
}
