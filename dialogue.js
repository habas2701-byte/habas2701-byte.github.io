/* Short-lived dialogue frames. Keep topic and intent, never a transcript or
   inferred diagnosis. Only explicit statements of feelings enter a frame. */
function makeDialogue(now=Date.now){
  const frames=[];
  const topics=[
    ["study",/\b(exam\w*|school|test|stud(y|ying)|homework|grades?|cijfers?|toets\w*|huiswerk|studeren)\b/],
    ["work",/\b(shop|business|sales|store|orders?|clients?|customers?|launch|profit|winkel|bedrijf|klanten|omzet|winst)\b/],
    ["people",/\b(friend\w*|relationship|parents?|partner|family|vriend\w*|ouders|relatie|familie)\b/]
  ];
  const feelings=[
    ["bad",/\b(sad|lonely|down|disappointed|hurt|verdrietig|eenzaam|teleurgesteld|somber)\b/],
    ["frustrated",/\b(frustrated|angry|annoyed|mad|boos|gefrustreerd|geirriteerd)\b/],
    ["stress",/\b(worried|anxious|scared|nervous|stressed|overwhelmed|afraid|panicking|zorgen|bang|nerveus|gestrest|overweldigd)\b/],
    ["tired",/\b(exhausted|tired|burnt out|burned out|drained|moe|uitgeput)\b/],
    ["good",/\b(happy|proud|excited|relieved|blij|trots|opgelucht)\b/]
  ];
  const clear=()=>{frames.length=0;};
  function turn(raw){
    const q=raw.toLowerCase().trim().replace(/[’]/g,"'").replace(/[.!?]+$/,"").replace(/^(?:hey )?auron[, ]+/,"");
    const time=now();
    for(let i=frames.length-1;i>=0;i--)if(time-frames[i].time>15*60000)frames.splice(i,1);
    let f=frames.at(-1);
    const reply=answer=>({answer,subject:"Conversation"});
    if(/^(?:drop (?:it|this)|forget this conversation|let's move on|laat maar|ander onderwerp)$/.test(q)){
      clear();return reply("Okay. What’s on your mind now?");
    }
    const topic=topics.find(([,r])=>r.test(q))?.[0];
    const back=/^(?:back to|let's return to|about|terug naar) (?:my |the |mijn )?/.test(q)&&q.length<60;
    if(back&&topic){
      const idx=frames.findLastIndex(x=>x.topic===topic);
      if(idx<0)return null;
      f=frames.splice(idx,1)[0];frames.push(f);f.time=now();
      return reply(f.nl?"We hadden het over "+f.subject+". Wil je verder praten of iets proberen?":"We were talking about "+f.subject+". Do you want to keep talking or try a next step?");
    }
    const myself=/^(?:(?:well|actually|honestly|today|right now|no|sorry)[, ]+)*(?:i(?:'m| am| feel| failed| lost| just| can't| think| have| got| was| don't)|im |my |ik |mijn |het gaat )/.test(q);
    const nl=/\b(ik|ben|mijn|me|voel|zorgen|wil)\b/.test(q)&&/\b(ik|mijn|ben|zorgen|voel)\b/.test(q);
    const explicit=q.replace(/\b(?:not|no longer|niet meer|niet|never) (?:really |so |very |zo |erg )?(?:burnt out|burned out|\w+)\b/g,"");
    const emotion=feelings.filter(([,r])=>r.test(explicit)).map(([k])=>k);
    if(/^(?:my|mijn) /.test(q)&&!/\b(?:i feel|i'm|i am|ik voel|ik ben)\b/.test(q))return null;
    const globalClaim=/\b(?:i(?:'m| am) (?:a failure|useless|worthless)|i (?:always fail|never get anything right)|ik ben waardeloos|ik faal altijd)\b/.test(q);
    const repair=!!f&&/^(?:no[, ]|actually|i meant|that's wrong|nee[, ]|ik bedoel)/.test(q);
    const lost=!!topic&&/\b(failed|flunked|lost|mislukt|gezakt|verloren)\b/.test(q);
    if((myself||repair)&&(emotion.length||globalClaim||lost||repair&&topic)){
      const subject=topic||(repair||globalClaim||f?.mode==="listen"?f?.topic:null)||"life";
      const names={study:["school","school"],work:["your business","je bedrijf"],people:["someone close to you","iemand die dichtbij je staat"],life:["how you’re feeling","hoe je je voelt"]};
      const useNL=nl||repair&&f?.nl;
      const e=emotion[0]||(repair?f.emotion:"bad");
      const keepListening=f?.mode==="listen"&&f.topic===subject;
      if(repair)frames.pop();
      f={topic:subject,subject:names[subject][+!!useNL],mode:"ask",nl:useNL,time:now(),emotion:e,step:0};
      frames.push(f);if(frames.length>4)frames.shift();
      const mixed=emotion.includes("good")&&emotion.length>1;
      const lines={
        good:["That sounds worth celebrating. What part are you happiest about?","Wat fijn. Waar ben je het meest blij mee?"],
        bad:["I’m sorry this hurts. What part is weighing on you most?","Wat naar. Wat raakt je het meest?"],
        stress:["It sounds like a lot to carry. Would it help to talk it through or pick one small step?","Dat klinkt als veel tegelijk. Wil je erover praten of één kleine stap kiezen?"],
        frustrated:["What happened that made you feel that way? I can listen before we work on a fix.","Wat maakte je zo boos? Ik kan eerst luisteren."],
        tired:["How much really needs to happen today, and what could wait?","Wat moet echt vandaag en wat kan wachten?"]
      };
      if(keepListening||/\b(?:just listen|no advice|alleen luisteren|geen advies)\b/.test(q))f.mode="listen";
      if(globalClaim)return reply(useNL?"Eén tegenslag zegt niet wie je bent. Wat ging er precies mis?":"One setback can’t tell you what you’re worth. What actually happened, before you drew that conclusion?");
      if(mixed)return reply(useNL?"Je kunt er tegelijk blij mee zijn en ertegen opzien. Welk gevoel wil je eerst bespreken?":"Both feelings can be real at once. Which one would you like to unpack first?");
      if(/\b(?:what should i do|give me advice|wat moet ik doen)\b/.test(q))return advise(f);
      const intro=repair?(useNL?"Ik begreep je verkeerd. ":"I misunderstood. "):"";
      const angle=topic&&e==="stress"?(useNL?"Je maakt je zorgen over "+f.subject+". ":"You’re worried about "+f.subject+". "):"";
      const line=f.mode==="listen"?(useNL?"Ik luister. Vertel verder.":"I’m listening. Take your time."):lines[e][+!!useNL];
      return reply(intro+angle+line);
    }
    if(!f)return null;
    const say=(en,nl)=>{f.time=now();return reply(f.nl?nl:en);};
    if(/^(?:no advice|just listen|listen|i (?:just )?want to vent|alleen luisteren|geen advies|luister)$/.test(q)){
      f.mode="listen";return say("I’ll listen. What happened?","Ik luister. Wat is er gebeurd?");
    }
    if(/^(?:what should i do|give me advice|help me plan|a plan|one (?:small )?step|advice|how do i start|what next|and then|next step|wat moet ik doen|advies|één stap|en dan)$/.test(q))return advise(f);
    if(/^(?:you misunderstood|that's not (?:it|what i meant)|no that's wrong|je begrijpt me niet)$/.test(q)){
      frames.pop();return say("I got that wrong. What should I change about how I understood it?","Ik zat ernaast. Wat begreep ik verkeerd?");
    }
    if(/^(?:i (?:only )?have|i've got|ik heb) (?:maar )?(\d{1,2}) (?:minutes?|minuten)$/.test(q)){
      const minutes=+q.match(/\d+/)[0];if(!minutes)return null;
      return advise(f,minutes);
    }
    if(f.mode==="listen"&&/^(?:i |it |they |my |because |ik |het |ze |mijn |omdat )/.test(q)&&!raw.includes("?")&&!/\b(?:want to|need to|research|search|open|calculate|show me|remind|schedule|predict|bereken|zoek|herinner)\b/.test(q)){
      const via=topic||f.topic;
      return say(via==="work"?"What did that mean for you personally?":via==="study"?"What happened after that at school?":"What would you like me to understand about that?","Wat zou je willen dat ik daarover begrijp?");
    }
    return null;
  }
  function advise(f,minutes){
    const ideas={
      study:[["Try one exam question from memory. Mark the first place you get stuck.","Probeer één opgave uit je hoofd. Markeer waar je vastloopt."],["Check just that step in your notes, then retry without looking.","Zoek die stap op en probeer het opnieuw zonder te kijken."]],
      work:[["Compare visits, orders and refunds for two equal periods. Which changed first?","Vergelijk bezoekers, orders en retouren over twee gelijke periodes. Wat veranderde eerst?"],["If traffic held steady but orders fell, test checkout yourself before increasing ad spend.","Bleef het verkeer gelijk maar daalden de orders? Test dan eerst je kassa."]],
      people:[["Write one sentence about what you noticed and one about what you need. Keep it as a draft.","Schrijf op wat je zag en wat je nodig hebt. Bewaar het als concept."],["Read it back. Could they hear it without having to defend themselves?","Lees het terug. Kan de ander dit horen zonder zich te hoeven verdedigen?"]],
      life:[["Write down the one thing you can influence today.","Schrijf één ding op waar je vandaag invloed op hebt."],["Choose the smallest action you could take on it and leave the rest for later.","Kies de kleinste stap en laat de rest voor later."]]
    };
    f.mode="plan";f.time=now();
    if(minutes)f.step=0;
    const step=ideas[f.topic][f.step++];
    if(!step)return {subject:"Conversation",answer:f.nl?"Wat kwam eruit?":"What did you find when you tried that?"};
    const prefix=minutes?(f.nl?"Gebruik "+minutes+" minuten. ":"For the next "+minutes+" minutes, "):"";
    return {subject:"Conversation",answer:prefix+(minutes&&!f.nl?step[0][0].toLowerCase()+step[0].slice(1):step[+!!f.nl])};
  }
  return {turn,clear};
}
