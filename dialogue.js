/* Short-lived, local conversation. Never save a transcript or treat a
   speaker's interpretation of another person's feelings as a fact. */
function makeDialogue(now=Date.now){
  const frames=[];
  let active=null,language=false;
  const clear=()=>{frames.length=0;active=null;language=false;};
  const pause=()=>{active=null;};
  // A subject can be more specific than the kind of help it needs.
  const subjects=[
    ["interview","interview|sollicitatiegesprek","your interview","je sollicitatiegesprek"],
    ["talk","presentation|speech|presentatie|spreekbeurt","your presentation","je presentatie"],
    ["study","exams?|toets\\w*|tentamen|examens?|test","your exam at school","je toets op school"],
    ["study","school|studying|studies|studeren|grades?|cijfers?|huiswerk|homework|college|university","school","school"],
    ["launch","launch|launching|lancering","your launch","je lancering"],
    ["work","shops?|store|business|company|companies|customers?|clients?|orders?|sales?|winst|bedrijf|winkel|klanten|omzet","your business","je bedrijf"],
    ["job","work|job|boss|career|werk|baan|baas","work","je werk"],
    ["people","best friend|friend|vriend|vriendin","your friend","je vriend of vriendin"],
    ["people","friends|vrienden","your friends","je vrienden"],
    ...[["brother","broer"],["sister","zus"],["father","vader","dad"],["mother","moeder","mum|mom"],
      ["grandmother","oma","grandma|gran"],["grandfather","opa","grandpa"],["dog","hond"],["cat","kat"],
      ["parents","ouders"],["partner","partner"],["family","familie"],["boyfriend","vriendje"],["girlfriend","vriendinnetje"]]
      .map(([en,nl,alt])=>["people",[en,nl,alt].filter(Boolean).join("|"),"your "+en,"je "+nl]),
    ["people","relationship|relatie","your relationship","je relatie"],
    ["life","future|toekomst","the future","de toekomst"],
    ["life","money|geld|rent|bills","money","geld"]
  ].map(([kind,words,...label],id)=>({kind,id,label,re:new RegExp("\\b(?:"+words+")\\b","i")}));
  const general={id:-1,kind:"life",label:["how things are going","hoe het gaat"]};
  function subject(q){
    const hits=subjects.map(s=>[s,s.re.exec(q)]).filter(x=>x[1]).sort((a,b)=>a[1].index-b[1].index);
    const [s,m]=hits[0]||[];
    if(!s)return null;
    const field=q.slice(0,m.index).match(/\b(maths?|physics|history|biology|english|dutch|science|chemistry|wiskunde|natuurkunde|geschiedenis|biologie|engels|scheikunde) $/);
    if(field&&s.kind==="study")return {...s,label:["your "+field[1]+" exam at school","je toets voor "+field[1]+" op school"]};
    return s;
  }
  const vocab=[
    ["angry","angry|mad|furious|pissed off|boos|woedend","angry","boos"],
    ["frustrated","frustrated|annoyed|irritated|gefrustreerd|geïrriteerd","frustrated","gefrustreerd"],
    ["hurt","hurt|upset|crushed|gekwetst|van streek","hurt","gekwetst"],
    ["sad","sad|down|somber|verdrietig","sad","verdrietig"],
    ["lonely","lonely|alone|left out|isolated|eenzaam|alleen(?! (?:maar|luisteren|boos|blij|bang))|buitengesloten","lonely","eenzaam"],
    ["disappointed","disappointed|let down|teleurgesteld","disappointed","teleurgesteld"],
    ["scared","scared|terrified|afraid|bang","scared","bang"],
    ["worried","worried|anxious|nervous|uneasy|panicking|bezorgd|nerveus|zenuwachtig|ongerust","worried","bezorgd"],
    ["stress","stressed(?: out)?|overwhelmed|struggling|under pressure|gestrest|overweldigd|onder druk","under pressure","overweldigd"],
    ["tired","exhausted|tired|burnt out|burned out|drained|worn out|moe|uitgeput|opgebrand","exhausted","moe"],
    ["guilt","guilt[y]?|schuldgevoel|schuldig","guilty","schuldig"],
    ["shame","ashamed|embarrassed|beschaamd","embarrassed","beschaamd"],
    ["proud","proud|trots","proud","trots"],
    ["happy","happy|blij|glad|gelukkig","happy","blij"],
    ["excited","excited|enthusiastic|enthousiast","excited","enthousiast"],
    ["relief","relief|relieved|opgelucht|opluchting","relieved","opgelucht"]
  ].map(([key,words,...label])=>({key,label,re:new RegExp("^(?:"+words+")\\b")}));
  // Match affect in the speaker's own clauses. Negation lasts through
  // coordinated lists until a contrast or a fresh self-report.
  function reported(q,follow){
    const out=[];
    let own=follow,negative=false;
    for(let piece of q.replace(/\b(?:not only|niet alleen) /g,"").split(/(\b(?:but|yet|maar|and|or|en|of|just|because|omdat|though)\b|[,.;!?])/)){
      if(!piece.trim())continue;
      piece=piece.trim();
      if(/^(?:but|yet|maar|just|alleen|though)$/.test(piece)){negative=false;continue;}
      if(/^(?:and|or|en|of|,)$/.test(piece))continue;
      if(/^(?:because|omdat|[.;!?])$/.test(piece)){negative=own=false;continue;}
      const lead=piece.match(/(?:^| )(?:i'm|im|i am|i feel|i felt|i've been|i have been|i was|it makes me|it made me|i get|feeling|ik ben|ik voel me|ik voel mij|ik was|ik word|ik blijf|ik raak|ik werd)\s+/);
      if(lead){own=true;negative=false;piece=piece.slice(lead.index+lead[0].length);}
      if(/^ik maak me zorgen\b/.test(piece)){own=true;negative=false;piece="bezorgd";}
      if(!own)continue;
      piece=piece.replace(/^(?:(?:still|also|quite|a little|a bit|really|very|super|pretty|so|kind of|kinda|too|more|actually|both|zo|heel|erg|een beetje|ook|echt|nog|steeds|wel|allebei|best|me|feeling) )+/,"");
      if(/^(?:not|never|no longer|niet|geen)\b/.test(piece)){negative=true;continue;}
      const hit=vocab.find(x=>x.re.test(piece));
      if(!hit){if(!/^(?:me|myself|my |the |mij|mezelf|mijn )/.test(piece))own=false;continue;}
      if(!negative&&!out.includes(hit))out.push(hit);
    }
    return out.slice(-2);
  }
  const plans={
    study:[
      ["Try one exam question from memory. Mark the first place you get stuck.","Probeer één opgave uit je hoofd. Markeer waar je vastloopt."],
      ["Check just that step in your notes, then retry without looking.","Zoek die stap op in je aantekeningen en probeer het opnieuw zonder te kijken."]],
    work:[
      ["Compare visits, orders and refunds for two equal periods. Which changed first?","Vergelijk bezoekers, bestellingen en retouren over twee gelijke periodes. Wat veranderde eerst?"],
      ["If traffic held steady but orders fell, test checkout yourself before increasing ad spend.","Bleef het verkeer gelijk maar daalden de orders? Test dan eerst je kassa."]],
    job:[
      ["Pick one task with a real deadline and check what counts as finished.","Kies één taak met een deadline en ga na wanneer die af is."],
      ["If two deadlines clash, ask which one should come first.","Vraag bij twee botsende deadlines wat voorrang heeft."]],
    interview:[
      ["Choose one example of a problem you solved. Practise explaining what you did and what changed.","Kies één voorbeeld van een probleem dat je oploste. Vertel wat je deed en wat er veranderde."],
      ["Say it aloud once without notes. Keep the specific result.","Vertel het één keer zonder spiekbriefje. Noem het resultaat."]],
    talk:[
      ["Rehearse just the opening. Say the first sentence slowly, then pause.","Oefen alleen het begin. Zeg je eerste zin rustig en pauzeer even."],
      ["Try again with only three keywords in front of you.","Probeer het met slechts drie steekwoorden voor je."]],
    launch:[
      ["Walk through the launch as a customer. Where would you hesitate?","Doorloop de lancering als klant. Waar zou je twijfelen?"],
      ["Ask one person to try it without hints. Watch where they pause.","Laat iemand het zonder uitleg proberen en kijk waar diegene aarzelt."]],
    people:[
      ["Write one sentence about what you noticed and one about what you need. Keep it as a draft.","Schrijf op wat je zag en wat je nodig hebt. Bewaar het als concept."],
      ["Read it back. Could they hear it without having to defend themselves?","Lees het terug. Kan de ander dit horen zonder zich te hoeven verdedigen?"]],
    decision:[
      ["Which option would be easier to reverse if it went badly?","Welke keuze kun je het makkelijkst terugdraaien als het tegenvalt?"],
      ["Try a smaller version of that choice before committing.","Probeer eerst een kleine versie van die keuze."]],
    loss:[
      ["You don’t have to solve grief. If you want company, you could ask someone you trust to sit with you.","Je hoeft verdriet niet op te lossen. Je kunt iemand die je vertrouwt vragen even bij je te zitten."],
      ["A memory or a photo can be enough for today. There’s no timetable.","Een herinnering of foto kan genoeg zijn voor vandaag. Er is geen tijdschema."]],
    life:[
      ["Write down one thing you can influence today.","Schrijf één ding op waar je vandaag invloed op hebt."],
      ["Choose the smallest action you could take on it and leave the rest for later.","Kies de kleinste stap en laat de rest voor later."]]
  };

  function turn(raw){
    const q=raw.toLowerCase().trim().replace(/[’‘]/g,"'").replace(/\s+/g," ").replace(/[.!?]+$/,"").replace(/^(?:hey )?(?:auron|aaron)[, ]+/,"");
    const time=now();
    for(let i=frames.length-1;i>=0;i--)if(time-frames[i].time>900000||time<frames[i].time)frames.splice(i,1);
    if(!frames.includes(active))active=null;
    let f=active;
    const dutch=/\b(ik|ben|mijn|mezelf|voel|zorgen|wil|geen|luister|luisteren|vragen|het|over mijn|advies|nee|boos|toets|bezorgd|terug naar|verdrietig|alleen|nederlands|en dan|één stap|vragen|wees eerlijk|eerdere|verder met)\b/.test(q);
    const english=/\b(i|i'm|my|advice|listen|english|back to|what|just|how|you)\b/.test(q);
    const nl=/\bin english\b/.test(q)?false:dutch||(!english&&language);
    const pick=(en,nederlands)=>nl?nederlands:en;
    const label=x=>x.label[+nl];
    const reply=(answer,extra={})=>({answer,subject:pick("Conversation","Gesprek"),privateTurn:true,...extra});
    if(/^(?:drop (?:it|this)|forget (?:this|our) (?:conversation|chat)|clear conversation|let's move on|start over|laat maar|ander onderwerp|vergeet dit gesprek)$/.test(q)){
      clear();return reply(pick("Okay. I’ve cleared this conversation.","Ik heb dit gesprek gewist."),{cleared:true,pause:true});
    }
    if(/\b(?:i (?:want to|might|am going to|plan to|will|intend to) (?:kill myself|hurt myself|end my life|die)|i'm (?:going to kill myself|suicidal|not safe|thinking (?:of|about) (?:suicide|killing myself|ending my life|hurting myself))|i (?:don't want to live|can't keep myself safe|don't want to be here anymore)|ik wil (?:dood|mezelf pijn doen|zelfmoord plegen|niet meer leven)|ik ben niet veilig)\b/.test(q)){
      pause();
      return reply(pick("I’m glad you told me. Are you in immediate danger or have you already hurt yourself? If so, contact local emergency services now. Move away from anything you could use to hurt yourself and ask someone you trust to stay with you.","Fijn dat je dit vertelt. Ben je nu in gevaar of heb je jezelf al pijn gedaan? Bel dan direct de hulpdiensten. Ga weg bij dingen waarmee je jezelf kunt verwonden en vraag iemand die je vertrouwt bij je te blijven."),{pause:true});
    }
    const skip=()=>{pause();return null;};
    if(!q||q.length>800||/^(?:(?:please|can you|could you|will you) )?(?:search|research|look up|find|calculate|open|order|buy|sell|schedule|remind|message|email|call|send|post|set|write|draft|learn|teach|run|format|show me|what time|who (?:is|was)|zoek|bereken|herinner|stuur|bel|wie is)\b/.test(q)||
       /^(?:i (?:need|want|have) to|ik wil|ik moet) (?:send|open|calculate|search|pay|buy|plan|research|bereken|zoek)\b/.test(q))return skip();
    function focus(s){
      f={s,time,feel:[],mode:"ask",quiet:false,step:0,turns:0};
    }
    function say(answer,controls=true){
      language=nl;
      if(f){
        const i=frames.findIndex(x=>x===f||x.s.id===f.s.id);
        if(i>=0)frames.splice(i,1);
        frames.push(f);if(frames.length>4)frames.shift();
        active=f;f.time=time;f.turns++;f.last=answer;
      }
      return reply(answer,{nl,mode:controls&&!f?.quiet?f?.mode:null,pause:!!f?.quiet});
    }
    function reflect(line,question=""){
      if(f.quiet||f.mode==="listen"){
        const wait=f.turns%2?pick("Take your time. I’m listening.","Neem je tijd. Ik luister."):pick("I’m listening.","Ik luister.");
        return say([line,wait].filter(Boolean).join(" "));
      }
      return say([line,question].filter(Boolean).join(" "));
    }
    function recap(){
      const feelings=f.feel.map(label).join(pick(" and "," en "));
      const topic=f.options?f.options.join(pick(" or "," of ")):label(f.s);
      const event=f.event==="effort"?pick(" You studied hard and the result hurt."," Je hebt hard geleerd en de uitslag deed pijn."):
        f.event==="silence"?pick(" You haven’t heard back."," Je hebt nog geen antwoord."):
        f.event==="loss"?pick(" You spoke about a loss."," Je vertelde over een verlies."):"";
      return pick("We were talking about "+topic+"."+event+(feelings?" You said you felt "+feelings+".":""),
        "We hadden het over "+topic+"."+event+(feelings?" Je voelde je "+feelings+".":""));
    }
    function advise(minutes=0){
      const kind=f.event==="loss"?"loss":f.s.kind;
      f.mode="plan";f.quiet=false;
      if(minutes)f.step=0;
      const idea=plans[kind][f.step];
      if(!idea)return say(pick("Where did you get stuck when you tried that?","Waar liep je vast toen je dat probeerde?"),false);
      f.step++;
      const part=idea[+nl];
      return say(!minutes?part:pick("For the next "+minutes+" minutes, "+part[0].toLowerCase()+part.slice(1),"Neem "+minutes+" minuten. "+part));
    }
    if(/^(?:back to|let's return to|can we go back to|about|terug naar|verder met) /.test(q)&&q.length<80){
      const dest=subject(q);
      const target=dest?frames.findLast(x=>x.s.id===dest.id)||frames.findLast(x=>x.s.kind===dest.kind&&dest.kind==="study"):
        /previous|before|earlier|daarnet|vorige/.test(q)?frames.findLast(x=>x!==active):null;
      if(!target)return skip();
      f=target;return say(recap());
    }
    if(/^(?:can we talk|can we chat|can you listen|can i (?:talk to you|tell you something)|i need (?:someone )?to talk|let's talk|kunnen we (?:even )?praten|mag ik iets vertellen)$/.test(q)){
      focus(general);return say(pick("I’m here. What’s on your mind?","Ik ben er. Wat houdt je bezig?"));
    }
    if(f&&/^(?:can we (?:talk|speak) in |kunnen we in het |in |switch to |spreek )?(?:english|nederlands)(?: praten| please| alsjeblieft)?$/.test(q))
      return say(pick("Of course. We can continue in English. ","Natuurlijk. We gaan verder in het Nederlands. ")+recap());
    if(f&&/^(?:sum (?:that|it) up|what (?:did you (?:hear|understand)|were we talking about|do you remember|was i saying)|recap (?:our|this) conversation|wat (?:heb je begrepen|zei ik)|vat (?:het|dat) samen)$/.test(q))return say(recap());
    if(f&&/^(?:repeat(?: that)?|say (?:that|it) again|what did you say|herhaal dat)$/.test(q))return say(f.last);
    if(f&&/^(?:you misunderstood|you got it wrong|that's not (?:it|what i meant)|no that's wrong|je begrijpt me niet|dat klopt niet)$/.test(q)){
      f.fix=true;return say(pick("I got that wrong. What should I change?","Ik zat ernaast. Wat begreep ik verkeerd?"),false);
    }
    const repair=!!f&&(f.fix||/^(?:no[, ]|actually[, ]|i meant |i mean |nee[, ]|ik bedoel )/.test(q));
    const content=repair?q.replace(/^.*\b(?:i meant|i mean|ik bedoel)\s+/,"").replace(/\b(?:not|niet) (?:my |mijn )?\w+\b/g,""):q;
    const topic=/\b(?:didn't work|doesn't work|won't work|did not work|hard work|to work on)\b/.test(content)?null:subject(content);
    const quiet=/\b(?:no (?:more )?questions|without (?:asking )?(?:any )?questions|don't ask(?: me)?(?: any)? questions|geen vragen|zonder vragen)\b/.test(q);
    const listen=quiet||/\b(?:just listen|no advice|don't (?:give me advice|(?:want|need) (?:any )?advice|try to fix (?:it|this))|(?:need|want) (?:to vent|(?:you|someone) to (?:just )?listen)|can i vent|alleen luisteren|geen advies|mijn hart luchten)\b/.test(q)||/^(?:listen|luister|vent|i need to be heard)$/.test(q);
    // A direct return to support can resume a single paused subject.
    // A generic "next" after a task always belongs to that task.
    if(!f&&frames.length===1&&/^(?:give me advice|geef me advies)$/.test(q))f=frames[0];
    const help=/\b(?:what (?:should|can|do) i do(?: now| next)?|give me (?:some )?advice|help me (?:plan|fix it)|wat moet ik doen|geef me advies)\b/.test(q)||/^(?:a plan|one (?:small )?step|advice|how do i start|what next|and then|next step|advies|één stap|en dan|then what|i (?:already )?tried that|that didn't work(?: either)?)$/.test(q);
    if(f&&!listen&&/^(?:i (?:only )?have|i've got|ik heb) (?:maar )?([1-9]\d?) (?:minutes?|minuten)$/.test(q))return advise(+q.match(/\d+/)[0]);
    if(f&&!listen&&help&&!topic&&!reported(q,false).length)return advise();
    if(f&&/^(?:ask me (?:something|a question)|questions are (?:fine|okay)|stel (?:maar )?een vraag)$/.test(q)){
      f.quiet=false;f.mode="ask";return say(pick("What’s been the hardest part to put into words?","Wat vind je het lastigst om onder woorden te brengen?"));
    }
    const position=/^(?:(?:the|het|de) )?(?:first(?: one)?|former|eerste)$/.test(q)?0:/^(?:(?:the|het|de) )?(?:second(?: one)?|latter|tweede)$/.test(q)?1:-1;
    if(f?.options&&position>=0){
      f.choice=f.options[position];return reflect(pick("You’re leaning toward “"+f.choice+"”.","Je neigt naar “"+f.choice+"”."),pick("What would you give up by choosing that?","Wat zou je daarvoor laten?"));
    }
    if(f?.options&&/\b(regret|spijt)\b/.test(q))return reflect(pick("If you regret "+(f.choice?"“"+f.choice+"”":"the decision")+", it matters how reversible it is.","Bij spijt maakt het uit of je nog terug kunt."),pick("What could you undo tomorrow?","Wat kun je morgen nog terugdraaien?"));
    const choice=q.match(/^(?:i'm torn between|i can't (?:choose|decide) between|ik twijfel tussen) (.{2,55}?) (?:and|or|en|of) (.{2,55})$/);
    if(choice){
      focus({id:-2,kind:"decision",label:["your choice","je keuze"]});f.options=choice.slice(1);
      return reflect(pick("You’re weighing “"+choice[1]+"” against “"+choice[2]+"”.","Je twijfelt tussen “"+choice[1]+"” en “"+choice[2]+"”."),pick("Which way are you leaning, even slightly?","Waar neig je een beetje naar?"));
    }
    if(f?.feel.length===2){
      const i=position>=0?position:f.feel.findIndex(m=>m.re.test(q.replace(/^(?:the |de |het )/,""))&&q.split(" ").length<=2);
      if(i>=0){
        f.feel=[f.feel[i]];
        return reflect(pick("Let’s stay with feeling "+label(f.feel[0])+".","Je voelt je dus vooral "+label(f.feel[0])+"."),pick("What brought that up?","Waardoor kwam dat op?"));
      }
    }

    const own=/^(?:(?:well|actually|honestly|today|right now|no|sorry|but|and|maar|nee|eigenlijk|because|omdat|lately|sometimes|soms|de laatste tijd)[, ]+)*(?:i\b|im |we |my |ik |mijn |het gaat |feeling )/.test(q);
    const feelings=own||repair||f?reported(q,!!f&&/^(?:not |niet |just |vooral |but |maar |(?:really )?\w+$)/.test(q)):[];
    if(f&&!feelings.length&&f.feel.length&&/\b(?:i'm not|i am not|i don't feel|ik ben niet|ik voel me niet|no,? not|nee,? niet)\b/.test(q)){
      const after=q.split(/(?:i'm not|i am not|i don't feel|ik ben niet|ik voel me niet|no,? not|nee,? niet) /).pop().replace(/^(?:(?:really|so|very|that|meer|meer zo|zo|echt) )+/,"");
      const left=f.feel.filter(x=>!x.re.test(after));
      if(left.length!==f.feel.length){
        f.feel=left;return reflect(pick("Thanks for correcting me. I’ll drop that description.","Dank je voor de correctie. Ik laat die omschrijving los."),pick("How would you put it?","Hoe zou jij het omschrijven?"));
      }
    }
    const claim=/\b(?:i(?:'m| am) (?:a failure|useless|worthless|a loser|stupid)|i (?:always fail|never get anything right|can't (?:do|get) anything right)|ik ben (?:waardeloos|dom|een mislukkeling)|ik faal altijd)\b/.test(q);
    if(claim&&/^(?:do you think|denk je)/.test(q)){
      if(!f)focus(general);
      return reflect(pick("No. That label doesn’t tell us what happened or what you can learn.","Nee. Dat etiket zegt niets over wat er is gebeurd of wat je kunt leren."),pick("What made you ask?","Hoe kom je bij die vraag?"));
    }
    const honest=/^(?:be honest(?: with me)?|give me a reality check|challenge me|am i wrong|wees eerlijk|heb ik ongelijk)$/.test(q);
    const grief=topic?.kind==="people"&&/\b(?:my|mijn)\b/.test(q)&&!/\b(?:if|didn't|hasn't|almost|nearly|not|niet|bijna|als)\b/.test(q)&&
      (/\b(?:passed away|died|overleden|gestorven)\b/.test(q)||/^i (?:just )?lost my (?:grandma|grandmother|grandpa|grandfather|mum|mom|mother|dad|father|brother|sister)\b/.test(q));
    const win=/^(?:i|we) (?:just |finally )*(?:did it|made it|won|got the job|passed(?: my| the)? (?:test|exam)|made (?:my|our) first sale|got (?:my|our) first (?:order|customer))$/.test(q)||/^ik ben (?:eindelijk )?geslaagd$/.test(q);
    const effort=/\b(?:studied|revised|worked|practiced|practised|geleerd|gestudeerd|geoefend)\b/.test(q);
    const failure=/\b(?:failed|flunked|mislukt|gezakt|didn't pass|didn't get the job|got rejected|lost my job|afgewezen)\b/.test(q)&&!/\b(?:not|never|didn't fail|niet|if)\b/.test(q);
    const excluded=/\b(?:didn't invite me|left me out|wasn't invited|niet uitgenodigd|buitengesloten)\b/.test(q);
    const silence=/\b(?:hasn't replied|didn't reply|isn't answering|left me on read|ignored me|won't talk to me|reageert niet|negeert me)\b/.test(q);
    const other=topic?.kind==="people"&&/\b(?:is|seems|looks|lijkt) (?:really |very |so |zo |erg )?(?:angry|mad|upset|annoyed|boos|sad|verdrietig|worried|nervous|bang|stressed|gestrest)\b/.test(q);
    const rough=/\b(?:rough|bad|hard|awful|terrible|tough|zware|slechte) (?:day|week|time|dag)\b/.test(q);
    const talking=!!f&&/^(?:it's (?:about|my)|it is about|het gaat om|over |my |mijn )/.test(q)&&topic&&!/\b(?:sales are|schedule|reminder|balance|revenue|price|orders are|agenda|rooster)\b/.test(q);
    const conflict=/\b(?:had (?:a|an|another) (?:fight|argument|row)|argued|fell out|ruzie (?:met|gehad))\b/.test(q);
    const overload=/\b(?:too (?:much|many)|too little time|can't keep up|falling behind|te veel|te weinig tijd|loop achter)\b/.test(q);
    const prediction=/^(?:what if |wat als |(?:because |omdat )?(?:i'm going to disappoint|i know i'll fail|i'll never|ik ga falen|ik stel iedereen teleur))/.test(q);
    if(prediction&&f&&!f.options&&!/\d|\b(?:sell|price|orders?|profit|buy|cost|revenue|omzet|winst|verkoop)\b/.test(q)){
      f.event="prediction";
      return reflect(pick("That’s one possible outcome, but it hasn’t happened yet.","Dat is een mogelijkheid. Het is nog niet gebeurd."),pick("What makes that outcome seem likely to you?","Wat maakt dat je dit verwacht?"));
    }
    const disconnected=/\b(?:(?:nobody|no one) (?:likes|loves|cares about|understands|wants) me|i have no friends|niemand (?:begrijpt me|geeft om me)|ik heb geen vrienden)\b/.test(q);
    const looping=/\b(?:can't stop (?:thinking|worrying)|keep (?:thinking|replaying|worrying)|won't leave my mind|blijf (?:denken|piekeren)|kan niet stoppen met piekeren)\b/.test(q);
    const unsure=/\b(?:(?:i feel|i am|i'm) (?:a bit |a little |really |kind of )?(?:off|weird|lost|empty|numb|not myself)|i'm not (?:okay|ok|doing well)|i can't put my finger on it|ik (?:zit niet lekker in mijn vel|voel me (?:leeg|raar|niet goed)))\b/.test(q);
    const fearOfFailure=/\b(?:i (?:won't pass|might fail|will fail)|i'm going to fail|i'll (?:fail|mess up)|ik (?:ga zakken|ga falen|het niet ga halen))\b/.test(q);
    const event=grief?"loss":excluded?"excluded":silence?"silence":other?"other":conflict?"conflict":overload?"overload":failure&&effort?"effort":failure?"failure":win?"win":rough?"rough":disconnected?"alone":looping?"loop":unsure?"unclear":fearOfFailure?"prediction":null;
    if((own||f||listen||grief||excluded||disconnected)&&(feelings.length||claim||event||listen||repair&&topic||talking)){
      if(!f)focus(topic||general);
      else if(repair&&topic&&topic.id!==f.s.id){
        frames.splice(frames.indexOf(f),1);
        const old=f;
        focus(topic);f.mode=old.mode==="plan"?"ask":old.mode;f.quiet=old.quiet;f.feel=old.feel;
      }else if(topic&&topic.id!==f.s.id){
        if(f.s===general&&(talking||f.mode==="listen"||f.turns===1&&!f.feel.length))f.s=topic;
        else focus(topic);
      }
      if(listen){f.mode="listen";f.quiet||=quiet;}
      if(repair){f.fix=false;f.claim=false;f.step=0;f.event=null;}
      if(claim)f.claim=true;
      if(event&&(!["loop","unclear","rough"].includes(event)||!f.event))f.event=event;
      const previous=f.feel.at(-1);
      if(feelings.length||event==="win"||grief)f.feel=feelings;
      const name=label(f.s),intro=repair?pick("I misunderstood. ","Ik begreep je verkeerd. "):"";
      if(grief)return reflect(pick("I’m so sorry for your loss. We can talk about "+name+" at your pace.","Wat verdrietig. Gecondoleerd met het verlies van "+name+"."),pick("Would you like to tell me about them?","Wil je iets over diegene vertellen?"));
      if(claim)return reflect(pick("One setback can’t tell you what you’re worth.","Eén tegenslag zegt niet wie je bent."),pick("What actually happened, before you drew that conclusion?","Wat ging er precies mis?"));
      if(help&&!listen)return advise();
      if(feelings.length===2){
        const [a,b]=feelings.map(label);
        return reflect(intro+pick("Both can be true. You can feel "+a+" and "+b+" at the same time.","Je kunt je tegelijk "+a+" en "+b+" voelen."),pick("Which feeling is stronger right now?","Welk gevoel overheerst nu?"));
      }
      if(event==="effort")return reflect(pick("You put in the work and still didn’t get the result you wanted. That stings.","Je hebt hard geleerd en het lukte toch niet. Dat komt hard aan."),pick("Was there a part you thought you knew?","Was er iets waarvan je dacht dat je het begreep?"));
      if(fearOfFailure)return reflect(pick("You’re picturing "+(topic?name:"this")+" going badly. That fear isn’t a result.","Je ziet het al misgaan. Die angst is nog geen uitslag."),pick("Is there a specific part you feel unprepared for?","Is er een onderdeel waar je je nog niet klaar voor voelt?"));
      if(disconnected)return reflect(pick("That sounds lonely. I don’t know what other people feel, but I hear how much this hurts.","Dat klinkt eenzaam. Ik weet niet wat anderen voelen, maar ik hoor hoeveel pijn dit doet."),pick("Was there a moment when you felt especially alone?","Wanneer voelde je je het meest alleen?"));
      if(looping)return reflect(pick("It’s hard to get a break when the same thought keeps coming back.","Het is vermoeiend als dezelfde gedachte terug blijft komen."),pick("Is it something that happened or something you’re afraid will happen?","Gaat het over iets wat al gebeurd is, of iets waar je bang voor bent?"));
      if(unsure)return reflect(pick("It’s okay if you can’t put a name to it.","Je hoeft er nog geen woord voor te hebben."),pick("When did you first notice something felt different?","Wanneer merkte je voor het eerst dat het anders voelde?"));
      if(event==="conflict")return reflect(pick("An argument with "+name+" can linger.","Ruzie met "+name+" kan blijven knagen."),pick("What part of it keeps playing back?","Wat blijft er door je hoofd gaan?"));
      if(event==="overload")return reflect(pick("It sounds like more than you can comfortably fit in.","Het klinkt alsof er meer is dan je aankunt."),pick("Is it the amount, the deadline, or both?","Is het de hoeveelheid, de tijdsdruk of allebei?"));
      if(excluded)return reflect(pick("Being left out can really hurt.","Het kan echt pijn doen als je niet wordt uitgenodigd."),pick("How did you find out?","Hoe kwam je erachter?"));
      if(silence)return reflect(pick("You’re waiting for a reply. Silence alone doesn’t tell us why.","Je wacht op antwoord. Uit stilte alleen weten we nog niet waarom."),pick("Is this unusual for "+name+"?","Is dat ongewoon voor "+name+"?"));
      if(other&&!feelings.length)return reflect(pick("I wouldn’t assume how "+name+" feels yet.","Ik weet niet wat "+name+" voelt."),pick("What did they say or do?","Wat zei of deed diegene?"));
      if(win&&!feelings.length)return reflect(/first sale/.test(q)?pick("Your first sale! Someone chose to pay for what you made.","Je eerste verkoop! Iemand wilde betalen voor wat je maakte."):pick("You did it. Well done.","Het is je gelukt. Goed gedaan."),pick("What part are you proudest of?","Waar ben je het meest trots op?"));
      if(feelings.length){
        const a=label(feelings[0]),key=feelings[0].key;
        const same=f.s!==general;
        const line=previous===feelings[0]&&!repair?
          pick("That feeling is still there.","Dat gevoel is er nog."):
          f.event==="win"&&!win?pick("You can feel "+a+" even after a win.","Ook na goed nieuws kun je je "+a+" voelen."):
          key==="tired"&&f.s.kind==="study"?pick("It’s hard to focus on "+name+" when you’re exhausted.","Het is lastig om je op "+name+" te richten als je moe bent."):
          key==="worried"&&same?pick("It sounds like "+name+" is on your mind.","Je maakt je zorgen over "+name+"."):
          key==="stress"&&same?pick("It sounds like "+name+" is asking a lot of you.","Het klinkt alsof "+name+" veel van je vraagt."):
          pick("You’re feeling "+a+(same?" about "+name:"")+".","Je voelt je "+a+(same?" als het over "+name+" gaat":"")+".");
        const questions={
          angry:["What crossed a line for you?","Wat ging er voor jou te ver?"],
          frustrated:["What keeps getting in the way?","Wat zit er steeds in de weg?"],
          lonely:["Who do you wish you could talk to right now?","Met wie zou je nu graag praten?"],
          disappointed:["What were you hoping would happen?","Waar had je op gehoopt?"],
          scared:["What are you afraid might happen?","Waar ben je bang voor?"],
          worried:["What keeps coming back to mind?","Waar blijf je aan denken?"],
          stress:["Would you like to talk it through or pick one small step?","Wil je erover praten of één kleine stap kiezen?"],
          tired:["What could wait until tomorrow?","Wat kan wachten tot morgen?"],
          guilt:["What do you wish you’d done differently?","Wat had je anders willen doen?"],
          proud:["What took the most work?","Wat kostte de meeste moeite?"],
          happy:["What made it special?","Wat maakte het bijzonder?"],
          excited:["What are you most looking forward to?","Waar kijk je het meest naar uit?"],
          relief:["What can you finally let go of?","Wat kun je nu loslaten?"]
        };
        const question=previous===feelings[0]&&!repair?
          pick("Has anything made it even a little easier?","Is er iets dat een beetje helpt?"):
          pick(...(questions[key]||["What part has stayed with you?","Wat is je bijgebleven?"]));
        return reflect(intro+line,question);
      }
      if(failure||rough)return reflect(pick("That sounds like a hard one.","Dat klinkt zwaar."),pick("What hit you hardest?","Wat raakte je het meest?"));
      if(repair||talking)return reflect(intro+pick("It’s about "+name+".","Het gaat over "+name+"."),pick("What happened?","Wat is er gebeurd?"));
      return reflect("");
    }
    if(!f)return skip();
    if(honest){
      if(f.claim||f.event==="failure"||f.event==="effort")
        return say(pick("My honest take? The result tells you something about one attempt. It can’t establish that you’ll always fail. Which part went wrong?","Eerlijk? De uitslag zegt iets over één poging. Die bewijst niet dat je altijd zult falen. Wat ging er mis?"));
      if(f.event==="silence"||f.event==="other")return say(pick("We know what happened, but we’re guessing at their motive. What else could explain it?","We weten wat er gebeurde. De reden is nog een aanname. Wat kan er ook spelen?"));
      return say(pick("I’d need the conclusion you want me to check. What do you think "+label(f.s)+" means for you?","Welke conclusie over "+label(f.s)+" wil je dat ik toets?"));
    }
    if(f.s.kind==="people"&&/^(?:what (?:can|should|do) i say|help me (?:reply|respond)|wat (?:kan|moet) ik zeggen)/.test(q)){
      return say(f.event==="silence"?pick("You could say “Hey, I haven’t heard back. Is everything okay between us?”","Je zou kunnen zeggen “Hé, ik heb nog niets gehoord. Is alles goed tussen ons?”"):
        pick("A possible opening is “Hey, I’d like to understand what happened. Can we talk?”","Misschien kun je beginnen met “Hé, ik wil graag begrijpen wat er gebeurde. Kunnen we praten?”"),false);
    }
    if(f.event==="loss"&&/^(?:i miss|ik mis|she |he |ze |hij )/.test(q))
      return reflect(pick("It makes sense to miss "+label(f.s)+".","Het is begrijpelijk dat je "+label(f.s)+" mist."),pick("Is there a memory that keeps coming back?","Is er een herinnering die steeds terugkomt?"));
    if(/^(?:i don't know (?:how|what) (?:i |to )?feel|i feel numb|ik weet niet wat ik voel)$/.test(q))
      return reflect(pick("You don’t have to name the feeling right now.","Je hoeft er nu geen woord voor te hebben."),pick("Would it be easier to tell me what happened?","Is het makkelijker om te vertellen wat er gebeurde?"));
    if(/^(?:i don't know(?: where to start)?|idk|ik weet het niet|ik weet niet waar ik moet beginnen)$/.test(q))
      return reflect(pick("We can start anywhere.","We kunnen klein beginnen."),pick("What’s one moment from today that’s still on your mind?","Welk moment van vandaag houdt je nog bezig?"));
    if(/^(?:thanks|thank you|thanks for listening|dank je|bedankt)$/.test(q))return say(pick("You’re welcome. We can leave it there if you like.","Graag gedaan. We kunnen het hier even bij laten."),false);
    if(effort&&own)return reflect(pick("You put real effort into "+label(f.s)+".","Je hebt er hard voor gewerkt."),pick("What happened after that?","Wat gebeurde er daarna?"));
    if(/^(?:he|she|they|my friend|hij|zij|ze) (?:called me|said|told me|zei|noemde me)\b/.test(q))
      return reflect(pick("Their words seem to have stayed with you.","Die woorden zijn je bijgebleven."),pick("What did you want them to understand?","Wat wilde je dat diegene begreep?"));
    if(/^(?:because |omdat |the (?:amount|deadline)|de (?:hoeveelheid|tijdsdruk)|that's (?:why|the thing)|dat is het juist|what bothers me is |the hardest part is |it's mostly |het is vooral )/.test(q))
      return reflect(pick("That helps me understand what’s going on with "+label(f.s)+".","Ik begrijp nu beter wat er speelt rond "+label(f.s)+"."),pick("What would you most like to change?","Wat zou je het liefst veranderen?"));
    if(f.mode==="listen"&&!raw.includes("?")&&/^(?:i |i'm |it |they |she |he |my |because |ik |het |ze |hij |mijn |omdat )/.test(q)&&!/\b(?:search|research|send|calculate|open|remind|schedule|bereken|zoek|herinner)\b/.test(q))
      return say(f.turns%2?pick("Go on. I’m listening.","Vertel maar. Ik luister."):pick("Take your time. You don’t have to explain it perfectly.","Neem je tijd. Je hoeft het niet perfect uit te leggen."));
    return skip();
  }
  return {turn,clear,pause};
}
