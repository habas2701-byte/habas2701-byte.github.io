/* Normalization and conversation context shared by dictation and the orb.
   No eval, navigation, persistence, button emulation or network access. */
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
      .replace(/^(?:(?:well|uh|um|erm|okay|ok|so|alright|actually|please|quick question) )+/,"")
      .replace(/^(?:hey |hi |hello )?(?:auron|aaron|orion|oran|aura|jarvis|genesis)\b[ ]*/,"")
      .replace(/^hey (?=(?:please|can you|would you|could you|i |what |how |tell me|help me|plan |check ))/,"")
      .replace(/^(?:(?:hey|um|uh|erm|please|could you|can you|would you|will you|i need you to|i'd like you to|i would like you to|just|maybe|kindly|quickly|go ahead and) )+/,"")
      .replace(/(?: for me| please| real quick| thanks| thank you| if you can| if you would)+$/,"")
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
    const alt=words[0].alternate;
    const critical=s=>s.split(" ").filter(word=>small.includes(word)||tens.includes(word)||
      /^(hundred|thousand|million|point|percent|euros?|dollars?|pounds?|minus|plus|times|divided|multiplied|off|before|after|not|no|never|stop|cancel|without|.*n't|minutes?|hours?|days?)$/.test(word)).join(" ");
    const factual=s=>/^(?:who|where|when|how old|how much|how many|what time)\b/.test(clean(s));
    const conflict=!!alt&&(critical(text)!==critical(alt)||risky(text)!==risky(alt)||
      (factual(text)||factual(alt))&&clean(text)!==clean(alt)||
      /\b(?:am|pm|o'clock|noon|midnight|percent|revenue|spent|costs?)\b/.test(text+" "+alt)&&clean(text)!==clean(alt));
    // Never auto-rewrite a person's name, an amount or a disallowed action.
    // Restrict wake-like repairs to read-only, local clock questions.
    const local=text.match(/^(?:hearing|hey (?:run|our own|or on|erin|ron)|hey) (what time is it(?: now)?|what is the time|what day is it)$/);
    if(local&&(!alt||alt.endsWith(local[1]))&&words.slice(-local[1].split(" ").length).every(w=>w.conf>=.78))
      return {text:local[1],review:false,original:text};
    const unclear=/^(?:he was|here is|no old is|who was it)\s+[a-z]+ [a-z]+$/.test(text)||
      /^(?:his|is) .+\brpm$/.test(text)||/\bfree (?:and|in) (?:am|pm)\b/.test(text)||
      /\b(?:a more pm|know em rpm)\b/.test(text);
    return {text,review:unclear||weak||average<.74||text.length>500||conflict,...(conflict?{alternate:alt}:{})};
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
    if(/^(?:what time it is(?: right now)?|what's the time now|what time is it right now|do you know (?:the time|what time it is)|tell me the time)$/.test(q))return {kind:"time"};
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
  function saleChange(q){
    return q.replace(/^(?:and |now )?(?:what about|how about|make it|make that|try|what if (?:i |we )?(?:only )?sold) /,"what about ")
      .replace(/^(?:what if |what about )?(?:i |we )?(?:sell|sold) (?:only )?/,"sell ")
      .replace(/^(?:what about |sell )?(\d+) (?:of them|instead|items|shirts)$/,"what about $1")
      .replace(/ (?:instead|this time)$/,"");
  }
  function reminder(q,now){
    q=q.replace(/^remind me ((?:(?:today|tomorrow) )?at \d{1,2}(?:[: ]\d{1,2})? ?(?:am|pm)?(?: (?:today|tomorrow))?|in \d{1,4} (?:minutes?|hours?)) to (.+)$/,"remind me to $2 $1");
    const m=q.match(/^(?:set (?:up )?a reminder (?:for me )?(?:to )?|remind me (?:to )?)(.+)$/);
    if(!m)return null;
    const date=new Date(now),when=new Date(date);
    const relative=m[1].match(/^(.+?) in (\d{1,4}) (minutes?|hours?)$/);
    const at=m[1].match(/^(.+?) (today |tomorrow )?at (\d{1,2})(?:[: ](\d{1,2}))? ?(am|pm)?(?: (today|tomorrow))?$/);
    const missing={subject:"Reminders",answer:"What shall I remind you about, and when? Try “Remind me to call Sam in twenty minutes.”"};
    if(!relative&&!at)return missing;
    const what=(relative||at)[1].trim();
    if(what.length>180||!what)return missing;
    if(relative){
      if(!Number(relative[2]))return missing;
      when.setTime(date.getTime()+Number(relative[2])*(relative[3][0]==="h"?3600000:60000));
    }else{
      let h=Number(at[3]),min=Number(at[4]||0);
      if(h>23||min>59||at[5]&&(!h||h>12)||at[2]&&at[6])return missing;
      if(!at[5]&&h>=1&&h<=12)return {subject:"Reminders",answer:"Morning or evening? Say the whole reminder with AM or PM."};
      if(at[5])h=h%12+(at[5]==="pm"?12:0);
      if((at[2]||at[6]||"").trim()==="tomorrow")when.setDate(when.getDate()+1);
      when.setHours(h,min,0,0);
      if(when.getHours()!==h||when<=date)return missing;
    }
    const local=new Date(+when-when.getTimezoneOffset()*60000).toISOString().slice(0,16);
    return {subject:"Reminder draft",heading:what,answer:local.replace("T"," at ")+". Tap Save to keep this in Auron. Reminders appear while the app is open.",draft:{what,when:local,done:false}};
  }
  return {clean,transcript,task,stop,risky,reminder,saleChange};
})();
