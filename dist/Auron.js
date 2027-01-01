// Auron • iPhone companion 1.0 • Run with Scriptable in Apple Shortcuts.
// Input: dictated English text, or no parameter for a short device briefing.
// Output: plain text for Speak Text. No account, storage or network calls.
(()=>{
"use strict";
const Core=(()=>{
  const currencies={EUR:"€",USD:"$",GBP:"£"};
  const amount=(n,code="EUR")=>new Intl.NumberFormat("en-GB",{style:"currency",currency:code,minimumFractionDigits:n%100===0?0:2,maximumFractionDigits:2}).format(n/100);
  function check(test,msg){if(!test)throw Error(msg);}
  function range(n,min,max){return Number.isSafeInteger(n)&&n>=min&&n<=max;}
  function cents(input){
    const s=String(input).trim();
    check(/^\d{1,7}(?:[.,]\d{1,2})?$/.test(s),"Use a nonnegative amount up to 9,999,999.99 with at most two decimals.");
    const [main,frac=""]=s.split(/[.,]/);
    return 100*Number(main)+Number(frac.padEnd(2,"0"));
  }
  function count(s,max,zero=false){
    check(/^\d{1,7}$/.test(String(s).trim())&&range(Number(s),zero?0:1,max),"Use a whole number from "+(zero?0:1)+" to "+max+".");
    return Number(s);
  }
  function economics({price,cost,fixed},units){
    check(range(price,1,999999999)&&range(cost,0,999999999)&&range(fixed,0,999999999),"Check the prices and costs. Price must be positive.");
    check(range(units,0,1000000),"Check the number of sales.");
    const margin=price-cost;
    return {margin,even:margin>0?Math.ceil(fixed/margin):null,net:margin*units-fixed,revenue:price*units,outlay:cost*units+fixed};
  }
  function quick(text){
    const q=text.trim().toLowerCase().replace(/[?!.]$/,"");
    const m=q.match(/^(?:(?:what if |if )?(?:i |we )?)?(?:sell|sold|selling|profit on) (\d+) (?:units? |items? )?(?:at|for) ([$€£]?\d+(?:[.,]\d{1,2})?)(?: each)?[, ]+(?:with |and |at )?(?:they cost |costs? |costing |unit cost |a cost of )?([$€£]?\d+(?:[.,]\d{1,2})?)(?: each| per unit| cost| variable)?(?:[, ]+(?:and |plus |with )?(?:fixed (?:costs? )?)?([$€£]?\d+(?:[.,]\d{1,2})?)(?: fixed(?: costs?)?| overhead)?)?$/);
    if(!m)return null;
    const signs=new Set(q.match(/[$€£]/g)||[]);
    check(signs.size<=1,"Use one currency per calculation.");
    const [sign]=signs, code=Object.keys(currencies).find(k=>currencies[k]===sign)||"EUR";
    const [price,cost,fixed]=[m[2],m[3],m[4]||"0"].map(s=>cents(s.replace(/^[$€£]/,"")));
    const units=count(m[1],1000000,true);
    return {code,units,price,cost,fixed,...economics({price,cost,fixed},units)};
  }

  return {currencies,amount,cents,quick};
})();
const Quantities=(()=>{
  "use strict";
  const C=Core;
  const number="(\\d{1,9}(?:[.,]\\d{1,6})?)",sign="([€£$]?)";
  const percent=new RegExp("^"+number+" ?(?:%|percent) (of|off) "+sign+number+"$");
  const part=new RegExp("^(?:(?:what|which) (?:percentage|percent|%) (?:is )?)?"+number+" (?:out of|as a percentage of|is what (?:percent|percentage) of) "+number+"$");
  const share=new RegExp("^(?:split|share|divide) "+sign+number+" (?:between|among|by|across) (\\d{1,6})(?: people| ways| friends| parts)?$");
  const change=new RegExp("^(?:percentage |percent )?(?:change|increase|decrease) from "+sign+number+" to "+sign+number+"$");
  const operation=new RegExp("^"+sign+number+" ?(plus|minus|times|multiplied by|divided by|[+*/×÷-]) ?"+sign+number+"$");
  const conversion=new RegExp("^"+number+" ([a-z]+) (?:in|into|to) ([a-z]+)$");
  const units=new Map();
  for(const [type,scale,aliases] of [
    ["duration",1,"seconds second sec secs"],["duration",60,"minutes minute mins min"],
    ["duration",3600,"hours hour hrs hr h"],["duration",86400,"days day"],["duration",604800,"weeks week"],
    ["mass",1,"grams gram g"],["mass",1000,"kilograms kilogram kg"],["mass",453.59237,"pounds pound lbs lb"],
    ["length",1,"meters meter metres metre m"],["length",1000,"kilometers kilometres kilometre kilometer km"],
    ["length",.01,"centimeters centimeter centimetres centimetre cm"],["length",.0254,"inches inch in"],
    ["length",.3048,"feet foot ft"],["length",1609.344,"miles mile mi"]
  ])for(const k of aliases.split(" "))units.set(k,{type,scale});
  const val=s=>Number(s.replace(",","."));
  const fmt=x=>x.toLocaleString("en-GB",{maximumFractionDigits:6});
  const codeOf=sign=>Object.keys(C.currencies).find(k=>C.currencies[k]===sign);
  const show=(v,sign)=>sign?C.amount(Math.round((v+Number.EPSILON)*100),codeOf(sign)):fmt(v);
  function solve(q,last){
    const t=q.replace(/^(?:please |can you |could you )?/,"").replace(/^(?:what is|what's|how much is|calculate|convert|work out) /,"");
    const result=(answer,explain)=>({label:"Local calculation",answer,explain,prompts:explain?["Show the math"]:[]});
    if(last.explain&&/^(?:why|how|how did you get that|show the math)$/.test(t))return result(last.explain);
    const invalid=()=>result("I can’t combine different currencies or assume an exchange rate.");
    let m;
    if((m=t.match(share))){
      const [,sign,amt,n]=m;
      if(!+n)return result("Choose at least one person.");
      if(!sign)return result(fmt(val(amt)/+n)+" each.",amt+" ÷ "+n);
      const cents=C.cents(amt),each=Math.floor(cents/+n),extra=cents%+n;
      return result(extra?extra+" pay "+C.amount(each+1,codeOf(sign))+" and "+(+n-extra)+" pay "+C.amount(each,codeOf(sign))+".":C.amount(each,codeOf(sign))+" each.",
        "I divided "+cents+" cents by "+n+" and distributed the remaining "+extra+" cents one at a time.");
    }
    if((m=t.match(percent))){
      const [,p,op,sign,v]=m,cut=val(v)*val(p)/100;
      if(op==="off"&&val(p)>100)return result("A discount must be between 0% and 100%.");
      const saved=sign?Math.round(cut*100)/100:cut;
      return result(op==="off"?show(val(v)-saved,sign)+" after saving "+show(saved,sign)+".":show(cut,sign),v+" × "+p+" ÷ 100 = "+show(cut,sign)+(op==="off"?". Subtract the discount from "+v+".":"."));
    }
    if((m=t.match(part)||t.match(new RegExp("^what (?:percent|percentage) is "+number+" of "+number+"$"))))return val(m[2])?result(fmt(100*val(m[1])/val(m[2]))+"%",m[1]+" ÷ "+m[2]+" × 100."):result("A percentage needs a nonzero total.");
    if((m=t.match(change))){
      if(m[1]&&m[3]&&m[1]!==m[3])return invalid();
      const before=val(m[2]),after=val(m[4]),diff=after-before;
      if(!before)return result("A percentage change from zero is undefined.");
      return result((!diff?"No change":(diff>0?"Up ":"Down ")+fmt(100*Math.abs(diff)/before)+"%")+" ("+show(Math.abs(diff),m[1]||m[3])+").","("+m[4]+" − "+m[2]+") ÷ "+m[2]+" × 100.");
    }
    if((m=t.match(operation))){
      const [,a,x,op,b,y]=m,l=val(x),r=val(y);
      if(a&&b&&a!==b)return invalid();
      const symbol=op==="plus"?"+":op==="minus"?"-":/times|multiplied|×|\*/.test(op)?"*":/divided|÷|\//.test(op)?"/":op;
      if(symbol==="/"&&!r)return result("Division by zero is undefined.");
      if(symbol==="*"&&a&&b||symbol==="/"&&b&&!a)return result("Use a unitless multiplier or divisor.");
      const v=symbol==="+"?l+r:symbol==="-"?l-r:symbol==="*"?l*r:l/r;
      if(Math.abs(v)>Number.MAX_SAFE_INTEGER/(a||b?100:1))return result("That result is too large to calculate reliably here.");
      return result(show(v,symbol==="/"&&a&&b?"":a||b),a+x+" "+symbol+" "+b+y+".");
    }
    if((m=t.match(conversion))){
      const [,v,f,to]=m,x=units.get(f),y=units.get(to);
      if(!x||!y)return null;
      if(x.type!==y.type)return result("These units measure different quantities.");
      return result(fmt(val(v)*x.scale/y.scale)+" "+to,v+" × "+x.scale+" ÷ "+y.scale+".");
    }
    return null;
  }
  return {solve};
})();
  const glossary=[
    ["compound interest|compounding|rente op rente","Compound interest means earning interest on both your starting money and earlier interest. It compounds debt too.","With €100 at a fixed 5% a year you have €105 after one year and €110.25 after two. That assumes no fees or withdrawals."],
    ["revenue|sales revenue|turnover","Revenue is the value of your sales before costs. The amount left after costs is profit.","Sell ten notebooks for €4 each and revenue is €40. If all costs total €31, profit before tax is €9."],
    ["profit|net profit","Profit is revenue minus expenses over a period. Check whether a figure includes taxes.","A stand sells €80 of lemonade. Ingredients cost €25 and rent is €15. Before tax it earns €40."],
    ["opportunity cost","Opportunity cost is the benefit you give up by choosing one option over the next best one.","If a two-hour delivery job pays €24, spending those two hours printing posters gives up the chance to earn €24."],
    ["cash runway|runway","Cash runway estimates how long available money lasts at your current net monthly spending.","With €600 spendable cash and €150 more going out than coming in each month, you have four months of runway."],
    ["supply and demand","Supply describes how much sellers offer. Demand describes how much buyers want at a given price.","If a concert sells out fast and more people want tickets, demand at that price exceeds the supply."],
    ["gross margin|gross profit margin","Gross margin is the share of sales left after direct product costs. Subtract those costs from revenue, then divide by revenue.","Sell a product for €50 with a direct cost of €30. You keep €20 before overhead, so gross margin is 40%."],
    ["net margin|net profit margin|profit margin","Net margin is profit divided by net sales. In Genesis the ledger uses profit before tax.","With €500 of net sales and €400 of costs, profit before tax is €100. That gives a 20% margin."],
    ["markup|mark-up","Markup compares gross profit with the cost of the product. Margin compares it with the selling price.","A €20 product sold for €30 has 50% markup and about 33.3% gross margin."],
    ["cash flow|cashflow","Cash flow measures the money entering and leaving your account over time. Check when each bill and payment clears.","Pay €120 for stock today and invoice €180 tomorrow. Until the customer pays, your cash is still down €120."],
    ["conversion|conversion rate","Conversion rate is the fraction of people who take the action you defined. Include everyone who had a real chance to act.","If 7 of 100 visitors place an order, purchase conversion is 7%."],
    ["break even|break-even|breakeven","Break-even is where sales cover costs. Divide fixed costs by contribution per sale and round up to a whole sale.","With €50 in fixed costs and €8 left per sale, six sales leave you €2 short. Seven sales leave €6."],
    ["contribution|contribution margin","Contribution per sale is the amount left after variable costs. It covers fixed costs first.","A €40 sale with €15 for goods, €4 for shipping and €1 for fees contributes €20."],
    ["roas|return on ad spend","ROAS divides revenue attributed to ads by ad spend. Costs and refunds still matter.","A €100 campaign credited with €400 of sales has 4× ROAS. If fulfilling those orders costs €320, you lose €20."],
    ["cac|customer acquisition cost","Divide acquisition costs by the number of new customers acquired in the same period.","Spending €90 to win six new buyers gives a customer acquisition cost of €15."],
    ["opportunity cost","Opportunity cost is the value of the best alternative you give up by making a choice.","If an hour of packing orders replaces a paid €16 shift, that €16 is part of the cost of your decision."],
    ["compound interest|compounding","Compounding means earning interest on interest that was already added to your balance.","At a constant 5% annually, €100 grows to €105 after one year and €110.25 after two, before fees and taxes."],
    ["active recall|retrieval practice","Active recall is practicing pulling an answer from memory before you look it up.","Close your notes. Draw a cell and label it from memory, then check what you missed."],
    ["spaced repetition","Spaced repetition spreads short reviews across time. Revisit difficult items sooner and easier ones later.","Quiz yourself tonight, tomorrow and three days later. Shorten the gap for any word you keep missing."],
    ["confirmation bias","Confirmation bias is the tendency to favor evidence that supports what you already believe.","If only enthusiastic buyers get interviewed, a product can look more popular than it is. Ask people who chose a competitor too."],
    ["probability","Probability describes how likely an outcome is under a set of assumptions.","For a fair six-sided die, two of six faces are greater than four. That gives a probability of about 33.3%."]
  ];
  function concept(q,last){
    q=q.replace(/^(?:teach me (?:about )?|tell me about |help me learn (?:about )?)/,"explain ").replace(/ (?:like i(?: am|'m) [0-9]+|simply|for beginners|in plain english)$/,"");
    const both=q.match(/^(?:what(?: is|'s) |explain |tell me )?(?:the )?difference between (.+) and (.+)$/);
    if(both){
      const terms=both.slice(1).map(word=>glossary.find(x=>x[0].split("|").includes(word)));
      if(terms.every(Boolean))return {answer:terms.map(t=>t[1]).join(" "),sources:[["Example",terms[0][2]]],label:"Built-in comparison"};
    }
    const sample=/^(?:(?:can|could) you )?(?:give|show)(?: me)? an example$|^example$|^for example$/.test(q);
    const m=q.match(/^(?:(?:can|could) you )?(?:what is|what's|explain|define|help me understand|what does) (?:a |an |the )?(.+?)(?: mean| in simple terms| to me)?$/);
    const entry=sample&&last.lesson?glossary[last.lesson-1]:m&&glossary.find(x=>x[0].split("|").includes(m[1]));
    if(!entry)return null;
    return {answer:entry[sample?2:1],label:"Built-in explanation",lesson:glossary.indexOf(entry)+1,
      prompts:sample?["Explain "+entry[0].split("|")[0]]:["Give me an example"]};
  }

const C=Core;
  function launch(idea,buyer,budget,code,minutes=60){
    const title=idea.trim().slice(0,64),audience=buyer.trim().slice(0,70)||"someone already buying an alternative";
    if(!title||!Number.isInteger(minutes)||minutes<5||minutes>480)throw Error("Choose a product and 5–480 minutes per day.");
    const show=C.amount(budget,code),format=/design|service|tutor|coach|cleaning|editing/.test(title)?"a small demonstration":"a mockup";
    const steps=[
      "Ask three potential buyers what they use instead of "+title+". Record their last purchase.",
      "Show "+format+". Quote a price that covers delivery and your time. Ask for a paid trial.",
      "Count paid orders and refusals. With no orders, revise the offer before spending."
    ].map((label,i)=>({label:("Day "+(i+1)+" · "+label).slice(0,140),minutes,done:false}));
    return {title,steps,answer:"Test "+title+" with "+audience+". Keep "+show+" as the ceiling and spend nothing on ads or stock during validation. Allow "+minutes+" minutes a day.",
      pitch:"How do you handle this today? I’m testing "+title+". Would you try a small paid order if I can solve that problem?",code,budget};
  }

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
  return {intent};
}
const SpokenRequest=(()=>{
  const small="zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  const tens=["twenty","thirty","forty","fifty","sixty","seventy","eighty","ninety"];
  const digit=w=>small.indexOf(w);
  function numbers(text){
    const words=text.replace(/([a-z])-(?=[a-z])/g,"$1 ").split(" "),out=[];
    let i=0;
    function pair(){
      const t=tens.indexOf(words[i]);
      if(t<0){
        const d=digit(words[i]);
        if(d!==-1)i++;
        return d;
      }
      i++;
      const d=digit(words[i]);
      if(d>0&&d<10)i++;
      return 10*(t+2)+(d>0&&d<10?d:0);
    }
    function group(){
      let v=pair();
      if(v>0&&v<10&&words[i]==="hundred"){
        i++;v*=100;
        const back=i;
        if(words[i]==="and")i++;
        const tail=pair();
        if(tail>=0)v+=tail;else i=back;
      }
      return v;
    }
    while(i<words.length){
      let v=group();
      if(v<0){out.push(words[i++]);continue;}
      if(v>0&&words[i]==="thousand"){
        i++;v*=1000;
        const back=i;
        if(words[i]==="and")i++;
        const tail=group();
        if(tail>=0)v+=tail;else i=back;
      }
      if(words[i]==="point"&&digit(words[i+1])>=0&&digit(words[i+1])<10){
        v+=".";i++;
        while(digit(words[i])>=0&&digit(words[i])<10)v+=digit(words[i++]);
      }
      out.push(String(v));
    }
    return out.join(" ");
  }
  function clean(raw){
    let s=raw.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/[.!?]+$/,"")
      .replace(/[,;](?!\d)/g," ").replace(/\s+/g," ").trim()
      .replace(/^(?:(?:well|uh|um|okay|ok|so|alright|actually|please) )+/,"")
      .replace(/^(?:hey |hi |hello )?(?:auron|aaron|orion|oran|aura|jarvis|genesis)\b[ ]*/,"")
      .replace(/^hey (?=(?:please|can you|would you|could you|i |what |how |tell me|help me|plan |check ))/,"")
      .replace(/^(?:(?:hey|please|could you|can you|would you|will you|i need you to|i'd like you to|i would like you to|just|maybe|kindly|quickly|go ahead and) )+/,"")
      .replace(/(?: for me| please| real quick| thanks| thank you| if you can)+$/,"")
      .replace(/^tell me (what|how|where|when|who|why) /,"$1 ")
      .replace(/\ba (hundred|thousand)\b/g,"one $1")
      .replace(/\b(an? )?hour and a half\b/g,"90 minutes")
      .replace(/\bhalf (?:an? )?hour\b/g,"30 minutes")
      .replace(/\b(?:a )?quarter of an hour\b/g,"15 minutes")
      .replace(/\ban hour\b/g,"1 hour")
      .replace(/\ba minute\b/g,"1 minute")
      .replace(/\ba\.? ?m\.?\b/g,"am").replace(/\bp\.? ?m\.?\b/g,"pm");
    return numbers(s).replace(/\b(\d+(?:[.,]\d+)?) (euros?|dollars?|bucks?|pounds?)\b/g,
      (_,n,c)=>(c.startsWith("e")?"€":c.startsWith("p")?"£":"$")+n)
      .replace(/(\d+) (?:per cent|percent)\b/g,"$1%")
      .replace(/(\d+) (?:euro )?cents\b/g,"$1 cents").trim();
  }
  function transcript(words){
    if(!Array.isArray(words)||!words.length)return {text:"",review:true};
    const text=words.map(w=>w.word).join(" ");
    const average=words.reduce((n,w)=>n+w.conf,0)/words.length;
    const weak=words.some(({word,conf})=>!Number.isFinite(conf)||conf<.32||
      (conf<.77&&(small.includes(word)||tens.includes(word)||/^(hundred|thousand|point|euros?|dollars?|pounds?|minus|not|don't)$/.test(word))));
    return {text,review:weak||average<.74||text.length>500};
  }
  const action=/^(?:i (?:want|need) to |help me |let's |go |please )?(?:buy|order|sell (?!\d)|purchase|subscribe|trade|invest|place|book|send|post|publish|call|message|email|delete|clear|remove|pay|spend|withdraw|transfer|approve|share|sign|connect|export|upload|execute|install|open|run (?!the war room|war room|opportunity hunter))\b/;
  function risky(q){
    return action.test(q)||/\b(?:do not|don't|never|cancel|stop|without asking)\b/.test(q)&&!/\bi don't know\b/.test(q)||
      /\b(?:and|then|also) (?:please |then )?(?:buy|order|sell|purchase|send|email|call|post|delete|pay|spend|withdraw|transfer|approve|share|trade|publish|connect|book|open)\b/.test(q);
  }
  const stop=q=>/^(?:stop|stop listening|stop talking|that's (?:all|it)|that is (?:it|all)|cancel|never mind|nevermind|go to sleep|goodbye|end (?:this |the )?(?:chat|conversation))$/.test(q);
  const number="[$€£]?\\d+(?:[.,]\\d{1,2})?";
  function estimate(q){
    const source=q.replace(/^(?:what(?:'s| is) (?:my |the )?profit |how much (?:profit )?(?:do|will|would|can) i (?:earn|make) )/,"")
      .replace(/ (?:what(?:'s| is) (?:my |the )?profit|how much (?:profit )?(?:would|will|do) i (?:earn|make))$/,"");
    const pattern="^(?:(?:what )?if )?(?:(?:i|we) )?(?:sell|sold|selling) (\\d+)(?: [a-z]+){0,3} (?:at|for) ("+number+")"+
      "(?: (?:each|per (?:unit|item)|a piece|apiece))? (?:and |with |but )?(?:they |it |each |each one |my |the )?"+
      "(?:(?:unit )?costs?|costing|cost per (?:item|unit))(?: me| us)?(?: is| are| of)? ("+number+")"+
      "(?: (?:each|a piece|per (?:unit|item)))?(?: (?:and |plus |with )?(?:fixed (?:costs? )?(?:of |are )?)?("+number+")(?: (?:in )?(?:fixed costs?|overhead|fixed))?)?$";
    const m=source.match(new RegExp(pattern));
    return m?"sell "+m[1]+" at "+m[2]+" cost "+m[3]+(m[4]?" fixed "+m[4]:""):null;
  }
  function task(q,tasks,previous){
    if(!q||risky(q))return null;
    const sale=estimate(q);
    if(sale)return tasks.intent(sale);
    const duration=q.match(/\b(\d{1,3}) ?(minutes?|mins?|hours?|hrs?)\b/);
    if(duration&&/^(?:(?:help me |let's )?(?:plan|organize|organise|schedule|make a plan|make me a plan|fit in|map out|structure)|i(?:'ve| have| only have| got| have got| just have)|what (?:should|can|could) i|how (?:can|should) i|give me (?:a |an )?\d+ (?:minute|hour))\b/.test(q)&&
        !/\b(?:study|learn|remind|business|sell|buy|cost|research|profit)\b/.test(q)){
      return {kind:"day",minutes:Number(duration[1])*(duration[2][0]==="h"?60:1)};
    }
    if(previous?.kind==="day"){
      const next=q.match(/^(?:(?:no |actually )?(?:make (?:it|that)|what about|how about|change (?:it|that) to|try|just|only) )?(\d{1,3})(?: (minutes?|mins?|hours?|hrs?))?(?: instead| this time)?$/);
      if(next)return {kind:"day",minutes:Number(next[1])*(next[2]?.startsWith("h")?60:1)};
    }
    if(previous?.kind==="profit"){
      const change=q.match(/^(?:(?:and|how about|what about|do|check|try|for) )?(today|this month|last month|all time)(?: instead| too)?$/);
      if(change)return {kind:"profit",period:change[1]==="all time"?"":change[1]};
    }
    if(["research","notes","hunt","launch"].includes(previous?.kind)){
      const change=q.match(/^(?:how about|what about|instead try|do the same for|and for) (.{2,64}?)((?: instead)?)$/);
      if(change&&!/^(?:my |a new |last |this |today|tomorrow|\d)/.test(change[1]))
        return {kind:previous.kind,topic:change[1]};
    }
    if(/^(?:what time it is|what's the time now|what time is it right now|do you know (?:the time|what time it is)|tell me the time)$/.test(q))return {kind:"time"};
    if(/^(?:what(?:'s| is) (?:on (?:my |the )?(?:agenda|calendar|schedule)|my (?:plan|schedule|agenda))(?: for)?(?: today)?|what should i (?:focus on|do first|tackle|prioriti[sz]e)(?: today| now| next)?|what do i (?:need|have) to do(?: today| first)?|what (?:should|can) i (?:do|work on) (?:first|today|right now)|(?:help me |let's )?(?:organize|organise|schedule|plan out|map out|structure) (?:my |the )?(?:day|today)|make me a plan for today|help me (?:plan|organize) (?:my |the )?day)$/.test(q))return {kind:"day"};
    if(/^(?:catch me up|bring me up to speed|(?:give me|what is|what's) (?:a |my |the )?(?:morning |quick |daily )?(?:update|overview|brief|summary)|what(?:'s| is) going on today|how(?:'s| is) my day looking)$/.test(q))return {kind:"brief"};
    if(/^(?:do i have (?:any |anything )?(?:reminders?|deadlines?|due|coming up)(?: today| soon)?|what(?:'s| is| are) (?:due|coming up|my deadlines|my reminders)(?: for)?(?: next| today| soon)?|read (?:me )?my reminders)$/.test(q))return {kind:"due"};
    const earnings=q.match(/^(?:how much (?:money |profit )?(?:did|have|has) (?:i|we|my (?:store|shop|business)) (?:make|made|earn|earned|bring in)|what (?:is|was|are|were) (?:my |our )?(?:net )?profits?|(?:check|work out|give me|tell me|show me|calculate) (?:my |our )?(?:net )?profits?|how much did i make in profit)(?: (?:for |in )?(today|last month|this month))?$/);
    if(earnings)return {kind:"profit",period:earnings[1]};
    if(/^(?:how(?:'s| is| are) (?:my |our |the )?(?:business(?:es)?|store|shop|company|e ?commerce (?:business|store)) (?:going|doing|performing)(?: today| right now)?|how are we doing(?: in business)?|(?:take a look at|go over|check on|review|analyse|analyze|run) (?:my |the )?(?:business(?:es)?|offers|store|war room)(?: performance)?|which (?:business|idea|offer) should i (?:try|start|choose|pick|focus on))$/.test(q))return {kind:"review"};
    const hunt=q.match(/^(?:find|look for|look up|give|give me|find me|show me|help me find|i need|i want|are there|do you see) (?:me )?(?:(?:any|new|some|good|profitable|potential|interesting|promising|more|the best) )*(?:(?:market|business|money making|product) )?(?:opportunities|ideas|markets|niches|ways to make money)(?: (?:in|for|around|with|about) (.{2,64}))?$/);
    if(hunt)return {kind:"hunt",topic:hunt[1]||""};
    const startup=q.match(/^(?:i(?:'d| would) (?:like|love) to |i(?:'m| am) thinking (?:about|of) |i want to |i wanna |let's |how (?:can|do) i |help me )?(?:start(?:ing)?|set(?:ting)? up|open(?:ing)?|build(?:ing)?|launch(?:ing)?|creat(?:e|ing)) (?:my own |my |an? )?(?:(?:small|online|new|e ?commerce) )?(?:business|shop|store|start ?up|company)(?: (?:where i sell |that sells |selling |for |around |about |called |in )?(.{2,64}))?$/);
    if(startup)return {kind:"launch",topic:startup[1]||""};
    const specific=q.match(/^(?:i (?:want to|wanna|would like to) |help me |let's |how (?:can|do) i )?(?:start|launch|open|build) (?:my own |my |an? )(.{2,45}) (?:shop|business|store|company)$/);
    if(specific)return {kind:"launch",topic:specific[1]};
    const study=q.match(/^(?:help me (?:study|learn|revise)|i (?:want|need) to (?:study|learn|revise)|make (?:me )?a study plan(?: for)?|let's (?:study|learn))(?: (?:for |about )?(.{2,58}))?$/);
    if(study)return {kind:"study",topic:study[1]||""};
    const research=q.match(/^(?:do (?:a little |some )?research (?:on|about)|look up|find out about|look into|research|investigate|help me research) (.{2,64})$/);
    if(research)return {kind:"research",topic:research[1]};
    const notes=q.match(/^(?:what (?:do you know|have i (?:said|saved)|did i (?:say|write|tell you)) about|(?:look up|search|check|find|go through) (?:in )?my notes (?:for|about|on)) (.{2,64})$/);
    if(notes)return {kind:"notes",topic:notes[1]};
    if(/^(?:what did we just (?:talk about|discuss)|what were we talking about|remind me what (?:we talked about|i asked)|recap (?:our|the) (?:conversation|chat))$/.test(q))return {kind:"recap"};
    return tasks.intent(q);
  }
  return {clean,task,risky,stop};
})();
const intents=makeOrbTasks({Core});
const now=new Date();
const clock=t=>t.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
const date=()=>now.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});
function power(){
  try{
    const v=Device.batteryLevel();
    if(Number.isFinite(v)&&v>=0&&v<=1)return "Battery at "+Math.round(v*100)+" percent.";
  }catch{}
  return "";
}
const briefing=()=>("It’s "+date()+", "+clock(now)+". "+power()).trim();
const privacy="Unlock your iPhone and open Auron for private records. This shortcut can only use what you tell me now.";
const action="I haven’t taken any action. Open Auron to review that request.";
const help="Try asking me to plan 25 minutes, explain compound interest or work out 15 percent of 80.";
function focus(minutes,study){
  if(!Number.isInteger(minutes)||minutes<5||minutes>480)return "How much time do you have? Try a block between 5 minutes and 8 hours.";
  const prep=Math.max(1,Math.min(5,Math.round(minutes*.10)));
  const review=Math.max(1,Math.min(10,Math.round(minutes*.15)));
  const work=minutes-prep-review;
  const duration=n=>n+(n===1?" minute":" minutes");
  const stop=clock(new Date(+now+minutes*60000));
  const middle=work>45?" in short rounds with breaks":"";
  return (study?"Pick one question":"Choose one result")+" in "+duration(prep)+". "+
    (study?"Practice from memory for ":"Focus on it for ")+duration(work)+middle+". Use the last "+duration(review)+
    (study?" to check mistakes.":" to review progress.")+" Finish at "+stop+".";
}
function reply(raw){
  if(raw==null||raw==="")return briefing();
  if(typeof raw!=="string"||raw.length>480)return "Please ask one short question in English.";
  const q=SpokenRequest.clean(raw.replace(/(\d)\s*[×x]\s*(?=\d)/g,"$1 times ")).replace(/([€$£])\s+/g,"$1");
  if(!q||/^(hello|hi|hey|you there|are you there|good evening|good afternoon)$/.test(q))return "I’m here. "+briefing();
  if(SpokenRequest.stop(q))return "Okay. I’ll stop here.";
  if(SpokenRequest.risky(q)||/\b(remind me|set (?:a |an )?(?:timer|alarm|reminder)|add (?:to|a)|save this|text my|make a call)\b/.test(q))return action;
  if(/^(?:help|what can you do|give me an example)$/.test(q))return help;
  if(/^(?:battery|battery level|check (?:my )?battery|how much battery (?:do i have|is left)|what(?:'s| is) (?:my |the )?battery(?: (?:level|percentage))?)$/.test(q))return power()||"The battery reading is unavailable.";
  if(/^(?:date|what(?:'s| is) (?:the |today's )?date(?: today)?|what (?:day|date) is (?:it|today)(?: today)?)$/.test(q))return "Today is "+date()+".";
  if(/\b(?:my |our )(?:calendar|schedule|agenda|accounts?|notes?|records?|expenses?|balance|messages?|contacts?|appointments?)\b/.test(q))return privacy;
  const calc=Quantities.solve(q,{});
  if(calc)return calc.answer;
  const explanation=concept(q,{});
  if(explanation)return explanation.answer;
  const study=q.match(/^(?:help me |i want to |i need to |plan (?:a )?)?(?:study|revise) (?:.+? )?(?:for )?(\d+) (hours?|minutes?)(?: study session)?$/);
  if(study)return focus(+study[1]*(study[2][0]==="h"?60:1),true);
  const t=SpokenRequest.task(q,intents,null);
  if(!t)return "I can’t answer that from the shortcut. "+help;
  switch(t.kind){
    case "brief":return briefing();
    case "time":return "It’s "+clock(now)+".";
    case "day":return focus(t.minutes??25,false);
    case "study":return focus(t.minutes??25,true);
    case "sale":{
      const s=t.sale,amount=n=>Core.amount(n,s.code);
      const even=s.even===null?" Extra sales won’t cover fixed costs.":s.even?" Break-even is "+s.even+(s.even===1?" sale.":" sales."):"";
      return "At "+s.units+" sold, estimated "+(s.net<0?"loss":"profit")+" is "+amount(Math.abs(s.net))+
        " before tax, using only the costs you gave me."+even;
    }
    case "launch":{
      const trial=launch(t.topic||"your offer","",0,"EUR",30);
      return trial.steps.map(s=>s.label.replace(" · ",", ")).join(" ");
    }
    case "hunt":return "Pick one audience"+(t.topic?" in "+t.topic:"")+". Find three repeated complaints about a product they pay for. Test one fix with a paying customer before you invest.";
    case "research":return "I can’t search online from this shortcut. Open Auron to review a search.";
    default:return privacy;
  }
}
let answer;
try{answer=reply(args.shortcutParameter);}
catch{answer="Please try again with a shorter question. For money, use one currency and up to two decimals.";}
Script.setShortcutOutput(answer);
Script.complete();
})();
