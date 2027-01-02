/* Shared, read-only interpretations. No account data, side effects or network.
   Only answer a complete form. An ambiguous time is never a reminder. */
const Foundation329=(()=>{
  "use strict";
  const pad=x=>String(x).padStart(2,"0");
  const reply=(subject,answer,more={})=>({subject,answer,...more});
  const time=(answer,extra)=>reply("Clock",answer,extra);
  const number="(?:\\d{1,10}(?:[.,]\\d{1,2})?)";
  const amount="([€$£]?"+number+")";
  function display(h,m){
    const twelve=(h%12||12)+":"+pad(m)+(h<12?" AM":" PM");
    const day=!m&&h===0?" (midnight)":!m&&h===12?" (noon)":"";
    return {twelve:twelve+day,full:pad(h)+":"+pad(m)};
  }
  function clock(q,context=false){
    q=q.replace(/\b([ap])\.? ?m\.?\b/g,"$1m").replace(/(\d)([ap]m)\b/g,"$1 $2")
      .replace(/\b([12][24])[- ]hours?\b/g,"$1 hour")
      .replace(/\b(1\d|2[0-3]) hundred\b/g,"$1:00")
      .replace(/\b(\d{1,2}) (?:o[' ]?clock|oh oh|zero zero)\b/g,"$1:00")
      .replace(/\b(\d{1,2}) (?:oh|zero) (\d)\b/g,"$1:0$2");
    if(/^(?:what (?:does|do) |what is |what are )?(?:am|pm|[ap]m (?:and|or) [pa]m)(?: mean| stand for| in time| in english)?$/.test(q))
      return time("AM means before noon. PM means after noon. On most clocks, 12 AM is midnight and 12 PM is noon.");
    if(/^(?:is |what is |when is )?12(?::00)? [ap]m(?: (?:noon|midnight|midday)(?: or (?:midnight|noon|midday))?)?$/.test(q))
      return time(q.includes(" am")?"12 AM is midnight, 00:00.":"12 PM is noon, 12:00 on a 24-hour clock.");
    if(/^(?:is |what is )?(?:noon|midday|midnight)(?: (?:in )?(?:12 |24 )?(?:am or pm|pm or am|hour time))?$/.test(q))
      return time(q.includes("midnight")?"Midnight is 00:00, usually written 12 AM.":"Noon is usually written 12 PM.");
    const span=q.match(/^(?:how many (minutes|hours)|how long) (?:are there |is it )?(?:from|between) (\d\d?):(\d\d) (?:and|to|until) (\d\d?):(\d\d)$/);
    if(span){
      const [a,b,c,d]=span.slice(2).map(Number);
      if(a>23||c>23||b>59||d>59)return time("Check the two times. Use hours from 00 to 23 and minutes from 00 to 59.");
      const delta=60*(c-a)+d-b,total=(delta+1440)%1440;
      if(!total)return time("Do you mean the same time today or one full day later?");
      return time((span[1]==="minutes"?total+" minutes":Math.floor(total/60)+" h "+total%60+" min")+
        (delta<0?", assuming the end is on the next day.":"."));
    }
    const compare=q.match(/^is (\d\d?):(\d\d) (later|earlier) than (\d\d?):(\d\d)$/);
    if(compare){
      const [,a,b,op,c,d]=compare;
      if(+a>23||+b>59||+c>23||+d>59)return time("I need two valid clock times.");
      const delta=(a-c)*60+(b-d);
      return time((op==="later"?delta>0:delta<0)?"Yes, on the same day using a 24-hour clock.":"No, on the same day using a 24-hour clock.");
    }
    if(!context&&!/(?:\d:\d|\b(?:[ap]m|(?:12|24) hour|military time)\b)/.test(q))return null;
    if(/\b(?:remind|schedule|alarm|timer|meet|appointment|deadline|calendar|flight|timezone|time zone|utc|gmt)\b/.test(q))return null;
    q=q.replace(/^(?:convert|tell me|what(?:'s| is)(?: the time)?|what time is|is|how do i (?:read|say|write)|and|what about|how about|i meant) /,"")
       .replace(/^([0-9]{1,2}) ([0-5]\d)(?= |$)/,"$1:$2")
       .replace(/^([012]\d)([0-5]\d)(?= |$)/,"$1:$2");
    const m=q.match(/^(\d{1,2})(?::(\d{1,2}))?(?: (am|pm))?(?: (?:in |to |on |as |using |on a )?(?:the )?((?:am|pm)(?: or (?:am|pm))?|(?:12|24) hour(?: time| format| clock)?|military time|normal time|regular time))?(?: mean)?$/);
    if(!m){
      if(/\b(?:am or pm|pm or am|12 hour time|24 hour time)\b/.test(q))
        return time("Which time do you mean? Say the hour and minutes, for example, fifteen thirty.");
      return null;
    }
    let h=Number(m[1]);const mins=Number(m[2]||0),suffix=m[3],target=m[4]||"";
    if(h>23||mins>59||m[2]?.length===1||suffix&&(h<1||h>12))
      return time("That isn’t a valid clock time. Use 00:00 through 23:59, or an hour from 1 to 12 with AM or PM.");
    if(suffix)h=h%12+(suffix==="pm"?12:0);
    const {full,twelve}=display(h,mins);
    const spoken=(h%12||12)+(mins?mins<10?" oh "+mins:" "+mins:"")+(h>=12?" P M":" A M");
    const military=(h<10?"zero ":"")+h+(mins?mins<10?" oh "+mins:" "+mins:" hundred");
    if(suffix&&/^(am|pm)$/.test(target)&&target!==suffix)return time("Those are two different times. Which one do you mean?");
    if(!suffix&&h>=1&&h<=12&&!/^0/.test(m[1])){
      const other=display(h%12+12,mins),early=display(h%12,mins);
      return time("On a 24-hour clock, "+full+" is "+twelve+". The other possibility is "+(h===12?early.twelve:other.twelve)+", written "+(h===12?early.full:other.full)+".",
        {speech:"On a twenty four hour clock, that’s "+spoken+". "+(h===12?"The midnight hour starts at zero hundred.":"For P M, the hour would be "+(h+12)+".")});
    }
    return time(suffix?twelve+" is "+full+" on a 24-hour clock.":full+" is "+twelve+".",{speech:suffix?military+" on the twenty four hour clock.":"That’s "+spoken+"."});
  }
  function finance(q){
    const money=answer=>reply("Profit check",answer,{privateTurn:true});
    const revenue=/\b(?:revenue|earned|sales income|took in)\b/.test(q)||/\bmade\b/.test(q)&&/\bprofit\b/.test(q);
    if(!revenue||!/\d/.test(q)||!/\b(?:profit|spent|costs?|expenses?|left|loss)\b/.test(q))return null;
    if(/\b(?:visitors|conversions?|units?|orders?|margin|markup|roas|per|each|fixed|forecast)\b/.test(q)&&!/\bspent\b/.test(q))return null;
    const signs=new Set(q.match(/[€$£]/g));
    if(signs.size>1)return money("Those are different currencies. Give both totals in one currency.");
    const ask=()=>money("What are the total revenue and total costs for the same period, in one currency?");
    const s=q.replace(/^(?:what(?:'s| is| was) (?:my |the )?(?:net )?profit (?:if |when )?|if )/,"")
      .replace(/ (?:what(?:'s| is| was) (?:my |the )?(?:net )?(?:profit|loss)|how much (?:is left|did i make))$/,"")
      .replace(/([€$£]) +/g,"$1").replace(/, /g," ");
    const a="(?:(?:my |our )?(?:total )?(?:sales income|revenue)(?: was| is| of)? "+amount+"|(?:(?:i|we) )?(?:made|earned|took in|had) "+amount+"(?: (?:in )?revenue)?)";
    const b="(?:(?:(?:my |our |the )?(?:total )?(?:expenses?|costs?)(?: were| are| was| is| of)?|(?:(?:i|we) )?spent) "+amount+"(?: (?:in )?(?:total|costs|expenses))?)";
    const m=s.match(new RegExp("^"+a+" (?:and |minus |with )?"+b+"$"))||s.match(new RegExp("^"+b+" (?:and |with )?"+a+"$"));
    if(!m){
      if(/\binventory\b/.test(s))return money("Inventory purchases affect cash. For profit, how much did the items actually sold cost, and what were your other expenses?");
      if(!/\b(?:spent|expenses?|costs?)\b/.test(s))return money("I have revenue. What were the total costs for that same period?");
      return ask();
    }
    const values=m.slice(1).filter(Boolean);
    if(values.length!==2)return ask();
    const cents=x=>{const [w,f=""]=x.replace(/[€$£]/,"").split(/[.,]/);return Number(w)*100+Number(f.padEnd(2,"0"));};
    const [income,cost]=(/\b(?:spent|costs?|expenses?)\b/.test(s.split(/\d/)[0])?values.reverse():values).map(cents);
    const net=income-cost,unit=[...signs][0]||"";
    if(!Number.isSafeInteger(net)||net+cost!==income)return ask();
    const fmt=n=>unit+(Math.abs(n)/100).toFixed(n%100?2:0);
    return money((net<0?"Loss of ":net>0?"Profit of ":"Break-even at ")+fmt(net)+". Revenue "+fmt(income)+" minus costs "+fmt(cost)+", assuming these are all costs for the same period.");
  }
  function solve(raw,previous=false){
    if(typeof raw!=="string"||raw.length>320)return null;
    const q=SpokenRequest.clean(raw.replace(/[.?!;]+(?=\s)/g," ")).replace(/^(?:i was wondering |could you tell me |tell me |do you know |can you tell me )/,"");
    if(SpokenRequest.risky(q)||/\b(?:save|remind|message|send|post|transfer|delete|pay|buy|schedule|alarm|order|install|call|book)\b/.test(q))return null;
    const t=clock(q.replace(/^is (\d{1,2}(?::\d\d)?) a (?:valid )?time$/,"$1"),previous&&/^(?:and|what about|how about|i meant) \d/.test(q));
    if(t)return t;
    const f=finance(q);if(f)return f;
    const duration=q.match(/^(?:how many |convert |what is )?(seconds?|minutes?|hours?|days?|weeks?) (?:are (?:there )?)?in (\d{1,6}) (seconds?|minutes?|hours?|days?|weeks?)$/);
    if(duration){
      const seconds={second:1,minute:60,hour:3600,day:86400,week:604800};
      return reply("Duration",Number((Number(duration[2])*seconds[duration[3].replace(/s$/,"")]/seconds[duration[1].replace(/s$/,"")]).toPrecision(10))+" "+duration[1]+".");
    }
    const packs=q.match(/^how many (packs?|boxes|bags|cases) of (\d{1,7}) (?:do i need|are needed) for (\d{1,7})(?: [a-z]+)?$/);
    if(packs){
      const size=+packs[2],items=+packs[3];
      if(!size)return reply("Capacity","How many fit in one pack? It has to be more than zero.");
      const n=Math.ceil(items/size);
      return reply("Capacity",n+" "+packs[1]+". That covers "+items+" items with "+(n*size-items)+" spare spaces.");
    }
    const change=q.match(/^(?:my |the )?(?:sales|revenue|price) (fell|dropped|grew|rose) by (\d{1,3})% (?:and then |and |then )(fell|dropped|grew|rose) by (\d{1,3})%(?: is it the same| what is the change)?$/);
    if(change){
      const base=(word,n)=>100+(/^(?:fell|dropped)$/.test(word)?-n:+n);
      const x=base(change[1],change[2]),y=base(change[3],change[4]);
      if(x<0||y<0)return reply("Percentage change","A drop over 100% requires more context.");
      const delta=(x*y-10000)/100;
      return reply("Percentage change",(delta===0?"Unchanged":Math.abs(delta)+"% "+(delta<0?"lower":"higher"))+". Starting at 100, you would end at "+(x*y/100)+".");
    }
    const math=q.replace(/^how much as /,"how much is ");
    if(/^(?:(?:calculate|how much is|what is|what's) )?\d+(?:\.\d+)?%? (?:plus|minus|times|multiplied by|divided by|of|off) \d+(?:\.\d+)?$/.test(math)){
      const answer=Quantities.solve(math,{});
      if(answer?.answer&&!answer.unknown)return {...answer,subject:"Local calculation"};
    }
    return null;
  }
  function supported(q){
    return /\b(packs?|batches|bundles?|boxes|bags|cartons?|containers?|groups?|sets?|crates?|cases?|per|each|fits?|capacity|hold|holds)\b/i.test(q);
  }
  const financial=s=>/[€$£]|\b(?:income|spent|sales|costs?|revenue|profits?|expenses?|dollars?|euros?|fees?|cash|budget|prices?)\b/i.test(s);
  return {solve,clock,supported,financial};
})();
