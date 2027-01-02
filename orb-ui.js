/* One active branch. Speech decoding and decisions run locally. Only public
   search terms leave the orb for automatic web lookups. */
const Orbit=(()=>{
  const tasks=makeOrbTasks({Core,Ledger,Mind,Planner,Lab,Deliberate});
  const voices=makeOrbVoice({Acoustic,Echo,phrases:tasks.phrases,intent:tasks.intent,store:()=>localStorage});
  const dictation=makeSpeechEngine(offlineSpeechPack);
  const wake=makeWakeLinks(window);
  const prefsKey="auron.english.preferences.v1";
  let directTurn=false,resumeDirect=false,missedAt=0,pendingMath=null;
  let settingsVoice,followTimer,remaining=0,previous=null,conversation={},lastAnswer="",stepIndex=0;
  const wording=SpokenRequest;
  function preferences(){
    if(settingsVoice)return settingsVoice;
    try{
      const saved=JSON.parse(localStorage.getItem(prefsKey));
      if(saved&&["english","shortcuts","type"].includes(saved.mode))
        return settingsVoice={mode:saved.mode,follow:saved.follow===true,orb:saved.orb===true,
          direct:saved.mode==="english"&&saved.direct===true,directSearch:saved.direct===true&&saved.directSearch===true};
    }catch{}
    return {mode:"new",follow:true,orb:true};
  }
  function savePrefs(pref){
    settingsVoice=pref;
    try{localStorage.setItem(prefsKey,JSON.stringify(pref));}
    catch{toast("Voice settings will last until you close Auron.");}
  }
  function clearVoice(){
    cognition.clear();discovery.clear();
    strategies.clear();
    tutor323.clear();
    transfer322.clear();
    background?.clear();
    methods.clear();
    study.clear();
    stopAudio();wake.revoke();voices.clear();settingsVoice=null;localStorage.removeItem(prefsKey);
    dictation.erase().catch(()=>{});
    replyVoice.erase().catch(()=>{});
  }
  const input=$("#query"),form=$("#command"),mic=$("#mic"),send=$("#send"),orb=$("#orb");
  const controls=$("#shortcuts"),map=$("#map");
  const recent=[];
  const dialogue=makeDialogue();
  const evolution=evolutionDevice(()=>persistent?localStorage:null);
  const learner318=makeAutodidact318(()=>persistent?localStorage:null);
  const strategies=Strategy325.device(()=>persistent?localStorage:null);
  const cognition=Cognition327.device(()=>persistent?localStorage:null);
  const discovery=Discovery331.device(()=>persistent?localStorage:null,Core);
  const search328=Unified328.activate(strategies,cognition,discovery);
  const transfer322=transferDevice322(()=>persistent?localStorage:null,Date.now,measure322,search328);
  const tutor323=exampleTutor323(()=>persistent?localStorage:null,wording.clean);
  const reasoning=Unified328.create({dialogue,tutor:tutor323,transfer:transfer322,procedures:learner318,
    search:search328,methods:()=>methods,study:()=>study});
  function examplesPanel(draft=""){
    tutor323.reset();stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Examples");
    examplesBranch323(body,tutor323,persistent&&!study.status().paused,examplesPanel,talkReply,draft);
  }
  function transferPanel(example=false,draft=""){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Transfer lab");
    if(persistent&&!study.status().paused)strategies.advance(crypto.getRandomValues(new Uint32Array(1))[0]);
    transferBranch322(body,transfer322,persistent&&!study.status().paused,transferPanel,example,draft);
  }
  function learnPanel(goal,draft=""){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Learning lab");
    button(body,"Examples",examplesPanel,"flow-link");
    button(body,"Transfer lab",()=>transferPanel(),"flow-link");
    const enabled=persistent&&!study.status().paused;
    if(enabled&&goal==="train"){
      try{learner318.advance(crypto.getRandomValues(new Uint32Array(1))[0],true);goal="latest";}
      catch{toast("I couldn’t save this round. Check storage before retrying.");}
    }
    learningBranch318(body,learner318,enabled,learnPanel,goal,draft);
  }
  const venture=ventureDevice(()=>persistent?localStorage:null,()=>date());
  function venturePanel(draft=""){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Business lab");
    ventureBranch(body,venture,venturePanel,term=>{
      if(!term||!OrbWeb.permitted(term)||!webOn()){toast("Use a public topic and enable web search.");return;}
      const q="deep research "+term,request=OrbWeb.request(q);
      if(!request){toast("Try a shorter public topic.");return;}
      webReply(q,false,{...request,market:true},true);
    },typeof draft==="string"?draft:"");
  }
  function rememberTurn(question,answer){
    recent.push({question:question.slice(0,200),answer:answer.slice(0,300)});
    if(recent.length>3)recent.shift();
  }
  let more,branch,body,line,cueTimer,closeTask=null,lastSale=null,lastRequest="",continuing=false;
  const clearTopic=()=>{
    clearTimeout(cueTimer);closeTask?.();closeTask=null;
    if(body.contains(workspace)){
      workspace.hidden=true;home.append(workspace);
      label(orb,document.body.classList.contains("idle")?"Open Auron controls":"Hide Auron controls");
    }
    home.classList.remove("tool-active","finding");
    home.classList.remove("flow-open","flow-setup","flow-hear","flow-cue","wake-guide");
    branch.hidden=true;body.replaceChildren();
  };
  function label(button,name){
    button.setAttribute("aria-label",name);button.title=name;
    return button;
  }
  function toggleMenu(on){
    controls.hidden=!on;home.classList.toggle("picking",on);
    more.setAttribute("aria-expanded",String(on));
    if(on){
      if(recorder||home.classList.contains("flow-setup"))clearTopic();
      stopAudio();input.blur();controls.scrollTop=0;controls.querySelector("button")?.focus({preventScroll:true});
    }
  }
  function quiet(){
    map.hidden=true;home.classList.remove("exploring");
  }
  function reset(idle=false){
    if(!more)return;
    reasoning.reset();lastClock=0;pendingMath=null;missedAt=0;
    directTurn=false;resumeDirect=false;
    if(idle&&location.hash==="#iphone-actions")window.history.replaceState(null,"",location.pathname);
    needsTarget=false;watchStep=null;lastWeb=null;
    clearTimeout(followTimer);remaining=0;
    if(idle){
      tutor323.reset();
      dialogue.clear();
      recent.length=0;previous=null;conversation={};lastAnswer="";stepIndex=0;
    }
    orb.removeAttribute("title");
    clearTopic();toggleMenu(false);quiet();
    lastSale=null;lastRequest="";continuing=false;home.classList.remove("flow","capture");
    orb.removeAttribute("aria-describedby");
  }
  function buttons(){
    const typing=!!input.value.trim();
    send.hidden=!typing;mic.hidden=typing;
    mic.replaceChildren(icon("mic"));
    label(mic,preferences().mode==="shortcuts"?"Speak a shortcut":"Talk to Auron");
    input.placeholder=continuing?"Ask a follow-up…":"Ask Auron…";
  }
  function open(listen=true){
    home.classList.add("flow");quiet();toggleMenu(false);clearTopic();buttons();
    if(listen)try{
      const pref=preferences();
      if(pref.direct)talk(false,null,false,true);
      else if(pref.mode==="english"&&pref.orb)talk();
      else if((pref.mode==="new"||pref.mode==="shortcuts")&&voices.auto())listenOnce();
      else if(pref.mode==="new")voiceOptions();
    }catch(e){issue(e);}
  }
  function panel(mode,subject){
    clearTopic();quiet();toggleMenu(false);
    home.classList.add("flow",mode);
    branch.hidden=false;
    const topic=add(body,"div",subject,"flow-topic");topic.id="flow-name";
    orb.setAttribute("aria-describedby","flow-name");
    body.scrollTop=0;
    for(const node of [line,body]){
      for(const effect of node.getAnimations?.()||[])effect.cancel();
    }
    // Remount the small SVG to replay the stroke once per actual transition.
    const fresh=line.cloneNode(true);line.replaceWith(fresh);line=fresh;
    return topic;
  }
  // Park the original form intact between turns. Keeping its DOM nodes
  // preserves file controls, validation and the conversation's Details view.
  function mount(){
    input.value="";input.blur();buttons();
    panel("flow-setup","Auron");
    home.classList.add("tool-active");
    body.append(workspace);workspace.hidden=false;
    label(orb,"Collapse this branch");
    body.scrollTop=0;
  }
  function issue(error){
    if(document.hidden)return;
    panel("flow-open","Voice");
    add(body,"h2","Let’s try again");
    add(body,"p",error.message||"Try a shorter phrase.");
    button(body,"Voice shortcuts",()=>training(),"flow-link");
    buttons();
  }
  const actions={
    plan:["See the schedule",r=>dayPlan(r.minutes||60)],
    reminders:["Manage reminders",()=>alfred()],
    goals:["Add a goal",()=>memory("","",{kind:"Goal"})],
    profit:["Profit Engine",r=>profitEngine("",r.totals?.[0]?.code||state.book.currency,r.month||"")],
    war:["Open War Room",()=>war()],
    calculation:["Show the math",(r,q)=>calculate(q,r.sale)],
    hunt:["Opportunity Hunter",()=>hunterView()],
    evidence:["Review evidence",r=>research(r.topic)],
    market:["Review search",r=>deepResearch(r.topic,"market")],
    research:["Review search",r=>deepResearch(r.topic,"study")],
    launch:["Review as a goal",r=>reviewBlueprint(r.trial)],
    notes:["See memories",r=>memory("",r.topic)],
    library:["Open library",()=>library()]
  };
  function say(text,play,follow=false,question=""){
    clearTimeout(followTimer);
    if(recorder)recorder();
    const wasPlaying=!!speech;
    speak(text,play,question);
    if(wasPlaying||!speech)return;
    const node=speech,ended=node.onended,continuous=directTurn&&preferences().direct;
    play.replaceChildren(icon("stop"));label(play,"Stop speech");
    play.classList.add("is-playing");
    node.onended=()=>{
      const finished=speech===node&&node.completed;
      ended?.call(node);
      if(!play.isConnected)return;
      play.replaceChildren(icon("sound"));play.classList.remove("is-playing");label(play,"Read aloud");
      if(!finished&&!speech&&!recorder&&canListen()&&!document.hidden&&play.isConnected){
        play.classList.add("flow-link");play.textContent="Retry audio";
      }
      if(follow&&finished&&(continuous||remaining>0&&preferences().follow))followTimer=setTimeout(()=>{
        if(play.isConnected&&!speech&&!recorder&&canListen()&&!input.value&&controls.hidden&&document.activeElement!==input)
          if(!continuous||directTurn&&preferences().direct)talk(true,null,false,continuous);
      },380);
    };
  }
  function run(task,q,spoken=false,explanation=""){
    stopAudio();
    if(task.kind!=="recap")continuing=false;
    const stamp=nowLocal();
    const r=tasks.run(task,state,stamp.slice(0,10),stamp,recent);
    if(task.kind!=="recap"){previous=r;stepIndex=0;conversation={};}
    if(explanation)r.text=explanation;
    lastRequest=!spoken&&q.length<=160&&tasks.intent(q)?q:"";
    if(task.kind!=="recap"){
      lastSale=r.sale||null;
      rememberTurn(q,r.title+". "+r.text);
    }
    input.blur();input.value="";buttons();panel("flow-open",r.subject);
    const message=add(body,"div","","flow-answer");
    message.setAttribute("role","status");
    add(message,"h2",r.title);
    add(message,"p",r.text);
    const next=grid(body,"flow-actions");
    const text=r.title+". "+r.text;
    const play=label(button(next,"",()=>say(text,play,spoken==="english"&&play.textContent==="Retry audio",q),"flow-speak","sound"),"Read aloud");
    if(r.sale)button(next,"Review offer",()=>submit("review this offer"),"flow-link");
    if(r.link){
      const [name,open]=actions[r.link];
      if(r.steps?.length&&["launch","plan"].includes(r.link)){
        const detail=add(body,"div","","flow-plan");detail.hidden=true;detail.id="flow-plan";
        const caption=r.trial?"See three-day plan":"See schedule";
        const reveal=button(next,caption,()=>{
          detail.hidden=!detail.hidden;
          reveal.textContent=detail.hidden?caption:"Hide steps";
          reveal.setAttribute("aria-expanded",String(!detail.hidden));
          if(!detail.hidden)body.scrollTop=Math.max(0,next.offsetTop-8);
          else body.scrollTop=0;
        },"flow-link");
        reveal.setAttribute("aria-expanded","false");reveal.setAttribute("aria-controls",detail.id);
        for(const step of r.steps)add(detail,"p",step.label+" · "+step.minutes+" min");
        if(r.trial)add(detail,"p","Ask “"+r.trial.pitch+"”");
        button(detail,name,()=>open(r,q),"flow-link");
      }else button(next,name,()=>open(r,q),"flow-link");
    }

    lastAnswer=text;
    if(spoken==="english")heardText(q,text,play);
    else if(spoken)try{say(text,play,false,q);}catch{toast("Tap the speaker to hear my answer.");}
  }
  // The full conversation stays mounted for context, sources and review.
  // Carry on talking at the orb without surfacing every secondary control.
  function converseAtOrb(q){
    // Give direct arithmetic and linked quantity questions the same
    // read-only interpretation as speech. Keep legacy action routes typed.
    if(!continuing&&/\d/.test(q)&&!wording.risky(wording.clean(q))){
      const reply=reasoning.reason(wording.clean(q),state,conversation,date());
      if(reply?.answer&&!reply.unknown&&(reply.label==="Local calculation"||reply.label==="Your sources")){
        conversation=reply;talkReply(q,{subject:reply.label,answer:reply.answer,heading:reply.heading},false);return;
      }
    }
    ask(q,continuing);
    if(workspace.hidden||!workspace.classList.contains("chat"))return;
    const reply=chatContext;
    if(typeof reply.answer!=="string"||!reply.answer.trim()||reply.blocked)return;
    workspace.hidden=true;home.classList.remove("focused");home.classList.add("flow");
    if(reply.unknown&&publicAnswer(q,false))return;
    continuing=true;input.value="";buttons();label(orb,"Hide Auron controls");
    lastAnswer=reply.answer;
    rememberTurn(q,reply.answer);
    const section=detectSubject(q)||(!/\b(?:genesis|core|soul|v?\d+\.\d+)\b/i.test(reply.label||"")&&reply.label)||"Auron";
    panel("flow-open",section);
    const answer=add(body,"div","","flow-answer");answer.setAttribute("role","status");
    if(reply.heading&&reply.heading!==reply.answer)add(answer,"h2",reply.heading);
    add(answer,"p",reply.answer,"flow-reply");
    const bar=grid(body,"flow-actions");
    const play=label(button(bar,"",()=>say(reply.answer,play,false,q),"flow-speak","sound"),"Read aloud");
    button(bar,"Details",()=>{
      stopAudio();reset();mount();
      label(orb,"Collapse this branch");workspace.scrollTop=0;
      view.querySelector("h1")?.focus({preventScroll:true});
    },"flow-link");
  }
  function submit(raw){
    const q=raw.trim();if(!q)return;
    stopAudio();toggleMenu(false);pendingMath=null;
    if(!workspace.hidden)clearTopic();
    directTurn=false;
    if(/^(?:just talk|hands[ -]?free|open mic)$/i.test(q)){input.value="";directSettings();return;}
    try{
      if(assisted(q))return;
      const learned=taught(q)||state.teaching.some(x=>Neural.clean(x.phrase)===Neural.clean(q));
      if(!learned){
        if(publicAnswer(q,false,true))return;
        if(/^(?:voice|microphone|talk to me|offline voice)$/i.test(q)){
          input.value="";input.blur();buttons();voiceOptions();return;
        }
        if(/^(?:voice shortcuts|train voice|teach a phrase)$/i.test(q)){
          input.value="";input.blur();buttons();training();return;
        }
        const normalized=wording.clean(q);
        const task=tasks.intent(q)||wording.task(normalized,tasks,previous);
        if(task){run(task,q);return;}
        if(lastSale){
          const adjusted=Dialogue.adjust(lastSale,wording.saleChange(normalized));
          if(adjusted?.sale){run({kind:"sale",sale:adjusted.sale},q,false,adjusted.sale===lastSale?adjusted.answer:"");return;}
        }
        const draft=wording.reminder(normalized,nowLocal());
        if(draft){talkReply(q,draft,false);return;}
      }
      previous=null;conversation={};lastAnswer="";
      clearTopic();quiet();input.blur();
      if(learned){ask(q);return;}
      if(/^(?:explore|browse|show) (?:topics|subjects|branches)$/i.test(q)){input.value="";buttons();explore();return;}
      converseAtOrb(q);
    }catch(error){report(error);}
  }
  function editing(){
    if(!workspace.hidden)return;
    clearTimeout(followTimer);
    stopAudio();quiet();toggleMenu(false);clearTopic();buttons();
    const q=input.value.trim();
    if(!q)return;
    cueTimer=setTimeout(()=>{
      if(input.value.trim()!==q||!workspace.hidden||!controls.hidden||!home.classList.contains("flow"))return;
      let task;
      try{task=tasks.intent(q);}catch{return;}
      const topic=task?tasks.names[task.kind]:detectSubject(q);
      if(topic)panel("flow-cue",topic);
    },350);
  }
  function capture({ready,done,fail}){
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){
      fail(Error("Microphone access is unavailable here. You can type below."));return;
    }
    let context;
    try{context=audioDevice();}catch(e){fail(e);return;}
    const cancel=()=>{
      stop();
      if(recorder===cancel)recorder=null;
      home.classList.remove("capture");
      $("#aura").style.removeProperty("--input-level");buttons();
    };
    const stop=captureOrbPhrase({
      device:navigator.mediaDevices,context,segment:Echo.segment,
      visible:()=>!document.hidden&&workspace.hidden&&home.classList.contains("flow"),
      level:x=>$("#aura").style.setProperty("--input-level",x.toFixed(2)),
      ready(){home.classList.add("capture");ready();},
      done(row){cancel();try{done(row);}catch(e){fail(e);}},
      fail(e){cancel();fail(e);}
    });
    recorder=cancel;label(mic,"Stop listening");mic.replaceChildren(icon("stop"));
  }
  function listenOnce(){
    if(recorder){stopAudio();clearTopic();return;}
    stopAudio();input.blur();quiet();
    const rows=voices.read();
    if(!rows.length){training();return;}
    panel("flow-hear","Microphone");
    const stateLabel=add(body,"h2","Starting…");stateLabel.setAttribute("role","status");
    add(body,"p",rows[0].query?"Say your saved phrase.":"Try “"+tasks.phrases[rows[0].command]+"”");
    capture({
      ready:()=>{stateLabel.textContent="Listening…";},
      done:row=>{
        const match=voices.match(row);
        if(!match){issue(Error("No clear match. Say a phrase you taught me or type your question."));return;}
        const {task,query}=voices.resolve(match);
        run(task,query,true);
      },fail:issue
    });
  }
  function canListen(){
    return !document.hidden&&workspace.hidden&&home.classList.contains("flow")&&!document.body.classList.contains("idle");
  }
  function speakPrompt(container,text,follow=false){
    if(document.hidden||!canListen())return;
    const play=label(button(container,"",()=>say(text,play,follow),"flow-speak","sound"),"Read prompt aloud");
    try{say(text,play,follow);}catch{toast("Tap the speaker to hear the question.");}
  }
  function reviewHeard(q,reason,prompt){
    panel("flow-open","Check what I heard");
    add(body,"h2","Did I hear you right?");
    add(body,"p",reason||"I’m unsure about a word. Correct the text below or try speaking again.");
    const bar=grid(body,"flow-actions");
    button(bar,"Try again",()=>{input.value="";buttons();talk(false,null,false,directTurn&&preferences().direct);},"flow-link");
    // A repeat is a fresh utterance. Never run or publish rejected words.
    if(directTurn&&preferences().direct&&!wording.risky(wording.clean(q))){
      button(body,"“"+q+"”",()=>{stopForAction();input.value=q.slice(0,800);input.focus();editing();},"flow-heard");
      input.value="";buttons();
      const clock=/\b(?:am or pm|a more pm|hundred .{0,8}rpm)\b/.test(q);
      speakPrompt(bar,humanLines[prompt]||(clock?humanLines.repeatTime:humanLines.repeatWords),true);
    }else{
      input.value=q.slice(0,800);buttons();
      speakPrompt(bar,humanLines[prompt]||humanLines.repeatWords);
    }
  }
  function heardText(q,text,play,follow=true){
    const transcript=button(body,"“"+q+"”",()=>{
      stopAudio();clearTimeout(followTimer);input.value=q;
      input.focus();editing();input.setSelectionRange(q.length,q.length);
    },"flow-heard");
    transcript.setAttribute("aria-label","Edit what I heard. "+q);
    try{say(text,play,follow,q);}catch{toast("Tap the speaker to hear my answer.");}
  }
  let needsTarget=false,watchStep=null;
  let lastClock=0;
  function assisted(q,spoken=false){
    const clockContext=lastClock>0&&Date.now()-lastClock<90000;
    lastClock=0;
    const verified=Foundation329.solve(q,clockContext);
    if(verified){
      lastWeb=null;previous=null;conversation={};continuing=false;lastSale=null;lastAnswer="";
      tutor323.reset();reasoning.reset();dialogue.pause();
      if(verified.subject==="Clock")lastClock=Date.now();
      talkReply(q,verified,spoken);
      return true;
    }
    const request=q.trim().replace(/^(?:hey )?(?:auron|aaron)[, ]+/i,"");
    const shortcut=request.toLowerCase().replace(/[.!?]+$/,"");
    const prediction=reasoning.prediction(request,()=>{
      const raw=persistent?localStorage.getItem("auron.skill.tables.v1"):"[]";
      if(raw?.length>720000)throw Error();
      return JSON.parse(raw||"[]");
    });
    if(prediction){
      lastWeb=null;previous=null;conversation={};continuing=false;lastSale=null;lastAnswer="";
      needsTarget=false;watchStep=null;
      talkReply(q,{subject:"Saved history",...prediction},spoken);return true;
    }
    const normalized331=wording.clean(request);
    const report331=/^what (?:did you learn|have you learned)(?: on your own)?$/.test(normalized331);
    const goal331=/^how many (?:units|items) .*profit at /.test(normalized331);
    if(report331||goal331){
      let reply;
      try{
        practice327();
        reply=report331?discovery.report():discovery.target(normalized331);
      }catch{reply={answer:"I couldn’t verify the local practice record. Check Autonomous cognition."};}
      if(reply){
        lastWeb=null;previous=null;conversation={};continuing=false;lastSale=null;lastAnswer="";
        tutor323.reset();reasoning.reset();dialogue.pause();
        talkReply(q,{subject:report331?"Independent learning":"Profit target",privateTurn:true,...reply},spoken);return true;
      }
    }
    if(/^(?:autonomous cognition|show (?:your )?practice|zelf leren)$/.test(shortcut)){
      cognitionPanel();return true;
    }
    if(/^(?:unified reasoning|independent learning|learn (?:on your own|from (?:my )?history)|zelfstandig leren)$/.test(shortcut)){
      skillPanel(false,"",true);return true;
    }
    const clock=shortcut.match(/^(?:when do (?:the )?clocks change|next clock change)(?: in ([a-z_/-]{1,60}))?$/);
    if(clock){
      const zone=({amsterdam:"Europe/Amsterdam",london:"Europe/London",paris:"Europe/Paris",tokyo:"Asia/Tokyo"})[clock[1]]||clock[1];
      let reply;
      try{reply=Independent326.clocks(zone);}
      catch{reply={answer:"I couldn’t read that time zone. Try Europe/Amsterdam."};}
      talkReply(q,{subject:"Next clock change",privateTurn:true,...reply},spoken);return true;
    }
    if(/^(?:(?:open|show|show me) (?:the )?)?(?:guide|command guide|commands|help|abilities|all abilities|domain expansion|explore subjects|what can you do|find a skill|find tools|skills)$/.test(shortcut)){
      find();return true;
    }
    const lookup=shortcut.match(/^(?:find (?:a )?(?:skill|tool)(?: for)?|search skills(?: for)?) (.+)$/);
    if(lookup){find(lookup[1]);return true;}
    if(/^(teach a skill|teach you a skill|learn from my examples|learn from my data|learn this|teach auron)$/.test(shortcut)){
      teach();return true;
    }
    if(/^(review this offer|stress test (?:it|this offer)|check this offer|review this estimate)$/.test(shortcut)){
      const r=lastSale?reasoning.review(lastSale):
        {subject:"Offer review",answer:"Give me an estimate first. Try “Sell 40 at €25, cost €10, fixed €100”.",privateTurn:true};
      talkReply(q,r,spoken);return true;
    }
    if(lastSale){
      const revised=Ultimate324.revise(lastSale,shortcut);
      if(revised){
        const answer=reasoning.review(revised);
        lastSale=revised;
        talkReply(q,answer,spoken);return true;
      }
    }
    if(lastSale&&/^(?:(?:and|what about|what is|what's|show) )?(?:(?:my|the|its) )?(?:gross margin|margin|markup)$/.test(shortcut)){
      const kind=shortcut.endsWith("markup")?"Markup":"Gross margin";
      const r=tutor323.turn(kind+" price "+lastSale.price/100+" cost "+lastSale.cost/100);
      if(r){tutor323.reset();talkReply(q,{...r,scenario:lastSale},spoken);return true;}
    }
    if(/^(?:examples|worked examples|learn by example|teach by example|example lab)[.!?]*$/i.test(request)){
      examplesPanel();return true;
    }
    const learn=shortcut;
    const localReply=reasoning.local(request,spoken?wording.clean(learn):learn);
    if(localReply){
      lastWeb=null;previous=null;conversation={};continuing=false;lastSale=null;lastAnswer="";
      needsTarget=false;watchStep=null;
      if(localReply.cleared)recent.length=0;
      talkReply(q,localReply,spoken);return true;
    }
    if(/^(?:transfer lab|transfer skills|learn from a table|transfer demo|try a quote)$/.test(learn)){
      transferPanel(/demo|quote/.test(learn));return true;
    }
    const skill=learn.match(/^use skill (.{1,31}?) with (.+)$/);
    if(skill){
      const values=skill[2].split(/\s*(?:,|\band\b)\s*/).map(s=>spoken?wording.clean(s):s);
      let r;
      try{
        r=values.every(v=>/^[+-]?\d+(?:\.\d+)?$/.test(v))?transfer322.use(skill[1],values.map(Number)):
          {answer:"Separate numbers with commas or the word and."};
      }catch{r={answer:"I couldn’t verify that skill. Open Transfer lab."};}
      talkReply(q,{subject:"Transfer lab",...r},spoken);return true;
    }
    if(/^(?:learning lab|autodidact|intelligence lab|procedure lab|leerlaboratorium|show your learned procedures)$/.test(learn)){
      learnPanel();return true;
    }
    if(/^(?:teach yourself (?:a new skill|something new)|learn something new|learn the next skill|leer iets nieuws)$/.test(learn)){
      learnPanel("train");return true;
    }
    if(/^(?:reasoning simulator|learn from a guide|learning history)$/.test(learn)){
      learnPanel(learn==="reasoning simulator"?"plan":learn==="learning history"?"log":"guide");return true;
    }
    const format=request.match(/^(?:format|write|show) (?:the )?(date|list) (.+?) in ([a-z ]+)[?.!]*$/i);
    if(format||/^(?:apply procedure|use procedure|run procedure|pas procedure toe)\b/i.test(request)){
      const m=request.match(/^(?:apply procedure|use procedure|run procedure|pas procedure toe) (.{2,31}?) (?:to|on|op) (.+)$/i);
      const locales={spanish:"es-ES",dutch:"nl-NL",french:"fr-FR",german:"de-DE",italian:"it-IT",japanese:"ja-JP",korean:"ko-KR","british english":"en-GB","american english":"en-US",swedish:"sv-SE",finnish:"fi-FI",danish:"da-DK","brazilian portuguese":"pt-BR"};
      const kind=format?.[1].toLowerCase(),lang=format?.[3].toLowerCase();
      const name=format?kind+" "+(Object.hasOwn(locales,lang)?locales[lang]:""):m?.[1];
      const value=kind==="list"?format[2].split(/\s*(?:,|\||\band\b)\s*/i).join("|"):format?.[2]||m?.[2];
      let r;
      if(format&&!Object.hasOwn(locales,lang))r={reason:"I don’t have that local format yet. Try Dutch, Spanish or French."};
      else if(format&&!Practice318.allowed(name,value))r={reason:kind==="list"?"Give three single words, separated by commas.":"Give a valid date like 2028-03-14."};
      else if(name)r=reasoning.procedure(name,value,persistent&&!study.status().paused,crypto.getRandomValues(new Uint32Array(1))[0]);
      else r={reason:"Try “Apply procedure label to Lake-7” after saving a label rule."};
      talkReply(q,{subject:r.acquired?"Learned now · 32 checks passed":"Learned procedure",answer:r.value??r.reason,method:r.rule,pause:true},spoken);return true;
    }
    const hunt=q.match(/^(?:hunt opportunities in|find opportunities (?:in|for)|research (?:the )?market for) (.+)$/i);
    if(hunt){
      const req=OrbWeb.request("deep research "+hunt[1]);
      if(!req||!OrbWeb.permitted(hunt[1]))talkReply(q,{subject:"Market",answer:"Use a short public market name without personal details."},spoken);
      else webReply(q,spoken,{...req,market:true},true);
      return true;
    }
    if(/^(?:business lab|venture lab|opportunity hunter|empire builder|capital allocator|market intelligence|financial guardian|autonomous operator|business council|shadow army|evolution engine|review my offers|bedrijfsanalyse)[.!?]*$/i.test(q)){
      venturePanel();return true;
    }
    if(/^(?:evolution lab|cognitive evolution|show (?:my |your )?experiments)[.!?]*$/i.test(q)){
      skillPanel(true);return true;
    }
    if(/^(?:skill lab|learn a (?:new )?skill|my learned skills|learn from examples|leer een vaardigheid)[.!?]*$/i.test(q)){
      skillPanel();return true;
    }
    const inferred=reasoning.answers(q,state.answers);
    if(inferred){lastWeb=null;talkReply(q,inferred,spoken);return true;}
    if(/^(?:iphone actions|auron actions|set up iphone actions)$/.test(PhoneActions.norm(q))){
      input.value="";wakeGuide("actions");return true;
    }
    const phone=PhoneActions.parse(q);
    const app=!phone&&AppSkills.parse(q);
    if(app){
      if(app.type==="help"){
        talkReply(q,{subject:"iPhone",answer:"Include the text after your command. Try “smart task, buy apples”.",pause:true},spoken);
        return true;
      }
      const needsPicker=["photo","share","mail","message","export","organize"].includes(app.type);
      talkReply(q,{subject:"iPhone",answer:needsPicker?"Review on your iPhone. You choose the app, file or recipient.":"Use your Auron Actions shortcut. It checks permitted sources on the phone and asks before saving.",phoneRequest:q,pause:true},spoken);
      return true;
    }
    if(phone&&phone.kind!=="remind"){
      talkReply(q,{subject:"iPhone",answer:phone.kind==="bridge"?"This needs the optional action in Shortcuts. Check setup before running.":"Run this on your iPhone with Auron Actions. Changes need your confirmation.",phoneRequest:q,pause:true},spoken);
      return true;
    }
    if(webFollow(q,spoken))return true;
    let r=reasoning.interpret(q,state,{today:date(),sale:lastSale,last:lastAnswer,previousQuestion:recent.at(-1)?.question,needsTarget,watchStep});
    if(phone?.kind==="remind"){
      if(!r)r={subject:"iPhone",answer:"Review this reminder on your iPhone.",pause:true};
      r.phoneRequest=q;
    }
    needsTarget=!!r?.needsTarget;
    watchStep=r?.rows?1:r?.watchStep??null;
    if(!r)return false;
    previous=null;conversation={};continuing=false;
    if(r.scenario)lastSale=r.scenario;
    else if(r.subject!=="Profit scenario")lastSale=null;
    talkReply(q,r,spoken);
    return true;
  }
  function stopForAction(){
    clearTimeout(followTimer);stopAudio();
  }
  const study=makeStudyDevice({store:()=>localStorage,library:()=>state.lab.library,allowed:()=>persistent&&webOn(),
    online:()=>navigator.onLine!==false&&!document.hidden&&!navigator.connection?.saveData});
  const methods=makeMethodDevice({storage:()=>localStorage,worker:()=>new Worker(document.querySelector('meta[name="auron-method-worker"]').content),
    random:()=>crypto.getRandomValues(new Uint32Array(1))[0]});
  let practiceRound=null,practiceTime=0;
  function practiceSkills(){
    if(document.hidden||study.status().paused||Date.now()-practiceTime<6*3600000)return;
    evolution.advance(crypto.getRandomValues(new Uint32Array(1))[0]);
    const next=SkillLab.practice(crypto.getRandomValues(new Uint32Array(1))[0]);
    practiceTime=Date.now();
    if(practiceRound)next.skills.forEach((s,i)=>{
      if(!s.ok&&practiceRound.skills[i]?.ok){
        next.skills[i]=practiceRound.skills[i];next.results[i].retained=true;
      }
    });
    practiceRound=next;
  }
  function skillPanel(expand=false,draft="",independent=false){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Skill lab");
    const key="auron.skill.tables.v1";
    let raw="[]",saved=[];
    try{
      raw=localStorage.getItem(key)||"[]";
      if(raw.length>720000)throw Error();
      saved=JSON.parse(raw);
      if(!Array.isArray(saved)||saved.length>6||!saved.every(s=>typeof s==="string"&&s.length<=100000))throw Error();
    }catch{add(body,"p","Saved skill tables are unavailable. Check this browser’s storage.");return;}
    const remember=rows=>{
      if(!persistent||raw!==(localStorage.getItem(key)||"[]"))throw Error("Storage changed. Reopen Skill lab.");
      localStorage.setItem(key,JSON.stringify(rows));skillPanel();
    };
    practiceSkills();
    const skills=[],bases=practiceRound?.skills.filter(s=>s.ok&&s.kernel)||[];
    const parents=()=>skills.concat(bases,evolution.skills()).filter(s=>s.ok&&s.kernel).slice(0,6);
    for(const text of saved){
      try{
        const used=parents(),model=reasoning.saved(text,used,evolution.read().history);
        skills.push({...model,usedNames:used.map(s=>s.target)});
      }
      catch{skills.push({ok:false,reason:"Could not replay this table."});}
    }
    if(independent){
      add(body,"h2","Independent learning");
      add(body,"small","Save a decision to use it with a calculation. For example, “Predict delivery for weight(3,4)” uses a saved weight formula.");
      button(body,"Autonomous cognition",cognitionPanel,"flow-link");
      add(body,"p","I can look for a pattern in past decisions or measure a real change using your device clock. Everything stays on this device.");
      button(body,"Find the next clock change",()=>assisted("When do the clocks change?"),"flow-link");
    }else{
    add(body,"h2","Learn from examples");
    button(body,"Transfer lab",()=>transferPanel(),"flow-link");
    button(body,"Learning lab",()=>learnPanel(),"flow-link");
    evolutionBranch(body,evolution,!study.status().paused,skillPanel).open=expand===true;
    if(practiceRound){
      const d=add(body,"details","","flow-evidence");
      add(d,"summary","Automatic practice · "+practiceRound.results.filter(r=>r.passed===32).length+"/6 simulations passed");
      add(d,"small","New examples on this device every six hours while open. Each skill needs 32 fresh answers. Simulations are separate from the original 64 tasks.");
      for(const row of practiceRound.results)add(d,"p",row.target+" · "+row.passed+"/32"+
        (row.used.length?" · reused "+row.used.map(i=>practiceRound.results[i].target).join(", "):"")+(row.retained?" · earlier skill retained":""));
    }
    }
    add(body,"p","Paste or import a CSV with 1–4 inputs and the actual outcome last. Use at least 8 distinct examples. Don’t include predictions or sensitive data.");
    if(independent)add(body,"small","For cutoff rules, I train on 36 rows, reserve the next 12 for review and learn from every later outcome.");
    const file=add(body,"input","","skill-data");
    file.type="file";file.accept=".csv,.tsv,.txt";file.setAttribute("aria-label","Import local history");
    const box=add(body,"textarea","","skill-data");
    box.setAttribute("aria-label","Training examples");box.rows=5;box.spellcheck=false;box.maxLength=100000;
    box.placeholder="length,width,area\n2,3,6\n5,4,20\n…";
    const bar=grid(body,"flow-actions"),output=add(body,"div");
    function inspect(skill){
      output.replaceChildren();
      if(skill.report){
        const r=skill.report;
        add(output,"strong",r.records+" past outcome"+(r.records===1?"":"s")+" · "+r.rounds+" learning round"+(r.rounds===1?"":"s"));
        add(output,"p","Before updating each round, I got "+r.surprises+" wrong and couldn’t answer "+r.unseen+". "+Independent326.change(r,skill.fields));
      }
      if(!skill.ok){add(output,"p",skill.reason||"No checked rule.");return;}
      add(output,"strong",skill.target+" · "+skill.rule);
      if(skill.source)add(output,"small","Method · "+skill.source+(skill.source==="Cutoff comparison"?" · middle estimate from three methods.":""));
      if(skill.tried)add(output,"p",skill.tried+" expressions tested. "+(skill.width?
        "Approximation only. Reserved mean absolute error "+Number(skill.mae.toPrecision(4))+".":"Exact fit within numerical tolerance."));
      if(skill.trials?.length)add(output,"small","Training cross-validation · "+skill.trials.map(t=>t.width+" units, error "+Number(t.error.toPrecision(4))).join(" · "));
      add(output,"p",skill.used+" fitting rows"+(skill.extra&&!skill.report?" including "+skill.extra+" extra records selected by Auron":"")+". Passed "+skill.held+" reserved checks.");
      if(skill.parents?.length)add(output,"p","Reused "+skill.parents.map(i=>"skill "+(i+1)+" ("+skill.usedNames[i]+")").join(", ")+".");
      for(const row of skill.trace||[])add(output,"small","Row "+(50+row.index)+" · "+row.reason+" · "+skill.fields[row.field]);
      const inputs=skill.fields.map(field=>{
        const el=add(output,"input","","skill-data");el.placeholder=field;el.setAttribute("aria-label",field);
        el.maxLength=96;return el;
      });
      const actions=grid(output,"flow-actions"),result=add(output,"p");
      result.setAttribute("role","status");
      button(actions,"Predict",()=>{
        const p=skill.predict(inputs.map(el=>el.value.trim()));
        result.textContent=(p.value==null?"No prediction":(p.estimated?"Estimate · ":"")+p.value)+". "+p.why+
          (p.witness||(p.alternative&&Number.isFinite(p.position)?" A recorded outcome near "+Number(((p.range[0]+p.range[1])/2).toPrecision(6))+" could narrow the gap.":""));
      },"flow-link");
    }
    let update=-1;
    const learnButton=button(bar,"Learn",()=>{
      output.replaceChildren();const text=box.value.trim();
      try{
        const combined=update<0?text:Independent326.append(reasoning.unpack(saved[update]).text,text);
        const used=parents(),skill=reasoning.learn(Independent40.parse(combined),{parents:used,history:evolution.read().history});
        skill.usedNames=used.map(s=>s.target);inspect(skill);
        const record=reasoning.pack(skill,combined);
        if(skill.ok&&persistent&&record.length<=100000&&(update>=0||saved.length<6)&&!saved.includes(record))button(grid(output,"flow-actions"),update<0?"Save examples on device":"Approve update",()=>{
          if(box.value.trim()===text&&confirm("Save this checked table in this browser for later predictions and reuse?")){
            try{remember(update<0?[...saved,record]:saved.map((t,i)=>i===update?record:t));}
            catch{add(output,"p","Save failed. Reopen this branch and check storage.");}
          }
        },"flow-link");
      }catch(e){add(output,"p",e.message);}
      output.scrollIntoView({block:"nearest"});
    },"flow-link");
    const status=add(body,"small");body.insertBefore(status,file);
    file.onchange=async()=>{
      const f=file.files[0];if(!f)return;
      try{
        if(f.size>100000)throw Error();
        const i=update,text=await f.text();
        if(i!==update||file.files[0]!==f||!box.isConnected)return;
        box.value=text;learnButton.click();
      }catch{output.replaceChildren();add(output,"p","Use a readable CSV under 100 KB.");}
    };
    if(independent)button(bar,"Cutoff demo",()=>{
      update=-1;file.value="";status.textContent="Fictional 48-row example. Predict 18.4 kg to see how the estimates compare.";
      box.value="kg,delivery\n"+Array.from({length:48},(_,i)=>(i+1)+","+(i<18?"standard":"freight")).join("\n");
      learnButton.click();
    },"flow-link");
    button(bar,"Delivery demo",()=>{
      update=-1;file.value="";status.textContent="Fictional records for practice.";
      const weights=Array.from({length:48},(_,i)=>i+1).concat([18.1,18.3,18.55,18.6,18.7,18.8,18.9]);
      box.value="kg,delivery\n"+weights.map(w=>w+","+(w<18.65?"standard":"freight")).join("\n");
      learnButton.click();
    },"flow-link");
    button(bar,"Example",()=>{
      update=-1;file.value="";status.textContent="";
      output.replaceChildren();
      box.value="length,width,area\n"+[[2,3],[5,4],[8,1],[9,9],[3,12],[4,6],[1,1],[7,2],[4,9],[6,10],[11,2],[7,8]].map(([a,b])=>[a,b,a*b].join(",")).join("\n");
    },"flow-link");
    box.oninput=()=>output.replaceChildren();
    if(draft){box.value=draft;learnButton.click();output.scrollIntoView({block:"nearest"});}
    if(!independent)add(body,"small","I reserve the last quarter of the first 48 rows. Later records refine cutoff rules or test formulas. Neural estimates need 24 or more records. Their average reserved error must stay within 4% of the training range.");
    for(const [i,s] of skills.entries()){
      const group=grid(body,"flow-actions");
      button(group,(i+1)+" · "+(s.target||"Unavailable"),()=>{inspect(s);output.scrollIntoView({block:"nearest"});},"flow-link");
      if(s.ok&&reasoning.unpack(saved[i]).mode!=="legacy")add(body,"small","Ask “Predict "+s.target+" for "+s.fields.join(" and ")+"” using your own values.");
      if(s.kind==="policy"&&s.used+s.held>=48)button(group,"Add outcomes",()=>{
        update=i;box.value="";file.value="";output.replaceChildren();
        status.textContent="Updating "+s.target+". Paste new rows with the same header or select a file above. The original review stays fixed.";
        button(output,"Cancel update",()=>skillPanel(false,"",true),"flow-link");
        status.scrollIntoView({block:"center"});
      },"flow-link");
      button(group,"Forget",()=>{
        if(confirm("Forget this table? Skills that reuse it will be rechecked."))remember(saved.filter((_,k)=>k!==i));
      },"flow-link");
    }
    add(body,"small","Saved tables stay in this browser. I recheck them in order and may reuse earlier formulas. These predictions never run actions.");
  }
  function practice327(manual=false){
    if(!persistent||document.hidden||study.status().paused)return false;
    try{discovery.advance(crypto.getRandomValues(new Uint32Array(1))[0],manual);}catch{if(manual)toast("I couldn’t save equation practice.");}
    return cognition.advance(crypto.getRandomValues(new Uint32Array(1))[0],manual);
  }
  function cognitionPanel(){
    begin("Autonomous cognition");
    const enabled=persistent&&!study.status().paused;
    const reset=()=>{if(confirm("Forget automatic practice and its backup on this device? Saved tables keep their checked methods.")){
      cognition.clear();discovery.clear();start();
    }};
    let data;
    try{practice327();data=cognition.open();}
    catch{
      add(body,"p","I couldn’t verify the local practice record. Your other skills are separate.");
      button(body,"Clear practice",reset,"flow-link");return;
    }
    const {d,programs}=data,latest=d.last;
    add(body,"h2",programs.length+" verified "+(programs.length===1?"method":"methods"));
    add(body,"small",!persistent?"Storage is unavailable.":!enabled?"Study paused on this device.":
      "I practice every six hours while visible, using local measurements and simulations. No account or feedback required.");
    const equations=discovery.open().items;
    if(equations.length){
      const summary=add(body,"details","","flow-evidence");
      add(summary,"summary","Independent experiments · "+equations.length+" verified");
      for(const m of equations){
        add(summary,"p",m.name+" = "+m.rule);
        add(summary,"small",m.used+" probes · "+m.splits+" disagreements tested · 32/32 fresh checks");
      }
    }
    if(latest&&Cognition327.list[latest.index]){
      const {name,type}=Cognition327.list[latest.index];
      add(body,"p",name+" · "+type+" · "+(latest.ok?"32/32 fresh checks passed.":latest.reason));
      if(latest.trial)add(body,"small","New simulated price table · "+latest.trial.correct+"/32 predictions correct, "+latest.trial.unknown+" unanswered.");
      if(latest.workshop)add(body,"small","Generated exercise · "+(latest.workshop.novel?"new pattern saved after 32 checks.":latest.workshop.ok?"passed 32 checks. No new pattern saved.":latest.workshop.reason));
      const detail=add(body,"details","","flow-evidence");
      add(detail,"summary","How I learned");
      add(detail,"p",latest.tried+" variations tested. "+latest.initial+" fit the first 12 measurements. "+latest.inputs+" measurements used in total before review.");
      if(latest.maskedErrors!=null)add(detail,"p","I compared the pattern with earlier skills. "+(38-latest.maskedErrors)+" of 38 hidden comparisons matched."+
        (latest.prior!=null?" I tried that method first.":" I searched without a preference."));
      if(Array.isArray(latest.effects))add(detail,"p","From (1, 1), changing only the first input to 128 changed the result by "+latest.effects[0]+". Changing only the second by the same amount gave a change of "+latest.effects[1]+".");
      for(const row of Array.isArray(latest.log)?latest.log.slice(0,12):[]){
        add(detail,"p","At ("+row.x+"), the rules predicted "+row.choices+" different results. "+row.left+" remained after measurement.");
      }
      if(d.recoveries)add(detail,"small",d.recoveries+" invalid entries rolled back or removed.");
    }
    const bar=grid(body,"flow-actions");
    if(enabled)button(bar,"Practice now",()=>{
      try{practice327(true);cognitionPanel();}catch{toast("I couldn’t save this round.");}
    },"flow-link");
    button(bar,"Study settings",studyPanel,"flow-link");
    if(programs.some(m=>m.index===0)){
      button(body,"Try a new price table",()=>{
        const inputs=[[1,3],[2,18],[34,6],[24,27],[61,9],[39,32],[17,55],[70,18],[47,51],[92,7],[59,68],[75,68],[81,65],[110,54],[114,83],[99,124]];
        const text=["small,large,fee",...inputs.map(([x,y])=>[x,y,4+2*(x+y)+3*Math.max(0,x+y-71)].join(",")),"41,40,?"].join("\n");
        transferPanel(false,text);
      },"flow-link");
      add(body,"small","This fictional price table uses a different threshold and rates. I must infer them from its examples.");
    }
    let generated=0;
    for(const m of programs){
      const item=Cognition327.list[m.index]||{name:"Generated rule "+(++generated),type:"simulation"},detail=add(body,"details","","flow-evidence");
      add(detail,"summary",item.name+" · "+item.type);
      add(detail,"p",m.show(["x","y"]));
      add(detail,"small","Compare two cases with whole numbers from 1 to 128. These results apply only to this exercise.");
      const fields=["First x","First y","New x","New y"].map((label,i)=>{
        const el=add(detail,"input","","skill-data");el.inputMode="numeric";
        el.setAttribute("aria-label",label);el.placeholder=label;el.value=String([40,40,50,40][i]);return el;
      });
      const output=add(detail,"p");output.setAttribute("role","status");
      button(detail,"Compare cases",()=>{
        try{
          const r=Cognition327.compare(m,...fields.map(el=>Number(el.value)));
          output.textContent=r.before+" → "+r.after+" · change "+r.change+". Both checked against the local source.";
        }catch(e){output.textContent=e.message;}
      },"flow-link");
    }
    if(d.round)button(body,"Forget practice",reset,"flow-link");
  }
  function methodPanel(run=false){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Reasoning lab");
    const pending=run||methods.status().busy||!methods.status().report&&!methods.status().problem?methods.run(run):null;
    const {report,problem,busy}=methods.status();
    const heading=add(body,"h2",busy?"Testing new methods…":"Local experiments");
    button(body,"Autonomous cognition",cognitionPanel,"flow-link");
    const lab=strategies.open(),detail325=add(body,"details","","flow-evidence");
    add(detail325,"summary","Calculation practice · "+lab.programs.size+" reusable methods");
    add(detail325,"small","I choose examples that distinguish competing rules, then require 32 new checks before reuse. These are local simulations.");
    for(const p of lab.programs.values())add(detail325,"p",p.label+" · "+p.show(["a","b"]));
    if(lab.failed)add(detail325,"small",lab.failed+" uncertain trials. Earlier verified methods were kept.");
    if(lab.temporary)add(detail325,"small","Temporary practice only. Storage is unavailable.");
    if(!study.status().paused)button(detail325,"Practice calculations",()=>{
      strategies.advance(crypto.getRandomValues(new Uint32Array(1))[0],true);methodPanel();
    },"flow-link");
    button(body,"Skill lab",()=>skillPanel(),"flow-link");
    if(problem)add(body,"small",problem);
    if(report){
      const t=MethodLab.totals(report);
      add(body,"p","Round "+report.rounds+" · "+t.active+" active methods · "+t.passed+"/"+t.total+" checks passed.");
      const x=report.expansion;
      if(x?.entries?.length){
        const detail=add(body,"details","","flow-evidence");
        add(detail,"summary",x.entries.length+" memory rules · "+x.added.length+" new");
        add(detail,"p","Auron tested "+x.passed+" plans and corrected "+x.repairs+" failed guesses. Each state remembers a different way a sequence could continue.");
        for(const entry of x.entries){
          const item=add(detail,"div","","flow-evidence");
          add(item,"strong",OperationLab.describe(entry.code));
          add(item,"p",entry.table.length+" states · "+entry.checked+" transitions checked"+(entry.uses?.length?" · combined earlier rules":""));
          const limits=OperationLab.describe(entry.code).replaceAll(", "," and ");
          button(item,"Try this rule",()=>submit("Plan shifts with "+limits+". Daily scores 80, 90, 100, 40, 50, 80, 90, 60, 75"),"flow-link");
        }
      }
      add(body,"small",t.programs.toLocaleString()+" candidate trials on generated examples. Tests cover seven bounded objectives and transfer to project selection. They do not measure overall intelligence.");
    }
    const bar=grid(body,"flow-actions");
    if(!busy)button(bar,"Run experiment",()=>methodPanel(true),"flow-link");
    button(bar,"Done",start,"flow-link");
    button(body,MethodAnswers.scheduleExample,()=>submit(MethodAnswers.scheduleExample),"flow-link");
    for(const text of MethodAnswers.names)button(body,text,()=>submit(text),"flow-link");
    if(report)MethodLab.kinds.forEach((k,i)=>{
      const r=report.results[k],card=add(body,"details","","flow-evidence");
      add(card,"summary",MethodLab.names[i]+" · "+r.change);
      add(card,"p",MethodLab.describe(r.program));
      if(r.program&&r.lineage?.length===2)add(card,"small","Combined "+r.lineage.map(k=>MethodLab.names[MethodLab.kinds.indexOf(k)]).join(" and ")+".");
      add(card,"small",r.programs+" programs tested · "+r.perfect+" training matches · "+
        (r.test?r.test.passed+"/"+r.test.total+" held-out checks":"no method passed training"));
    });
    if(pending&&busy)pending.then(()=>{if(!document.hidden&&heading.isConnected)methodPanel();});
  }
  let background;
  function followPublic(term){
    if(!persistent||!webOn()||study.status().paused){
      toast("Enable Web memory and independent study first.");return;
    }
    try{
      study.follow(term,true);
      void study.check(true,term);
      researchUpdates();
    }catch(e){toast(e.message||"Couldn’t save this topic.");}
  }
  function researchUpdates(){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Research updates");
    const info=study.status();
    const heading=add(body,"h2",info.watches.length+" of 4 topics");
    add(body,"small",info.paused||!webOn()?"Checks paused on this device.":info.busy?"Checking sources…":
      "One topic per check. Due again after six hours while open and online. Public search providers receive the topic. Your list stays here.");
    if(!info.watches.length)add(body,"p","Ask “Follow research on electric vehicles” to keep a public subject up to date.");
    for(const w of info.watches){
      const lesson=info.lessons.find(d=>d.term===w.term);
      add(body,"h3",w.term);
      const status={waiting:"Waiting for a check",unavailable:"No usable excerpts. Will retry later.",
        retained:"Kept the earlier evidence after an incomplete or weaker check.",
        saved:"Checked",partial:"Some sources unavailable"}[w.status];
      add(body,"small",status+(w.checked?" · "+new Date(w.checked).toLocaleString():""));
      if(["saved","partial"].includes(w.status))add(body,"p",w.added+" new sources · "+w.changed+" changed excerpts");
      const bar=grid(body,"flow-actions");
      if(lesson)button(bar,"Read findings",()=>showWeb(w.term,false,{term:w.term,deep:true,broad:true},lesson,"Followed topic"),"flow-link");
      if(!info.paused&&webOn()&&!info.busy)button(bar,"Check now",()=>{
        void study.check(true,w.term);researchUpdates();
      },"flow-link");
      button(bar,"Stop following",()=>{
        if(!confirm("Stop checking “"+w.term+"” and remove its independent study copy? Separate Web memory entries stay."))return;
        study.follow(w.term,false);lastWeb=null;lastAnswer="";recent.length=0;researchUpdates();
      },"flow-link");
    }
    button(body,"Independent study",studyPanel,"flow-link");
    if(info.busy)setTimeout(()=>{if(heading.isConnected)researchUpdates();},1500);
  }
  function studyPanel(){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Independent study");
    const info=study.status();
    add(body,"h2",info.nodes+" local concepts");
    const feed=background.status(),latest=feed.saved;
    const line=add(body,"p",latest?"Public study · Round "+latest.round+" · "+new Date(latest.time).toLocaleString()+
      " · "+latest.graph.length+" concepts · "+latest.operations.entries.length+" verified planning rules":"No public rounds saved yet.");
    if(feed.late)add(body,"small","Last public round is older than 18 hours. Check the scheduled run on GitHub.");
    if(feed.error)add(body,"small",feed.error);
    if(webOn()&&!info.paused)button(body,"Refresh public study",async()=>{
      const ok=await background.check(true);
      if(line.isConnected){studyPanel();if(ok)toast("Public study up to date.");}
    },"flow-link");
    if(latest){
      const list=add(body,"details","","flow-evidence");
      add(list,"summary","Try a background exercise");
      for(const rule of latest.operations.entries){
        const limits=OperationLab.describe(rule.code).replaceAll(", "," and ");
        button(list,limits,()=>submit("Plan shifts with "+limits+". Daily scores 80, 90, 100, 40, 50, 80, 90, 60, 75"),"flow-link");
      }
    }
    add(body,"small","The GitHub schedule runs independently. This app downloads public facts and exercises when open. Pausing here stops local learning and downloads. Your own records stay on this device.");
    add(body,"p",info.paths+" multi-step classifications · "+info.rules+" learned inverse rules · "+info.accepted.length+" of "+info.tested+" topic matches passed.");
    if(info.example)button(body,info.example,()=>submit(info.example),"flow-link");
    add(body,"small",info.problem||(info.paused||!webOn()?"Automatic study paused on this device.":
      "Next · "+info.next+" · One public topic every six hours while open and online. Missed checks resume when you return."));
    if(info.accepted.length)add(body,"p",info.accepted.join(" · "));
    const bar=grid(body,"flow-actions");
    button(bar,"Research updates",researchUpdates,"flow-link");
    button(bar,"Reasoning lab",()=>methodPanel(),"flow-link");
    button(bar,info.paused?"Resume study":"Pause study",()=>{
      study.pause(!info.paused);
      if(info.paused)void background.check(true);
      else {background.cancel();methods.cancel();}
      studyPanel();
    },"flow-link");
    if(!info.paused&&webOn()){
      const go=button(bar,info.busy?"Studying…":"Study now",async()=>{
        go.disabled=true;go.textContent="Studying…";
        const ok=await study.check(true);
        if(go.isConnected){studyPanel();if(!ok)toast("Check your connection or try again later.");}
      },"flow-link");
      go.disabled=info.busy;
    }
    button(bar,"Done",start,"flow-link");
    add(body,"small","Auron follows public article IDs and Wikidata links to fill gaps. Wikipedia, Wikidata, Europe PMC and the search providers in Web memory can see those requests. Your notes stay here. Imported lessons and public claims can contain errors.");
    const pick=add(body,"input");pick.type="file";pick.accept=".json,application/json";pick.hidden=true;
    pick.onchange=async()=>{
      const file=pick.files?.[0];if(!file)return;
      try{
        if(file.size>500000)throw Error();
        const data=JSON.parse(await file.text());
        if(!pick.isConnected)return;
        study.importFile(data);studyPanel();
      }catch{toast("Couldn’t load that study file. Existing lessons kept.");}
    };
    const manage=grid(body,"flow-actions");
    button(manage,"Import lessons",()=>pick.click(),"flow-link");
    button(manage,"Clear study",()=>{
      if(confirm("Clear independent study and pause it here? Your Web memory entries stay.")){
        background.clear();cognition.clear();discovery.clear();study.clear();lastWeb=null;lastAnswer="";recent.length=0;studyPanel();
      }
    },"flow-link");
    for(const entry of info.lessons){
      button(body,entry.term+" · "+entry.saved,()=>showWeb(entry.term,false,{term:entry.term},entry,"Study notes"),"flow-link");
    }
    if(info.busy)setTimeout(()=>{if(pick.isConnected)studyPanel();},1500);
  }
  let lastWeb=null;
  const webKey="auron.web.enabled.v1";
  function webOn(){
    try{return localStorage.getItem(webKey)!=="off";}catch{return false;}
  }
  function webSettings(){
    stopForAction();input.value="";input.blur();buttons();panel("flow-setup","Web memory");
    add(body,"h2",webOn()?"Automatic search is on":"Local answers only");
    add(body,"p","Public topics go to Wikipedia and Mwmbl. Research may also check Crossref, Hacker News, Internet Archive, Europe PMC, Open Library and Stack Overflow. Providers see your IP and search terms. Keep personal details out of searches.");
    const bar=grid(body,"flow-actions");
    button(bar,webOn()?"Pause searches":"Enable searches",()=>{
      background?.cancel();study.cancel();localStorage.setItem(webKey,webOn()?"off":"on");webSettings();
    },"flow-link");
    button(bar,"Done",start,"flow-link");
    button(bar,"Independent study",studyPanel,"flow-link");
    const rows=state.lab.library.filter(OrbWeb.isAuto);
    add(body,"small",rows.length+" saved web results. These are unverified excerpts in your local Library and backups. Older results refresh when you ask again.");
    const topics=[...new Set(rows.map(r=>r.topic))];
    for(const term of topics){
      const item=add(body,"div","","flow-evidence");
      add(item,"strong",term);
      const group=grid(item,"flow-actions");
      button(group,"Read",()=>showWeb(term,false,{term},OrbWeb.recall(state.lab.library,term)),"flow-link");
      const forget=button(group,"Forget",()=>{
        if(!confirm("Forget automatically saved results for “"+term+"” on this device?"))return;
        saveChange(s=>{s.lab.library=s.lab.library.filter(r=>!OrbWeb.same(r,term));},forget);
        study.train();lastWeb=null;lastAnswer="";recent.length=0;webSettings();
      },"flow-link");
    }
  }
  function showWeb(q,spoken,req,data,note=""){
    if(!data?.rows.length)return;
    const answer=req.deep?Research320.brief(data):OrbWeb.answer(data,req.fact,date());
    lastWeb=data;
    stopForAction();
    talkReply(q,{subject:data.saved?"Web memory":data.exact?"Wikipedia":"Search results",
      answer,web:data,request:req,note,pause:false},spoken&&!document.hidden);
  }
  function webReply(q,spoken,req,refresh=false,approved=false){
    const term=req.term;
    const tracked=study.status().watches.some(w=>w.term.toLowerCase()===term.toLowerCase())?study.find(term):null;
    const prior=OrbWeb.recall(state.lab.library,term);
    const old=tracked&&(!prior||tracked.saved>=prior.saved)?tracked:prior;
    const paused=!webOn(),offline=navigator.onLine===false;
    previous=null;conversation={};continuing=false;lastSale=null;lastAnswer="";lastWeb=null;
    if(old&&(offline||paused||!refresh&&!req.deep&&OrbWeb.recent(old,date())&&(!req.broad||old.rows.length>=3))){
      showWeb(q,spoken,req,old,offline?"Offline copy":paused?"Search paused":"");return;
    }
    if(offline||paused){
      talkReply(q,{subject:"Web memory",answer:offline?"You're offline and I have no saved answer for that topic.":"Automatic searches are paused. Open Web memory to turn them on.",pause:true},spoken);return;
    }
    // Ambient voices must not become automatic public searches.
    if(spoken&&directTurn&&!approved&&!preferences().directSearch){
      panel("flow-open","Check search");
      add(body,"h2",term);
      add(body,"p","Only this topic will go to public search providers. Is that what you meant?");
      const bar=grid(body,"flow-actions");
      button(bar,"Search",()=>{stopAudio();webReply(q,true,req,refresh,true);},"flow-link");
      button(bar,"Keep listening",()=>talk(false,null,false,true),"flow-link");
      speakPrompt(bar,humanLines.search);
      return;
    }
    input.value="";input.blur();buttons();panel("flow-open","Searching the web");
    const message=add(body,"div","","flow-answer");
    add(message,"h2",term);
    const status=add(message,"p",req.broad?"Checking the web, discussions, archives and papers…":"Checking Wikipedia and the web…");
    status.setAttribute("role","status");
    const bar=grid(body,"flow-actions"),choices=grid(body,"flow-actions");
    const task=new AbortController();
    const active=()=>!task.signal.aborted&&message.isConnected;
    let pendingSound;
    if(spoken&&typeof canListen==="function"&&canListen())pendingSound=setTimeout(()=>{
      if(active()&&!speech&&canListen())speakPrompt(bar,humanLines.thinking);
    },1300);
    function doneWaiting(){
      if(pendingSound){clearTimeout(pendingSound);pendingSound=null;if(speech)stopAudio();}
    }
    closeTask=()=>{task.abort();doneWaiting();};
    button(bar,"Cancel",()=>{stopForAction();clearTopic();},"flow-link");
    button(bar,"Edit",()=>{
      stopForAction();clearTopic();input.value=q;input.focus();editing();input.setSelectionRange(q.length,q.length);
    },"flow-link");
    function finish(data){
      if(!active()||!webOn())return;
      let saved=false;
      try{
        if(persistent){
          const changes={lab:{library:state.lab.library}};
          if(OrbWeb.remember(changes,data,date())){
            update(s=>{s.lab.library=changes.lab.library;});saved=true;study.train();
          }
        }
      }catch{/* Still present the cited result if this device cannot save it. */}
      showWeb(q,spoken,req,data,saved?"Saved on this device":"Couldn’t save this result. Check storage and Library space.");
    }
    function failed(reason){
      if(!active())return;
      doneWaiting();
      if(old){showWeb(q,spoken,req,old,reason+" Showing your saved copy.");return;}
      status.textContent=reason;
      if(spoken)speakPrompt(bar,humanLines.failedSearch);
      button(bar,"Retry",()=>webReply(q,spoken,req,true,approved),"flow-link");
    }
    OrbWeb.investigate({...req,extended:true},task.signal).then(result=>{
      if(!active())return;
      doneWaiting();
      if(result.choices.length){
        status.textContent="Which person did you mean?";
        if(spoken)speakPrompt(bar,"I found several possible matches. Pick the person on screen.");
        for(const row of result.choices)button(choices,row.title,()=>{
          finish({...result,exact:true,term:row.title.slice(0,64),rows:[{...row,provider:"Wikipedia"}]});
        },"flow-link");
        return;
      }
      if(old?.exact&&!result.exact&&result.failed.includes("Wikipedia")){
        failed("Wikipedia was unavailable.");return;
      }
      if(result.rows.length){finish(result);return;}
      failed(result.failed.length?"Some sources were unavailable and I couldn’t verify a match.":"No close matches. Try another spelling or fewer words.");
    }).catch(()=>failed("I couldn’t reach the search services."));
  }
  function publicAnswer(q,spoken,directOnly=false){
    const request=OrbWeb.request(q);
    if(taught(q)||state.teaching.some(x=>Neural.clean(x.phrase)===Neural.clean(q)))return false;
    const proof=reasoning.proof(q);
    if(proof){
      lastWeb={term:"Reasoning",rows:proof.rows,failed:[],proof:true};
      talkReply(q,{subject:"Reasoning",answer:proof.answer,web:lastWeb,
        note:"From saved Wikidata claims · check the links before relying on them."},spoken);
      return true;
    }
    const phrase=q.trim().replace(/[.!?]+$/,"").match(/^(?:what did you learn about|what|which|tell me about|explain) (.+)$/i);
    if(phrase&&!request?.person&&!request?.fact&&OrbWeb.permitted(phrase[1])&&
       !OrbWeb.recall(state.lab.library,request?.term||phrase[1])){
      const data=study.find(request?.term||phrase[1]);
      if(data&&(OrbWeb.recent(data,date())||!webOn()||navigator.onLine===false)){
        showWeb(q,spoken,{term:data.term},data,"Related study · check the source");return true;
      }
    }
    if(!request){
      if(!directOnly&&phrase&&OrbWeb.permitted(phrase[1])&&/^(?:what|which) (?:turns|converts|produces|causes|uses|creates|makes|transforms|generates)\b/i.test(q)){
        webReply(q,spoken,{term:phrase[1],broad:true});return true;
      }
      return false;
    }
    if(directOnly&&!request.direct&&!OrbWeb.recall(state.lab.library,request.term))return false;
    webReply(q,spoken,request);return true;
  }
  function webFollow(q,spoken){
    const text=q.trim().replace(/[.!?]+$/,"");
    const watch=text.match(/^(?:(?:hey )?auron[, ]+)?(?:follow research on|keep researching|track research on|volg onderzoek naar) (.+)$/i);
    if(watch){
      if(spoken){
        if(!StudyCycle.watchable(watch[1]))talkReply(q,{answer:"Use a short public topic without personal information.",pause:true},true);
        else{
          talkReply(q,{subject:"Research",answer:"Check this topic regularly on this device? Public search services will receive it.",pause:true},true);
          button(body,"Follow "+watch[1],()=>followPublic(watch[1]),"flow-link");
        }
      }else followPublic(watch[1]);
      return true;
    }
    if(/^(?:research updates|show (?:my )?followed topics|what changed in my research|onderzoek updates)$/i.test(text)){
      researchUpdates();return true;
    }
    if(/^(?:reasoning lab|show (?:me )?(?:your )?(?:algorithms|reasoning methods))$/i.test(text)){methodPanel();return true;}
    if(/^(?:invent (?:an? )?(?:new )?(?:reasoning )?(?:algorithm|method)|run (?:a |the )?(?:reasoning )?experiment)$/i.test(text)){methodPanel(true);return true;}
    const proposal=reasoning.method(text);
    if(proposal){
      lastWeb=null;previous=null;conversation={};lastSale=null;continuing=false;
      talkReply(q,proposal,spoken);return true;
    }
    if(/^(?:web memory|internet settings|search settings)$/i.test(text)){webSettings();return true;}
    if(/^(?:independent study|study progress|what have you (?:learned|learnt)|what did you study)$/i.test(text)){studyPanel();return true;}
    if(/^(?:what (?:will|should|would) you (?:study|research|learn) next|what are you (?:studying|researching))$/i.test(text)){
      const progress=study.status();
      talkReply(q,{subject:"Research plan",answer:(progress.paused||!webOn()?"Study is paused. ":"")+"My next lead is "+progress.next+"."},spoken);return true;
    }
    const recall=text.match(/^(?:what did you (?:find|learn) about|saved research on|search my sources for) (.+)$/i);
    if(recall){
      const watched=study.status().watches.some(w=>w.term.toLowerCase()===recall[1].toLowerCase())&&study.find(recall[1]);
      if(watched){showWeb(q,spoken,{term:watched.term,broad:true,deep:true},watched,"Followed topic");return true;}
      const data=OrbWeb.recall(state.lab.library,recall[1])||OrbWeb.related(state.lab.library,recall[1]);
      if(data){showWeb(q,spoken,{term:data.term},data);return true;}
      const learned=study.find(recall[1]);
      if(learned){showWeb(q,spoken,{term:learned.term},learned,"From independent study");return true;}
    }
    if(!lastWeb)return false;
    if(!lastWeb.proof&&/^(?:research brief|summari[sz]e (?:the |your )?(?:research|findings)|what did you find in common|vat het onderzoek samen)$/i.test(text)){
      talkReply(q,{subject:"Research brief",answer:Research320.brief(lastWeb),web:lastWeb,
        request:{term:lastWeb.term,broad:true,deep:true}},spoken);return true;
    }
    const focus=text.match(/^(?:what do (?:the |your )?sources say about|what about|and what about) (.{2,64})$/i);
    if(!lastWeb.proof&&(/^(?:compare (?:the |your )?sources|cross[- ]?check(?: that)?|do they agree|how reliable is that|check the evidence)$/i.test(text)||focus)){
      talkReply(q,{subject:"Evidence",answer:OrbWeb.compare(lastWeb,focus?.[1]),web:lastWeb,request:{term:lastWeb.term}},spoken);return true;
    }
    const kind=/^how old (?:is|was) (?:he|she|this person)$/i.test(text)?"age":
      /^when was (?:he|she|this person) born$/i.test(text)?"birth":"";
    if(kind){
      showWeb(q,spoken,{term:lastWeb.term,fact:kind},lastWeb,"From the same source");return true;
    }
    if(/^(?:sources|show (?:me )?(?:your |the )?sources|what else did you find)$/i.test(text)){
      const answer=lastWeb.rows.map((v,i)=>(i+1)+". "+v.title).join("\n");
      talkReply(q,{answer,subject:"Sources",web:lastWeb,request:{term:lastWeb.term}},spoken);return true;
    }
    lastWeb=null;return false;
  }
  function saveChange(stateChange,el,done="Saved on this device"){
    stopForAction();
    if(!el.isConnected||el.disabled)return;
    if(!persistent)throw Error("Storage is unavailable on this device.");
    update(stateChange);
    el.disabled=true;el.textContent=done;
  }
  function sourceCard(parent,title,excerpt,url){
    const item=add(parent,"div","","flow-evidence");
    const safe=Lab.validURL(url);
    if(safe){
      const a=add(item,"a",title);
      a.href=safe.href;a.target="_blank";a.rel="noopener noreferrer";a.referrerPolicy="no-referrer";
    }else add(item,"strong",title);
    add(item,"p",excerpt);
    return item;
  }
  let watch=false,lastCheck="";
  function checkBusiness(){
    if(!watch||document.hidden)return;
    const stamp=state.revision+"@"+date();
    if(lastCheck===stamp)return;
    lastCheck=stamp;
    const next=OrbAssistant.review(state.lab.ledger,date())[0];
    if(next?.priority>=2)toast("Business watch found an item to review. Ask for Business watch.");
  }
  function extras(r,bar){
    if(r.phoneRequest){
      add(body,"p",r.phoneRequest,"flow-reply");
      const a=add(bar,"a","Run Auron Actions","flow-approve");
      a.href="shortcuts://run-shortcut?name=Auron%20Actions&input=text&text="+encodeURIComponent(r.phoneRequest);
      a.onclick=stopForAction;
      button(bar,"Set up",()=>wakeGuide("actions"),"flow-link");
      add(body,"small","Only the request above goes to your installed Shortcut when you tap Run. The answer stays on your iPhone.");
    }
    if(r.method){
      const detail=add(body,"details","","flow-evidence");
      add(detail,"summary","How I solved it");
      add(detail,"p",r.method);
      button(detail,"Reasoning lab",()=>methodPanel(),"flow-link");
    }
    if(r.web){
      const data=r.web;
      if(r.request?.market){
        const leads=Venture317.signals(data.rows);
        add(body,"strong","Market leads · "+leads.length);
        for(const lead of leads)add(body,"p","["+lead.source+"] "+lead.label+" · "+lead.snippet);
        add(body,"small","These excerpts may describe past or falling demand. Verify dates, prices and buyer interest before spending.");
        button(bar,"Business lab",venturePanel,"flow-link");
      }
      if(!data.proof&&data.rows.length>1)button(bar,"Compare sources",()=>{
        lastWeb=data;webFollow("compare sources",false);
      },"flow-link");
      const saved=data.saved?"Saved "+data.saved:r.note;
      add(body,"small",[saved,data.saved?r.note:"",data.failed.length?"Unavailable · "+data.failed.join(", "):""].filter(Boolean).join(" · "));
      const list=add(body,"details","","flow-evidence");
      add(list,"summary",data.rows.length+" "+(data.rows.length===1?"source":"sources")+" · "+Lab.origin(data.rows[0].url));
      if(!data.proof){
        const stats=Research320.review(data);
        add(list,"small",stats.count+" distinct excerpts across "+stats.sites+" domains · "+stats.copies+" near duplicates excluded from this count. Different sites can repeat the same claim.");
        if(stats.themes.length)add(list,"p","Recurring terms · "+stats.themes.join(", "));
        for(const link of data.trace||[]){
          const a=data.rows.findIndex(x=>x.url===link.from),b=data.rows.findIndex(x=>x.url===link.to);
          if(a>=0&&b>=0)add(list,"small","Paper ["+(a+1)+"] cites ["+(b+1)+"]. I checked both abstracts.");
        }
        if(persistent&&webOn()&&StudyCycle.watchable(data.term)&&!study.status().paused){
          const watching=study.status().watches.some(w=>w.term.toLowerCase()===data.term.toLowerCase());
          button(list,watching?"Research updates":"Follow this topic",watching?researchUpdates:()=>followPublic(data.term),"flow-link");
        }
      }
      for(const row of data.rows){
        const source=row.provider.startsWith("Wikipedia")?"Wikipedia contributors · CC BY-SA":row.provider+" · "+Lab.origin(row.url);
        sourceCard(list,row.title,source+" · "+row.body,row.url);
      }
      add(list,"small","Search excerpts may be incomplete or out of date. Check originals before acting.");
      if(!data.proof&&webOn()&&navigator.onLine!==false&&OrbWeb.permitted(data.term)){
        button(bar,"Refresh",()=>{stopForAction();webReply(data.term,false,{...r.request,term:data.term},true);},"flow-link");
      }
      button(list,"Web memory",webSettings,"flow-link");
    }
    if(r.guide){
      button(bar,"Learning lab",()=>learnPanel(),"flow-link");
      button(bar,"Skill lab",()=>skillPanel(),"flow-link");
      button(bar,"Business lab",venturePanel,"flow-link");
      button(bar,"iPhone actions",()=>wakeGuide("actions"),"flow-link");
      add(body,"small","Apple Shortcuts must already contain the shortcut. You approve each run. Say “share this” after an answer to choose an app.");
      for(const sample of ["Who is Cristiano Ronaldo?","Run shortcut School timetable","Directions to Amsterdam Centraal","Remind me tomorrow at 9 am to review sales","Remember that my profit target is €500","Sell 40 at €25 cost €10 fixed €100","How many sales to hit my target?","Business watch","Research solar panels","Teach launch day means Friday"]){
        button(body,sample,()=>{
          stopForAction();input.value=sample;input.focus();editing();input.setSelectionRange(sample.length,sample.length);
        },"flow-link");
      }
      add(body,"small","To teach a numerical pattern, save three examples with the same wording, like “Teach pack 2 boxes means 12 labels”. Then ask about a new quantity.");
    }
    if(r.shortcut){
      const a=add(bar,"a","Run “"+r.shortcut+"”","flow-approve");
      a.href="shortcuts://run-shortcut?name="+encodeURIComponent(r.shortcut);
      a.onclick=stopForAction;
      add(body,"small","Use the exact shortcut name on your iPhone. No conversation text is passed to the shortcut.");
    }
    if(r.destination){
      button(bar,"Open Apple Maps",()=>{
        stopForAction();
        window.open("https://maps.apple.com/?daddr="+encodeURIComponent(r.destination),"_blank","noopener,noreferrer");
      },"flow-link");
    }
    if(r.draft){
      const eventId=crypto.randomUUID?.();
      if(eventId)button(bar,"Calendar file · 15 min",()=>{
        stopForAction();
        saveFile("Auron.ics",OrbAssistant.calendar(r.draft,eventId,new Date()),"text/calendar;charset=utf-8");
        toast("Open Auron.ics to review it in Calendar.");
      },"flow-link");
    }
    if(r.share){
      add(body,"p",r.share,"flow-reply");
      if(navigator.share)button(bar,"Choose app",async()=>{
        stopForAction();
        try{await navigator.share({text:r.share});}catch(e){if(e.name!=="AbortError")throw e;}
      },"flow-link");
      if(navigator.clipboard?.writeText)button(bar,"Copy reply",async()=>{
        stopForAction();await navigator.clipboard.writeText(r.share);toast("Copied.");
      },"flow-link");
    }
    if(!r.web&&(r.note||r.lesson)){
      for(const old of r.old||[])add(body,"p","Previous · "+old.text,"flow-reply");
      if(r.prior)add(body,"p","Previous · "+r.prior.text,"flow-reply");
      add(body,"p",r.note?r.note.text:r.lesson.question+" → "+r.lesson.text,"flow-reply");
      const save=button(bar,r.old?.length?"Archive old & save":r.prior?"Replace answer":r.note?"Save memory":"Learn answer",
        ()=>saveChange(s=>OrbAssistant.apply(s,r),save),"flow-link");
      button(bar,"Cancel",()=>{stopForAction();clearTopic();},"flow-link");
    }
    for(const n of r.moreNotes||[])add(body,"p",n.date+" · "+n.text,"flow-reply");
    for(const s of r.sources||[])sourceCard(body,s.claim,s.body,s.source);
    if(r.rows){
      button(bar,"Business lab",venturePanel,"flow-link");
      if(!r.audited)button(bar,"Profit audit",()=>submit("profit audit"),"flow-link");
      const monitor=button(bar,watch?"Stop watching":"Watch while open",()=>{
        stopForAction();watch=!watch;lastCheck="";
        monitor.textContent=watch?"Stop watching":"Watch while open";
        if(watch)checkBusiness();
      },"flow-link");
      button(bar,"Profit Engine",()=>{stopForAction();profitEngine("",state.book.currency,"");},"flow-link");
      add(body,"small","Compared with the preceding 7 days, using your recorded entries. Watching checks for changes while Auron is visible and stops on reload.");
      for(const [i,row] of r.rows.entries()){
        if(i)add(body,"p",row.name+" · "+row.code+". "+row.summary+" "+row.task,"flow-reply");
        if(row.audit){
          const d=add(body,"details","","flow-evidence");
          add(d,"summary",row.name+" · "+row.code+" breakdown");
          for(const line of row.audit.lines)add(d,"p",line);
        }
        const draft=button(body,"Plan review · "+row.name+" "+row.code,()=>{
          stopForAction();
          const now=new Date(Date.now()+60*60*1000);
          const when=new Date(+now-now.getTimezoneOffset()*60000).toISOString().slice(0,16);
          const what=(row.name+" · "+row.code+" · "+row.task).slice(0,180);
          talkReply("Plan review",{subject:"Review draft",heading:what,answer:"In Auron at "+when.replace("T"," at ")+". Tap Save to confirm.",draft:{what,when,done:false}},false);
        },"flow-link");
      }
    }
  }
  function talkReply(q,r,spoken=true){
    input.value="";input.blur();buttons();
    panel("flow-open",r.subject||"Conversation");
    const message=add(body,"div","","flow-answer");message.setAttribute("role","status");
    if(r.heading)add(message,"h2",r.heading);
    add(message,"p",r.answer,"flow-reply");
    const bar=grid(body,"flow-actions");
    const text=r.speech||(r.heading?r.heading+". ":"")+r.answer;
    const play=label(button(bar,"",()=>say(text,play,spoken&&!r.pause&&!r.draft&&play.textContent==="Retry audio",q),"flow-speak","sound"),"Read aloud");
    if(r.draft){
      const draft=r.draft;
      const save=button(bar,"Save reminder",()=>{
        stopAudio();
        if(!save.isConnected||save.disabled)return;
        if(!persistent)throw Error("Storage is unavailable. The reminder hasn’t been saved.");
        if(draft.when<=nowLocal())throw Error("That time has passed. Ask for a new reminder.");
        if(!state.lab.reminders.some(x=>x.when===draft.when&&x.what===draft.what&&!x.done))
          update(s=>s.lab.reminders.push({...draft}));
        save.textContent="Saved";save.disabled=true;
        message.querySelector("p").textContent="Saved in Auron for "+draft.when.replace("T"," at ")+". Reminders appear while the app is open.";
      },"flow-link");
    }
    extras(r,bar);
    if(r.scenario&&r.subject!=="Offer review")button(bar,"Review offer",()=>submit("review this offer"),"flow-link");
    // Keep private replies out of task recaps, share targets and web context.
    if(r.privateTurn&&r.mode){
      const option=(en,nl)=>button(bar,r.nl?nl:en,()=>{
        stopAudio();clearTimeout(followTimer);
        const next=dialogue.turn(r.nl?nl:en);
        if(next)talkReply("",next,false);
        else {clearTopic();toast(r.nl?"Het gesprek is verlopen.":"That conversation expired.");}
      },"flow-link");
      if(r.mode!=="listen")option("Just listen","Alleen luisteren");
      if(r.mode!=="plan")option("One step","Één stap");
    }
    if(!r.privateTurn&&!r.repeat&&!r.share){rememberTurn(q,text);lastAnswer=text;}
    if(spoken)heardText(q,text,play,!r.draft&&!r.pause);
  }
  // If the mic is already on, "start listening" may be a misheard stop.
  // Treat ambiguous mic controls conservatively. Never use them to opt in.
  function micOffRequest(text){
    const clean=wording.clean(text);
    return wording.stop(clean)||/^(?:(?:turn|switch|shut) off (?:the )?(?:mic|microphone|just talk)|(?:pause|quit|end|start|stop|don't|do not|it's not|not) listening|(?:mute|disable) (?:the )?(?:mic|microphone)|stop recording)$/.test(clean);
  }
  function respondToVoice(words){
    const {text:q,review,alternate,original,prompt,local}=Foundation329.hearing(words);
    const context=pendingMath;pendingMath=null;
    if(!q){voiceError(Error("I couldn’t make that out. Tap the mic to try again."));return;}
    const clean=wording.clean(q);
    const second=words[0].alternate;
    if(wording.stop(clean)||directTurn&&(micOffRequest(q)||second&&micOffRequest(second))){
      if(directTurn)disableDirect();else start();
      return;
    }
    if(review){reviewHeard(q,alternate?"I also heard “"+alternate+"”. Please repeat the question.":null,prompt);return;}
    if(local){
      lastClock=local.subject==="Clock"?Date.now():0;
      previous=null;conversation={};lastWeb=null;lastSale=null;lastAnswer="";
      talkReply(q,local);return;
    }
    if(/^(?:i feel|i am|i'm|i'm feeling) (?:so |a bit |really |very )?(?:overwhelmed|anxious|upset|scared|exhausted)(?: today| right now| at the moment| about .+| by .+)?$/.test(clean)){
      if(!assisted(q,true))talkReply(q,{subject:"Here with you",privateTurn:true,answer:humanLines.quiet});
      return;
    }
    const short=Foundation329.question(q);
    if(short){
      if(short==="listening"){talkReply(q,{answer:humanLines.listening});return;}
      const now=new Date(),hour=now.getHours();
      const when=now.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
      const period=hour<5?"night":hour<12?"morning":hour<18?"afternoon":"evening";
      const answer=short==="date"?now.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric"}):
        (short==="period"?"It's "+period+" here. ":"")+"It’s "+when+".";
      talkReply(q,{subject:"Clock",answer});return;
    }
    const math=Foundation329.mathTurn(clean,context,Date.now());
    if(math){
      pendingMath=math.next;
      talkReply(q,{subject:"Calculation",answer:math.answer||humanLines.operation,privateTurn:true});return;
    }
    if(!clean||/^(?:hi|hello|hey|you there|are you there|hey there)$/.test(clean)){
      talkReply(q,{answer:"I’m here. What’s on your mind?"});return;
    }
    if(assisted(q,true)){
      // Some skills open a visual editor instead of returning a spoken result.
      if(!speech&&!branch.hidden&&home.classList.contains("flow-setup")&&!body.querySelector(".flow-speak")&&canListen())
        speakPrompt(body,"I opened the requested tool. Check the options on screen.");
      return;
    }
    if(wording.risky(clean)){
      talkReply(q,{subject:"Review",answer:"I haven’t taken any action. I can check information and prepare a plan here. Changes and outside actions need your review.",pause:true});return;
    }
    if(publicAnswer(q,true,true))return;
    if(/^(?:say (?:that|it) again|repeat(?: that)?|what did you say)$/.test(clean)&&lastAnswer){
      talkReply(q,{answer:lastAnswer,repeat:true});return;
    }
    if(replyVoice.selected()==="human"){
      const answer=humanSmallTalk(clean);
      if(answer){talkReply(q,{answer});return;}
    }
    if(/^(?:what can you do|help|what can i (?:ask|say)|how does this work)$/.test(clean)){
      talkReply(q,{answer:"I can plan your time, compare ideas, estimate profit or draft a reminder. Tell me what you’re working on."});return;
    }
    if(previous?.trial&&/^(?:what (?:should|do) i (?:say|ask)(?: them)?|give me (?:a |the )?pitch|pitch it)$/.test(clean)){
      talkReply(q,{subject:"Buyer pitch",answer:previous.trial.pitch});return;
    }
    if(previous?.steps?.length&&/^(?:what(?:'s| is) next|what (?:should|do) i do (?:first|next)|first step|next(?: step)?|and then|then what|day [123]|(?:show|tell) me (?:the )?steps)$/.test(clean)){
      if(/^day [123]$/.test(clean))stepIndex=Number(clean.at(-1))-1;
      else if(/first|steps$/.test(clean))stepIndex=0;
      const step=previous.steps[stepIndex];
      if(step)stepIndex++;
      talkReply(q,{subject:previous.subject,answer:step?step.label+" Allow "+step.minutes+" minutes.":humanLines.finish});return;
    }
    const reminder=wording.reminder(clean,nowLocal());
    if(reminder){talkReply(q,reminder);return;}
    const task=wording.task(clean,tasks,previous);
    if(task){run(task,original||q,"english");return;}
    if(lastSale){
      const a=Dialogue.adjust(lastSale,wording.saleChange(clean));
      if(a?.sale){run({kind:"sale",sale:a.sale},q,"english",a.answer);return;}
    }
    // Call only pure readers. In particular, never dispatch spoken content
    // through ask(), saved command mappings or approval buttons.
    const today=date();
    const r=reasoning.reason(clean,state,conversation,today);
    if(r?.unknown){
      if(!publicAnswer(q,true))talkReply(q,{answer:humanLines.unclear});
      return;
    }
    if(r?.answer&&typeof r.answer==="string"){
      previous=null;lastSale=null;SoulXVI.carry(r,conversation);conversation=r;
      const subject=r.label==="Local calculation"?"Calculation":r.lesson?"Knowledge":r.sale?"Profit estimate":r.topic==="decision"?"Business":"Conversation";
      talkReply(q,{subject,answer:r.answer,heading:r.heading});return;
    }
    if(!publicAnswer(q,true))talkReply(q,{answer:humanLines.unclear});
  }
  function voiceError(error){
    if(!canListen()||error.name==="AbortError")return;
    panel("flow-open","Voice");
    add(body,"h2","Voice paused");
    add(body,"p",error.message||"Try a shorter question.");
    if(preferences().direct){
      button(body,"Resume",()=>talk(false,null,false,true),"flow-link");
      button(body,"Turn off Just talk",disableDirect,"flow-link");
    }
    button(body,"Voice settings",voiceOptions,"flow-link");buttons();
    speakPrompt(body,humanLines.micPaused);
  }
  function handleWake(){
    if(location.hash==="#just-talk"){
      window.history.replaceState(null,"",location.pathname+location.search);
      if(document.hidden||!workspace.hidden||recorder||speech||input.value)return;
      if(document.body.classList.contains("idle"))expand(false);
      directSettings();return;
    }
    if(location.hash==="#iphone-actions"){
      if(document.body.classList.contains("idle"))expand(false);
      wakeGuide("actions");return;
    }
    const request=wake.consume();
    wakeRoute(request,{
      visible:()=>!document.hidden,
      available:()=>workspace.hidden&&!speech&&!recorder&&!input.value.trim()&&
        document.activeElement!==input&&controls.hidden&&(document.body.classList.contains("idle")||branch.hidden||home.classList.contains("wake-guide")),
      ready:()=>!!wake.current(),
      english:()=>preferences().mode==="english",
      setup:reason=>{
        if(document.body.classList.contains("idle"))expand(false);
        if(reason==="voice")outputOptions();else wakeGuide(reason);
      },
      listen:()=>{
        $("#phone-hint").hidden=true;
        if(document.body.classList.contains("idle"))expand(false);
        talk().catch(voiceError);
      },
      blocked:()=>toast("Finish this turn before using Hey Auron.")
    });
  }
  function wakeGuide(step="choose"){
    stopAudio();clearTimeout(followTimer);input.blur();panel("flow-setup","iPhone  ·  iOS 18+");buttons();
    home.classList.add("wake-guide");
    $("#phone-hint").hidden=true;
    const title=text=>add(body,"h2",text),p=text=>add(body,"p",text),hint=text=>add(body,"small",text);
    function link(parent,text,url){
      const a=add(parent,"a",text);a.href=url;a.rel="noopener noreferrer";a.target="_blank";
    }
    function actions(...list){
      const bar=grid(body,"flow-actions");
      for(const [text,fn] of list)button(bar,text,typeof fn==="function"?fn:()=>wakeGuide(fn),"flow-link");
    }
    function steps(...items){
      const ol=add(body,"ol");
      for(const item of items)add(ol,"li",item);
    }
    async function copyHere(value,success){
      const target=body.querySelector("h2");
      body.querySelector("textarea")?.remove();
      try{
        await navigator.clipboard.writeText(value);
        if(target.isConnected)toast(success);
      }catch{
        if(!target.isConnected)return;
        const field=add(body,"textarea");field.readOnly=true;field.value=value;
        field.setAttribute("aria-label","Select all and copy");
        field.focus();field.select();field.setSelectionRange(0,value.length);
        field.scrollIntoView({block:"nearest"});
        toast("Choose Select All, then Copy.");
      }
    }
    function vocal(name){
      title("Teach your iPhone");
      steps("Run “"+name+"” once while unlocked. Allow the permissions you expect.",
        "Go to Settings → Accessibility → Vocal Shortcuts → Set Up or Add Action.",
        "Select “"+name+"” under Shortcuts. Enter “Hey Auron” and repeat it when prompted.");
      p("Say “Hey Auron”. Wait for "+(name==="Ask Auron"?"the dictation tone":"Listening… in Safari")+" before your question.");
      hint("iPhone listens for the phrase on device until you turn off Vocal Shortcuts. Other voices may trigger it. ");
      link(body.lastElementChild,"Apple’s guide","https://support.apple.com/guide/iphone/use-vocal-shortcuts-iph7f242ea2c/ios");
      actions(["Test it",name==="Ask Auron"?"test":"test-orb"],["Back",name==="Ask Auron"?"shortcut":"url"]);
    }
    if(step==="actions"){
      title("iPhone actions");
      p("Check your timetable and reminders with the orb closed. Install ");
      link(body.lastElementChild,"Scriptable","https://apps.apple.com/app/id1405459188");
      body.lastElementChild.append(" for free.");
      actions(["Copy companion",()=>copyHere(readShortcut(actionBytes),"Copied. Paste into Scriptable.")]);
      steps("In Scriptable, tap + and paste. Name it Auron Actions. Run it once while unlocked.",
        "Pick your calendars and list. Start read-only with times and counts. Your timetable must already appear in Calendar.",
        "Run it again and choose Try a command. Ask “next class”.");
      hint("Keep your original Auron script. To update this companion, replace its code here using Copy companion.");
      actions(["App learning","appLearning"],["Next","actionShortcut"],["Back","choose"]);
    }else if(step==="appLearning"){
      title("One shortcut for your apps");
      p("Already using Auron Actions? Replace its script with Copy companion. Keep your existing Shortcut.");
      steps("Run the script in Scriptable → App learning. Choose live examples or remember verified choices. All lists includes future and shared lists.",
        "Say “discover apps” or “smart briefing”. Try “calendar work tomorrow” or “read list groceries”. Calendar scope follows Change access.",
        "With Allow proposals on, say “smart task, buy apples”. Check the list and tap Save. To correct a match, choose Change list.");
      hint("Change access resets App learning. Choose it again afterwards. No extra Shortcut per list or app.");
      actions(["Share & draft","appSharing"],["Next","actionShortcut"],["Back","actions"]);
    }else if(step==="appSharing"){
      title("Choose the destination");
      p("Say “handle this” followed by text. With picker learning on, Auron ranks choices by how you use similar text. “Share text” and “share a photo” go to the iPhone share sheet.");
      p("“Draft an email”, “draft a message” and “save a text file” take your words into a composer or file picker. Choose recipients and confirm there.");
      p("To bring text in, enable Text under Share Sheet Inputs in this script’s settings. Share selected text to Scriptable → Auron Actions. Pick how to use it.");
      hint("These steps need an unlocked screen. If a picker won’t appear, try the command in Scriptable. Auron cannot see private app screens or verify delivery.");
      actions(["Back","appLearning"],["Shortcut setup","actionShortcut"]);
    }else if(step==="actionShortcut"){
      title("Create Auron Actions");
      p("In Apple Shortcuts, create a shortcut named Auron Actions. Add these steps in order.");
      steps("If Shortcut Input has any value → Text containing Shortcut Input. Otherwise → Dictate Text. End If. Continue if there’s no input.",
        "Scriptable → Run Script → Auron Actions. Set Parameter to If Result. Leave Run in App off if shown.",
        "Speak Text → the result of Run Script. Choose a downloaded voice. Test with “morning briefing”.");
      hint("Apple Dictation may go online. For a fixed offline command, replace the If block with Text and pass it as Parameter.");
      actions(["Voice & routine","actionRoutine"],["Back","actions"]);
    }else if(step==="actionRoutine"){
      title("With the orb closed");
      steps("In Settings → Accessibility → Vocal Shortcuts, assign “Hey Auron” to Auron Actions. Wait for dictation, then ask “What’s my first class tomorrow?”",
        "For a daily briefing, use Shortcuts → Automation → Time of Day → Run Immediately. Add Text containing morning briefing, Run Shortcut → Auron Actions with that text as input.",
        "Try it unlocked, then locked. iOS can require an unlock. Anyone nearby may hear the reply.");
      hint("Try “mijn rooster morgen” or “find 30 minutes”. Changes require Save. If the prompt can’t appear, open the script within two minutes to check for a proposal.");
      actions(["More apps","actionApps"],["Done",start],["Back","actionShortcut"]);
    }else if(step==="actionApps"){
      title("More apps");
      p("Add one optional branch per action in Auron Actions, between Run Script and Speak Text.");
      steps("If Run Script result is exactly the prompt below, add Show Alert with that prompt and Cancel enabled.",
        "After the alert, add the indicated action, then Stop This Shortcut. End If. Keep the final Speak Text outside the If.");
      p("“Start a 25-minute timer?” → Start Timer for 25 minutes. Say “focus timer”.");
      p("“Pause playback?” → Play/Pause set to Pause. “Resume playback?” → Play/Pause set to Play. Say “pause music” or “resume music”.");
      p("“Check local weather?” → Get Current Weather for a chosen city, then Speak Text with Weather Conditions. Say “local weather”.");
      hint("Without these branches you’ll only hear a question. Weather needs the internet. iOS controls availability and lock-screen access.");
      actions(["Done",start],["Back","actionRoutine"]);
    }else if(step==="script"){
      title("Save the local script");
      p("Install the free ");link(body.lastElementChild,"Scriptable app","https://apps.apple.com/app/id1405459188");
      body.lastElementChild.append(" on your iPhone. Copy Auron’s code below.");
      actions(["Copy script",()=>copyHere(readShortcut(shortcutBytes),"Script copied. Paste it in Scriptable.")]);
      steps("In Scriptable, tap + and paste the script into the editor.",
        "Name it Auron and tap Done. Return here for the next step.");
      hint("This copy works without an API. Repeat this step to update the script.");
      actions(["Next","shortcut"],["Back","choose"]);
    }else if(step==="shortcut"){
      title("Create “Ask Auron”");
      p("In Apple Shortcuts, tap +, name it Ask Auron and add these actions in order.");
      steps("Dictate Text · English · stop after a pause.",
        "Run Script from Scriptable · choose Auron. Set Parameter to Dictated Text. Leave Run in App off if shown.",
        "Speak Text · select the result of Run Script. Pick a downloaded British voice such as Daniel if available.");
      hint("For a time and battery check with no dictation, skip the first action and leave Parameter empty.");
      actions(["Next","phrase"],["Back","script"]);
    }else if(step==="phrase"||step==="orb-phrase"){
      vocal(step==="phrase"?"Ask Auron":"Open Auron");
    }else if(step==="test"||step==="test-orb"){
      const local=step==="test";
      title("Try it hands-free");
      p("Close Auron. Say “Hey Auron”, pause, then ask “What’s fifteen percent of eighty?” Listen for “twelve”.");
      if(local){
        p("Test again with Airplane Mode on and Wi-Fi off, then with the screen locked. Restore your connection afterwards.");
        hint("Apple Dictation may use the internet. Use the no-dictation version for a fixed briefing if offline questions fail. iOS can require an unlock even for shortcuts.");
      }else{
        p("Safari needs the same device, browser profile and voice pack that made your link. iOS may ask you to unlock or tap the mic.");
        hint("Delete the shortcut and revoke its link here to disable this method.");
      }
      actions(["Done",start],["Back",local?"phrase":"orb-phrase"]);
    }else if(step==="url"){
      title("Create “Open Auron”");
      steps("In Apple Shortcuts, tap + and name it Open Auron.",
        "Add URL. Paste your private link in the URL field.",
        "Add Open URLs. It should use the URL above. Run it in Safari.");
      hint("Only the voice launcher opens. Auron never takes commands from the link.");
      actions(["Next","orb-phrase"],["Back","orb"]);
    }else if(step==="orb"||step==="inactive"){
      title(step==="inactive"?"This link is inactive":"Wake the full orb");
      p("Use regular Safari on the iPhone. Enable English voice here and allow the mic first. The Home Screen app can have separate storage.");
      if(preferences().mode!=="english"){
        hint("After testing speech, return via … → Hey Auron → Full orb.");
        actions(["Set up voice",voiceOptions],["Back","choose"]);
      }else{
        hint("Your private link lets this Safari profile start listening when opened. Don’t share it. Apple may still require an unlock or a tap.");
        actions([wake.current()?"Copy private link":"Enable & copy link",async()=>{
          const address=wake.link();
          wakeGuide("url");await copyHere(address,"Private link copied.");
        }],["Back","choose"]);
      }
      if(wake.current())actions(["Revoke link",()=>{wake.revoke();wakeGuide("choose");toast("Voice link revoked.");}]);
    }else{
      title("Hey Auron");
      p("Let your iPhone listen for the wake phrase. Choose what happens next.");
      actions(["iPhone actions","actions"],["Quick answers","script"],["Full orb","orb"]);
      p("Quick answers use Apple Shortcuts and free Scriptable while Auron is closed. Ask about math, study plans or profit estimates. Private records stay in the orb.");
      hint("Full orb opens Safari and listens locally. iOS can require an unlock for either option. Apple Dictation may use the internet for quick answers.");
      if(preferences().mode==="english"){
        actions(["Listen here for 5 minutes",()=>talk(false,null,true)]);
        hint("Optional while this screen is visible. Say “Hey Auron” on its own and wait for Listening. Similar names can wake me too. Tap Stop to end.");
      }
      if(wake.current())actions(["Revoke voice link",()=>{wake.revoke();wakeGuide();toast("Voice link revoked.");}]);
    }
    body.scrollTop=0;
  }
  function outputOptions(){
    stopAudio();clearTimeout(followTimer);input.blur();panel("flow-setup","Playback  ·  On device");buttons();
    $("#phone-hint").hidden=true;
    add(body,"h2","Auron’s voice");
    const wrap=add(body,"label","Voice","reply-choice"),picker=add(wrap,"select");
    const detail=add(body,"small");
    const prefs=grid(body,"reply-prefs");
    let download=null;
    const delivery=select(prefs,"spoken-delivery","Delivery",{
      auto:"Automatic",gentle:"Reassuring",firm:"Firm",proud:"Encouraging",neutral:"Even",dry:"Dry wit"
    },replyVoice.delivery());
    delivery.onchange=()=>{stopAudio();replyVoice.setDelivery(delivery.value);};
    const speed=select(prefs,"spoken-pace","Pace",{0.85:"Relaxed",1:"Balanced",1.17:"Brisk"},String(voicePace()));
    speed.onchange=()=>{stopAudio();localStorage.setItem(paceKey,speed.value);};
    function refresh(){
      picker.replaceChildren();
      add(picker,"option","Auron · Human Voice").value="human";
      add(picker,"option","Auron · Expressive").value="expressive";
      add(picker,"option","Auron · British butler").value="british";
      add(picker,"option","Auron · Classic").value="classic";
      for(const v of replyVoice.installed())add(picker,"option",v.name+" · "+v.lang).value="device:"+v.voiceURI;
      picker.value=replyVoice.selected();
      if(picker.selectedIndex<0)picker.value="british";
      const acted=picker.value==="expressive",human=picker.value==="human";
      save.hidden=!human;
      delivery.parentElement.hidden=!(human||acted||picker.value==="british");
      const dry=delivery.querySelector('option[value="dry"]');
      dry.hidden=dry.disabled=!human;
      delivery.value=replyVoice.delivery();
      detail.textContent=human
        ?"A warm British voice. Automatic follows your words. Auron saves up to "+replyVoice.humanMb+" MB on this device. New replies can take several seconds."
        :acted
        ?"A British voice with more range. First play saves about "+replyVoice.expressiveMb+" MB. Each new line can take several seconds."
        :picker.value==="british"?"A quicker British voice. First play saves about "+replyVoice.mb+" MB. Try Expressive for more emphasis."
        :picker.value==="classic"?"The original Northern English voice. First play saves about "+replyVoice.classicMb+" MB."
        :"Your device marks this voice as local. iPhone Shortcuts has its own Speak Text voice setting.";
    }
    picker.onchange=()=>{
      stopAudio();progress.hidden=true;progress.textContent="";
      replyVoice.choose(picker.value);refresh();
    };
    const bar=grid(body,"flow-actions");
    const play=button(bar,"Preview voice",()=>{
      if(speech){stopAudio();return;}
      replyVoice.choose(picker.value);
      if(picker.value==="human"){
        speak(humanLines[delivery.value]||humanLines.auto,play);
        return;
      }
      const hour=new Date().getHours();
      const greeting=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";
      const samples={
        firm:"I'd check those figures again before you risk your money.",
        gentle:"You’ve been looking after everyone else. Who’s been looking after you?",
        proud:"You did it, sir. You earned every bit of that.",
        neutral:greeting+", sir. Shall we look at the numbers?",
        auto:"You don’t have to prove anything to me."
      };
      const acted=picker.value==="expressive"||picker.value==="british";
      speak(acted?samples[delivery.value]:greeting+", sir. Take your time. We’ll work it out together.",play);
    },"flow-link");
    button(bar,"Done",start,"flow-link subtle");
    const progress=add(body,"small");
    progress.id="reply-progress";progress.setAttribute("role","status");progress.hidden=true;
    const save=button(body,"Save voice offline",async()=>{
      if(download){download.abort();return;}
      stopAudio();
      const task=download=new AbortController();
      picker.disabled=play.disabled=true;
      save.textContent="Cancel download";progress.hidden=false;
      progress.textContent="Checking voice files…";
      try{
        await replyVoice.prepareHuman(task.signal,n=>{
          progress.textContent=n<100?"Saving voice · "+n+"%":"Preparing voice…";
        });
        if(!task.signal.aborted)progress.textContent="Human Voice is ready offline.";
      }catch(e){
        progress.textContent=task.signal.aborted?"Download paused. Saved parts will be reused.":e.message;
      }finally{
        picker.disabled=play.disabled=false;download=null;save.textContent="Save voice offline";
      }
    },"flow-link");
    refresh();
    button(body,"Microphone settings",voiceOptions,"flow-link");
    const note=add(body,"small","Voice choice stays on this device. If the British pack can’t start, Auron tries an installed local voice. ");
    const a=add(note,"a","Voice credits");a.href="/BUTLER-NOTICES.txt";a.rel="noopener noreferrer";a.target="_blank";
    const list=window.speechSynthesis;
    list?.addEventListener?.("voiceschanged",refresh);
    closeTask=()=>{download?.abort();list?.removeEventListener?.("voiceschanged",refresh);};
  }
  function disableDirect(){
    directTurn=false;resumeDirect=false;pendingMath=null;clearTimeout(followTimer);
    if(preferences().direct)savePrefs({...preferences(),direct:false,directSearch:false});
    start();toast("Just talk is off.");
  }
  function directSettings(){
    stopForAction();input.blur();panel("flow-setup","English · On device");buttons();
    const pref=preferences();
    add(body,"h2","Just talk");
    add(body,"p","Speak without tapping or saying a wake phrase. The mic starts when you open Auron, pauses during replies and stops when you leave.");
    add(body,"small","Ask in English at your usual pace. I’ll ask again if I miss a word. Nearby voices can trigger spoken answers. Audio stays here. Listening uses more battery.");
    const row=add(body,"label","","tap-setting");
    const search=add(row,"input");search.type="checkbox";search.checked=!!pref.directSearch;
    add(row,"span","Allow automatic web searches. Nearby speech could send search terms to public sites.");
    const bar=grid(body,"flow-actions");
    button(bar,pref.direct?"Resume":pref.mode==="english"?"Enable Just talk":"Enable Just talk · "+dictation.mb+" MB",
      ()=>talk(false,{...pref,mode:"english",direct:true,directSearch:search.checked},false,true),"flow-link");
    if(pref.direct)button(bar,"Turn off Just talk",disableDirect,"flow-link");
    button(bar,"Back",voiceOptions,"flow-link");
    add(body,"small","Allow the microphone. Wait for Listening, then speak. Say “stop listening” or tap the stop square to turn this off. iOS may need a tap to resume.");
  }
  function voiceOptions(){
    stopAudio();clearTimeout(followTimer);input.blur();panel("flow-setup","English · On device");buttons();
    const pref=preferences(),enabled=pref.mode==="english";
    add(body,"h2",enabled?"Voice settings":"Talk to Auron");
    add(body,"p",enabled?"Audio stays on this device. Public topics can be searched online. Tap the orb to end a conversation.":
      "Save English recognition once. Speak normally, even offline. Your audio stays here.");
    button(body,pref.direct?"Just talk · On":"Just talk · No wake phrase",directSettings,"flow-link");
    button(body,"Voice & preview",outputOptions,"flow-link");
    if(replyVoice.selected()==="british")add(body,"small","British butler · "+replyVoice.mb+" MB saved on first playback.");
    if(replyVoice.selected()==="expressive")add(body,"small","Expressive · "+replyVoice.expressiveMb+" MB saved on first playback.");
    if(replyVoice.selected()==="human")add(body,"small","Human Voice · up to "+replyVoice.humanMb+" MB. Check offline playback in Voice & preview.");
    if(replyVoice.selected()==="classic")add(body,"small","Classic · "+replyVoice.classicMb+" MB saved on first playback.");
    function choice(title,checked,name){
      const label=add(body,"label","","tap-setting");
      const box=add(label,"input");box.type="checkbox";box.checked=checked;
      add(label,"span",title);
      box.onchange=()=>{if(enabled)savePrefs({...preferences(),[name]:box.checked});};
      return box;
    }
    const tap=choice("Listen when I tap the orb",pref.orb,"orb");
    const follow=choice("Listen for 8 seconds after each reply in tap mode",pref.follow,"follow");
    const bar=grid(body,"flow-actions");
    button(bar,pref.direct?"Resume Just talk":enabled?"Start talking":"Enable voice · "+dictation.mb+" MB",
      ()=>talk(false,{...pref,mode:"english",orb:tap.checked,follow:follow.checked},false,!!pref.direct),"flow-link");
    if(enabled){
      button(bar,"Remove voice",async()=>{
        if(!confirm("Remove English recognition, the British voice and any private voice link? Your other data will stay."))return;
        wake.revoke();savePrefs({mode:"type",follow:false,orb:false});
        await Promise.all([dictation.erase(),replyVoice.erase()]);clearTopic();buttons();toast("English packs removed.");
      },"flow-link subtle");
    }else button(bar,"Type instead",()=>{
      if(pref.mode==="new")savePrefs({mode:"type",follow:follow.checked,orb:tap.checked});
      clearTopic();input.focus();
    },"flow-link subtle");
    button(body,"Set up Hey Auron",()=>wakeGuide(),"flow-link");
    const hint=add(body,"small","Nearby voices can trigger spoken answers. ");
    const credits=add(hint,"a","Speech credits");credits.href="/VOICE-NOTICES.txt";
    credits.rel="noopener noreferrer";credits.target="_blank";
  }
  async function talk(again=false,enable=null,waitForWake=false,direct=false){
    if(!canListen())return;
    clearTimeout(followTimer);
    stopAudio();
    directTurn=direct;
    if(!enable&&preferences().mode!=="english"){voiceOptions();return;}
    if(!isSecureContext||!navigator.mediaDevices?.getUserMedia){
      voiceError(Error("Open the secure Auron app to use your microphone."));return;
    }
    if(direct)remaining=0;
    else if(!again)remaining=5;
    else remaining--;
    input.value="";input.blur();quiet();toggleMenu(false);
    let status,details,context,session=null,active=true;
    const controller=new AbortController();
    const valid=()=>active&&recorder===cancel&&canListen();
    function cancel(){
      if(!active)return;
      active=false;controller.abort();session?.cancel();
      if(recorder===cancel)recorder=null;
      home.classList.remove("capture","flow-wait","just-talk");
      $("#aura").style.removeProperty("--input-level");buttons();
      if(!again&&home.classList.contains("flow-hear"))clearTopic();
    }
    function fail(e){if(!valid())return;cancel();voiceError(e);}
    function show(text){
      if(!valid())return;
      if(again||direct)input.placeholder=text;else status.textContent=text;
    }
    if(direct){
      if(!again)clearTopic();
      home.classList.add("just-talk");
    }else if(!again){
      panel("flow-hear","English");
      status=add(body,"h2","Starting voice…");status.setAttribute("role","status");
      details=add(body,"p",enable?"Keep Auron open while I save the voice.":"");
    }
    recorder=cancel;buttons();label(mic,"Cancel voice");mic.replaceChildren(icon("stop"));
    if(direct)show("Starting voice…");
    try{
      // Unlock playback in the initiating iOS tap, before any async loads.
      context=audioDevice();
      await dictation.prepare(controller.signal,n=>show(n===100?"Starting voice…":(enable?"Saving voice · ":"Loading voice · ")+n+"%"));
      if(!valid()){cancel();return;}
      if(enable&&!direct)savePrefs(enable);
      show("Starting microphone…");if(details)details.textContent="";
      session=captureEnglish({
        device:navigator.mediaDevices,context,engine:dictation,visible:valid,followUp:again,direct,
        ready(){
          if(direct&&enable)savePrefs(enable);
          home.classList.add("capture");
          label(mic,direct?"Stop listening and turn off Just talk":"Stop listening");
          show(direct?"Listening · Just talk":waitForWake?"Say “Hey Auron”":again?"Listening for a follow-up…":"Listening…");
          if(details)details.textContent=waitForWake?"Wait for “Listening…” before asking. On this screen for up to 5 minutes.":"Speak in English. Pause when you’re done.";
        },
        woke:waitForWake?()=>{
          if(!valid())return;
          show("Listening…");details.textContent="What’s on your mind?";
        }:null,
        level:x=>$("#aura").style.setProperty("--input-level",x.toFixed(2)),
        partial:text=>{if(again||direct)show(text||"Listening…");else details.textContent=text;},
        thinking(){
          home.classList.remove("capture");home.classList.add("flow-wait");
          show("Thinking…");label(mic,"Cancel voice");
        },
        done:(words,signal)=>{
          if(!valid())return;
          cancel();
          if(!words.length&&(!direct||signal?.speechLike&&(!missedAt||Date.now()-missedAt>15000))){
            missedAt=Date.now();pendingMath=null;
            talkReply("",{subject:"Listening",privateTurn:true,answer:humanLines.missed});
            return;
          }
          if(direct&&!words.length){
            // Do not speak into a quiet room or save background sounds.
            toast("I couldn’t make that out. Listening again…");
            talk(true,null,false,true);return;
          }
          missedAt=0;
          try{respondToVoice(words);}catch(error){reviewHeard(wording.transcript(words).text,error.message);}
        },
        fail,
        quiet(){if(!valid())return;cancel();if(!again)toast("Microphone off. Tap the mic to try again.");}
      });
    }catch(error){fail(error);}
  }
  function training(choice){
    stopAudio();input.blur();panel("flow-setup","Voice shortcuts");buttons();
    const rows=voices.read();
    const options={...tasks.phrases};
    for(const row of rows)if(row.query)options[row.command]=row.query;
    if(lastRequest){
      const slot=Object.keys(options).find(key=>options[key].toLowerCase()===lastRequest.toLowerCase())||
        voices.slots.find(key=>!Object.hasOwn(options,key));
      if(slot){options[slot]=lastRequest;choice??=slot;}
    }
    choice??=rows[0]?.command||"day";
    const custom=voices.slots.includes(choice);
    const picker=select(body,"orb-phrase","Choose a task",options,choice);
    picker.setAttribute("aria-label","Choose a voice task");
    const saved=rows.some(p=>p.command===choice);
    const status=add(body,"p",saved?"Ready. Select Use shortcuts to listen for your saved phrases.":"Optional shortcuts use three short recordings. Choose Voice settings for natural English.");
    status.setAttribute("role","status");
    const tapLabel=add(body,"label","","tap-setting");
    const tap=add(tapLabel,"input");tap.type="checkbox";tap.checked=rows.length?voices.auto():true;
    add(tapLabel,"span","Listen once when I tap the orb");
    tap.onchange=()=>{if(rows.length)try{voices.setTap(tap.checked);}catch(e){tap.checked=!tap.checked;report(e);}};
    const bar=grid(body,"flow-actions");
    if(rows.length)button(bar,"Use shortcuts",()=>{
      stopAudio();savePrefs({mode:"shortcuts",orb:tap.checked,follow:false});clearTopic();buttons();listenOnce();
    },"flow-link");
    let samples=[],capturing=false;
    const record=button(bar,saved?"Retrain":"Record 1 of 3",()=>{
      if(capturing){stopAudio();restore();status.textContent="Recording stopped.";return;}
      if(!persistent){status.textContent="Allow local storage before teaching a phrase.";return;}
      capturing=true;picker.disabled=true;tap.disabled=true;forget.disabled=true;
      status.textContent="Waiting for microphone access…";record.textContent="Stop";
      capture({
        ready:()=>status.textContent=custom?"Listening. Say your short phrase now.":"Listening. Say “"+tasks.phrases[choice]+"” now.",
        done:row=>{
          samples.push(row);
          if(samples.length<3){status.textContent="Got it. Say it again after tapping Record.";restore();return;}
          try{
            voices.enroll(choice,samples,tap.checked,custom?options[choice]:undefined);
            savePrefs({mode:"shortcuts",orb:tap.checked,follow:false});
            training(choice);toast("Shortcut saved on this device.");
          }catch(e){samples=[];restore();status.textContent=e.message;}
        },
        fail:e=>{restore();status.textContent=e.message;}
      });
    },"flow-link");
    function restore(){
      capturing=picker.disabled=tap.disabled=forget.disabled=false;
      record.textContent="Record "+(samples.length+1)+" of 3";
    }
    const forget=button(bar,"Forget",()=>{
      if(confirm("Forget this voice shortcut on this device?")){
        voices.forget(choice);training(choice);
      }
    },"flow-link subtle");
    forget.hidden=!saved;
    add(body,"small",(custom?"This request and its sound pattern stay here. ":"Only the sound pattern stays here. ")+"Anyone nearby can trigger a spoken reply while listening.");
    picker.onchange=()=>training(picker.value);
    closeTask=()=>{samples=[];};
  }
  function begin(topic){
    stopForAction();stopResearch();reviewJob?.abort();
    if(document.body.classList.contains("idle"))rest(false);
    input.value="";input.blur();buttons();panel("flow-setup",topic);
    home.classList.add("finding");
  }
  function choose(parent,title,note,fn){
    const b=button(parent,"",fn,"tool-choice");
    b.setAttribute("aria-label",title);
    const text=add(b,"span");
    add(text,"strong",title);add(text,"small",note);b.append(icon("next"));
  }
  function teach(){
    begin("Learning");
    add(body,"h2","Show me an example");
    const area=add(body,"textarea","","skill-data");
    area.rows=5;area.maxLength=80000;area.placeholder="Paste worked questions, a table or input → output pairs";
    area.setAttribute("aria-label","Examples or table");area.spellcheck=false;area.autocomplete="off";
    const hint=add(body,"small","I’ll choose a tool locally. Saving requires your approval.");
    hint.setAttribute("role","status");
    const next=button(grid(body,"flow-actions"),"Continue",()=>{
      const text=area.value.trim(),kind=Ultimate324.kind(text);
      if(kind==="weekly")venturePanel(text);
      else if(kind==="policy")skillPanel(false,text);
      else if(kind==="table")transferPanel(false,text);
      else if(kind==="procedure")learnPanel("guide",text);
      else if(kind==="questions"&&text.length<=6000)examplesPanel(text);
      else hint.textContent="Use a table with a header, or 8 worked examples separated by arrows. Keep questions under 6,000 characters.";
    });
    area.oninput=()=>{
      const name=({weekly:"Review weekly figures",policy:"Check a rule",procedure:"Check text procedure",questions:"Check worked questions",table:"Check numeric table"})[Ultimate324.kind(area.value)];
      next.textContent=name||"Continue";
    };
    button(next.parentElement,"Try a sample",()=>examplesPanel(),"flow-link");
  }
  function voiceMenu(){
    begin("Voice");
    choose(body,"Just talk","Hands-free while Auron is open",directSettings);
    choose(body,"Listening","Speech recognition and voice shortcuts",voiceOptions);
    choose(body,"Voice & preview","Choose a voice and hear a sample",outputOptions);
    choose(body,"Hey Auron","iPhone wake options",()=>wakeGuide());
    const detail=add(body,"details","","flow-evidence");
    add(detail,"summary","More voice controls");
    choose(detail,"Voice shortcuts","Train a phrase on this device",()=>training());
    choose(detail,"Advanced voice","Inspect saved voice commands",()=>voice());
  }
  let catalog;
  function find(initial=""){
    begin("Auron");
    catalog??=catalog324([
      ["Teach a skill","Choose a learner for my examples or data",teach],
      ["Examples","Learn calculations from worked questions",()=>examplesPanel()],
      ["Transfer lab","Learn a calculation from a numeric table",()=>transferPanel()],
      ["Learning lab","Practice, guides and saved procedures",()=>learnPanel()],
      ["Skill lab","Test saved calculations and transformations",()=>skillPanel()],
      ["Independent learning","Learn from history or measure a clock change",()=>skillPanel(false,"",true)],
      ["Autonomous cognition","See the rules I learned on my own",cognitionPanel],
      ["Reasoning lab","Review tested methods and evidence",()=>methodPanel()],
      ["Independent study","See progress or pause practice",studyPanel],
      ["Business lab","Analyze weekly performance and cash limits",()=>venturePanel()],
      ["Review offer","Check profit, margin and a lower sales scenario",()=>submit("review this offer")],
      ["Plan my day","Use saved priorities and available time",()=>submit("plan my day")],
      ["Research","Search a public topic and compare sources",()=>promptFor("Deep research ")],
      ["Web memory","Manage public searches and saved results",webSettings],
      ["Conversation","Talk through a decision or a feeling",()=>promptFor("I’m torn between ")],
      ["Voice","Hands-free listening, shortcuts and speech",voiceMenu],
      ["iPhone actions","Set up app actions and approvals",()=>wakeGuide("actions")],
      ["Settings and backup","Export or restore local records",settings],
      ["Installation and updates","Check the installed release",devices]
    ]);
    add(body,"h2","What do you need?");
    const query=add(body,"input","","skill-search");
    query.type="search";query.placeholder="Find a skill or describe a task";
    query.autocomplete="off";query.setAttribute("aria-label","Find a skill");
    query.value=typeof initial==="string"?initial.slice(0,100):"";query.maxLength=100;
    const results=add(body,"div","","tool-matches");
    function render(page=0){
      results.replaceChildren();
      const q=query.value.trim();
      const matches=q?catalog.search(q):["Review offer","Teach a skill","Research","Plan my day"].map(name=>catalog.search(name)[0]);
      const start=page*4;
      for(const row of matches.slice(start,start+4)){
        if(matches.some(other=>other!==row&&row.name===other.name))choose(results,row.note,row.name,row.open);
        else choose(results,row.name,row.note,row.open);
      }
      if(!matches.length)add(results,"p","Try one word like profit, study or voice.");
      if(matches.length>4){
        const nav=grid(results,"flow-actions");
        if(page)button(nav,"Previous",()=>render(page-1),"flow-link");
        if(start+4<matches.length)button(nav,"More matches",()=>render(page+1),"flow-link");
      }
      body.scrollTop=0;
    }
    query.oninput=()=>render();render();
  }
  function promptFor(prefix){
    clearTopic();input.value=prefix;input.focus();editing();
  }
  function explore(){find();}
  function init(){
    Object.assign(paths,{more:"M5 12h.1M12 12h.1M19 12h.1",sound:"M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8M19 5a10 10 0 0 1 0 14"});
    branch=add(home,"section","","flow-branch");branch.id="flow-branch";branch.hidden=true;
    branch.setAttribute("aria-label","Active subject");
    line=add(branch,"div","","flow-thread");line.setAttribute("aria-hidden","true");
    const ns="http://www.w3.org/2000/svg";
    const wire=document.createElementNS(ns,"svg");wire.setAttribute("viewBox","0 0 144 32");
    wire.setAttribute("preserveAspectRatio","none");
    const arc=document.createElementNS(ns,"path");arc.setAttribute("d","M 0 16 C 47 -8, 92 40, 144 16");
    arc.setAttribute("pathLength","1");wire.append(arc);line.append(wire);
    add(line,"span");body=add(branch,"div","","flow-body");
    more=label(button(form,"",()=>toggleMenu(controls.hidden),"icon","more"),"More options");
    more.id="flow-more";more.setAttribute("aria-controls","shortcuts");form.prepend(more);
    controls.hidden=true;
    const guide=$("#guide");guide.remove();
    const finder=$("#index");label(finder,"Find a skill");
    finder.append(document.createTextNode("Find a skill"));controls.prepend(finder);
    const voicesMenu=button(controls,"Voice",voiceMenu,"","sound");
    finder.after(voicesMenu,button(controls,"Web memory",webSettings,"","paths"));
    $("#settings").append(document.createTextNode("Settings and backup"));
    $("#local").append(document.createTextNode(" · Updates"));
    label($("#local"),"Installation and updates");
    label($("#domainLink"),"Find a skill");
    controls.addEventListener("click",e=>{if(e.target.closest("button"))toggleMenu(false);});
    document.addEventListener("pointerdown",e=>{
      if(!controls.hidden&&!controls.contains(e.target)&&!more.contains(e.target))toggleMenu(false);
    });
    document.addEventListener("keydown",e=>{
      if(e.key==="Escape"&&!controls.hidden){
        e.stopImmediatePropagation();e.preventDefault();toggleMenu(false);more.focus();
      }
    },true);
    input.oninput=editing;
    input.addEventListener("focus",()=>{
      directTurn=false;clearTimeout(followTimer);
      if(recorder||speech)stopAudio();
      if(!document.body.classList.contains("idle"))editing();
    });
    form.onsubmit=e=>{e.preventDefault();submit(input.value);};
    mic.onclick=()=>{
      try{
        if(recorder&&directTurn){disableDirect();return;}
        if(home.classList.contains("flow-setup")&&recorder){stopAudio();training();return;}
        if(recorder){stopAudio();return;}
        if(preferences().mode==="shortcuts")listenOnce();else talk(false,null,false,!!preferences().direct);
      }catch(e){issue(e);}
    };
    function leaveMic(){
      if(directTurn&&preferences().direct&&(recorder||speech||followTimer))resumeDirect=true;
      directTurn=false;pendingMath=null;
      clearTimeout(followTimer);remaining=0;
      if(workspace.hidden)stopAudio();
      dictation.dispose();
      replyVoice.dispose();
      if(workspace.hidden&&!home.classList.contains("wake-guide")&&(home.classList.contains("flow-setup")||home.classList.contains("flow-hear"))){
        stopAudio();clearTopic();buttons();
      }
    }
    function autoListen(){
      if(document.hidden||document.prerendering||location.hash||!preferences().direct||
         !workspace.hidden||recorder||speech||input.value||document.activeElement===input||!controls.hidden)return;
      const idle=document.body.classList.contains("idle");
      if(!idle&&!(resumeDirect&&canListen()&&!home.classList.contains("flow-setup")))return;
      resumeDirect=false;
      if(idle)expand(false);
      talk(!idle,null,false,true);
    }
    document.addEventListener("visibilitychange",()=>{if(document.hidden)leaveMic();else autoListen();});
    window.addEventListener("pageshow",autoListen);
    window.addEventListener("storage",e=>{
      if(e.key!==prefsKey&&e.key!==null)return;
      settingsVoice=null;
      if(directTurn&&!preferences().direct){directTurn=false;start();}
    });
    window.addEventListener("pagehide",leaveMic);
    window.addEventListener("hashchange",handleWake);
    setInterval(checkBusiness,60000);
    function reviewDue(){
      if(document.hidden||!persistent)return;
      try{
        const due=venture.tick();
        if(due)toast("Business lab · "+due+" local reviews due.");
      }catch{toast("Business review paused. Check stored figures.");}
    }
    setTimeout(reviewDue,4500);
    setInterval(reviewDue,15*60000);
    document.addEventListener("visibilitychange",reviewDue);
    const experiment=()=>{
      if(document.hidden)methods.cancel();
      else if(!study.status().paused){
        try{practice327();}catch{toast("Check the local record in Autonomous cognition.");}
        void methods.run();practiceSkills();
        if(persistent)strategies.advance(crypto.getRandomValues(new Uint32Array(1))[0]);
        if(persistent)try{transfer322.practice(crypto.getRandomValues(new Uint32Array(1))[0]);}
        catch{toast("Measurement paused. Check Transfer lab.");}
        if(persistent)try{learner318.advance(crypto.getRandomValues(new Uint32Array(1))[0]);}
        catch{toast("Local experiment paused. Open Learning lab to check your archive.");}
      }
    };
    setTimeout(experiment,3500);
    setInterval(experiment,15*60000);
    document.addEventListener("visibilitychange",experiment);
    window.addEventListener("pagehide",methods.cancel);
    background=makePublicStudy({store:()=>localStorage,
      enabled:()=>persistent&&webOn()&&!document.hidden&&navigator.onLine!==false&&!navigator.connection?.saveData&&!study.status().paused,
      receive:(nodes,entries)=>{study.usePublic(nodes);methods.usePublic(entries);}});
    const checkStudy=()=>{
      if(document.hidden){study.cancel();background.cancel();}
      else {void background.check();void study.check();}
    };
    setTimeout(()=>{study.train();checkStudy();},8000);
    setInterval(checkStudy,15*60000);
    document.addEventListener("visibilitychange",checkStudy);
    window.addEventListener("online",checkStudy);
    window.addEventListener("pagehide",study.cancel);
    window.addEventListener("pagehide",background.cancel);
    document.addEventListener("visibilitychange",checkBusiness);
    let saving=false,saved=false;
    async function prepareDefault(){
      if(saved||saving||document.hidden||preferences().mode==="type"||navigator.onLine===false||
         replyVoice.selected()!=="human"||navigator.connection?.saveData)return;
      saving=true;
      try{await replyVoice.saveDefault(new AbortController().signal);saved=true;}
      catch{/* Playback retries incomplete downloads and reports storage errors. */}
      finally{saving=false;}
    }
    window.addEventListener("online",prepareDefault);
    document.addEventListener("visibilitychange",prepareDefault);
    setTimeout(prepareDefault,1200);
    queueMicrotask(()=>{if(location.hash)handleWake();else autoListen();});
    orb.setAttribute("aria-controls","flow-branch branches workspace");
    reset();buttons();
  }
  return {open,reset,init,voices,clearVoice,find,mount};
})();
