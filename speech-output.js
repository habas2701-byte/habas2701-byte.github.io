/* Playback uses the local British renderer, or a specific voice the device
   explicitly marks local. There is no remote or browser-default voice path. */
function speechLines(text){
  let s=String(text).slice(0,1200).replace(/https?:\/\/\S+/gi,"link")
    .replace(/\b([01]?\d|2[0-3]):([0-5]\d)\b(?!:\d|\s*[ap]\.?m\b)/gi,(_,h,m)=>
      (+h%12||12)+(m==="00"?"":+m<10?" oh "+Number(m):" "+Number(m))+(+h>=12?" p.m.":" a.m."))
    .replace(/\b(COGS|CPA|CPC)\b/g,k=>({COGS:"cost of goods sold",CPA:"cost per acquisition",CPC:"cost per click"})[k])
    .replace(/[’‘]/g,"'").replace(/[”“*#_"<>]/g,"")
    .replace(/(\d),(?=\d{3}\b)/g,"$1").replace(/(\d)\s*%/g,"$1 percent")
    .replace(/(\d)\s*×/g,"$1 times ").replace(/(\d)\s*mins?\b/gi,"$1 minutes")
    .replace(/(\d)\s*(?:–|—|-)\s*(?=\d)/g,"$1 to ")
    .replace(/([€$£])\s*(\d+)(?:\.(\d{1,2})\b)?/g,(_,sign,main,frac="")=>{
      const unit=sign==="€"?"euro":sign==="$"?"dollar":"pound";
      const small=+frac.padEnd(2,"0");
      return main+" "+unit+(+main===1?"":"s")+(small?" and "+small+" "+
        (sign==="£"?(small===1?"penny":"pence"):(small===1?"cent":"cents")):"");
    })
    .replace(/\bROAS\b/g,"return on ad spend").replace(/\bCAC\b/g,"customer acquisition cost")
    .replace(/\bAI\b/g,"A I").replace(/\bvs\./gi,"versus")
    .replace(/\s*[·•|—–→\n]+\s*/g,", ").replace(/,\s*,/g,",").replace(/\s+/g," ").trim();
  const lines=[];
  // Bound memory use for the neural renderer. Never cut a price or a word.
  while(s&&lines.length<12){
    let n=0;
    for(const match of s.slice(0,84).matchAll(/[.?!](?=\s|$)/g)){
      if(match.index+1<s.length&&!/\s/.test(s[match.index+1]))continue;
      if(/\b(?:Mr|Mrs|Ms|Dr|Prof|St|e\.g|i\.e)\.$/i.test(s.slice(0,match.index+1)))continue;
      n=match.index+1;break;
    }
    if(!n&&s.length>80){
      const clause=s.lastIndexOf(", ",75)+1;
      n=clause>=16?clause:s.lastIndexOf(" ",74);
    }
    if(!n)n=s.length;
    if(n<0||n>130)break;
    let piece=s.slice(0,n).trim();
    if(lines.length&&lines.join(" ").length+piece.length>295)break;
    if(/[a-z0-9]/i.test(piece))lines.push(piece);
    s=s.slice(n).trim();
  }
  return lines;
}
// Interpret the reply, never the speaker's microphone, for delivery cues.
// Explicit danger or loss outranks punctuation and congratulatory words.
function replyDelivery(line,choice="auto",style="responsive"){
  if(["firm","gentle","proud","neutral"].includes(choice))return choice;
  const s=line.toLowerCase().replace(/[’‘]/g,"'");
  if(/\b(?:i'm listening|left out|disappointed|guilty|embarrassed|lonely|scared|ashamed|under pressure|both can be true|i misunderstood|that stings|miss your|you put in the work|ik luister|gecondoleerd|verdrietig|overweldigd|teleurgesteld|bezorgd)\b/.test(s))return "gentle";
  if(/\b(?:take (?:your|some) time|not (?:a |your )?failure|haven't failed|don't (?:need|have) to|you're not alone|look(?:ing)? after|it's okay|understand|sorry|tired|afraid|overwhelmed|difficult|hard day|bad day|long day|tough|worried|upset|slow down|rest|breathe|together|grief|hurt|exhausted|rough day)\b/.test(s))return "gentle";
  if(/\b(?:danger\w*|not safe|unsafe|risk\w*|careful|warning|incorrect|running out|loss|lose|over budget|wrong|problem|terrible idea|before you|avoid|never share|check (?:those|the|your)|cannot approve)\b/.test(s)||/^(?:stop|wait|hold on)\b/.test(s))return "firm";
  if(/\b(?:congratulations|well done|you (?:did it|earned|made it|won)|you've (?:earned|achieved|done it)|proud of|good news|great job|brilliant|excellent work|your first sale)\b/.test(s)&&!/\b(?:not|didn't|haven't|never|no)\b/.test(s))return "proud";
  return style==="bright"?"proud":style==="calm"?"gentle":"neutral";
}
function replyPause(line,pace,classic=false,delivery="neutral"){
  if(classic)return /[.?!]$/.test(line)?135:45;
  const ms=/\?$/.test(line)?360:/[.!]$/.test(line)?(line.length<=19?320:230):/[,;:]$/.test(line)?125:30;
  const weight=delivery==="gentle"?1.35:delivery==="firm"?1.22:delivery==="proud" ? .9:1;
  return Math.round(ms*weight/pace);
}
// All preview lines and quick conversational responses are original.
const humanLines={
  missed:"I heard you, but I missed the words. Try once more.",
  numbers:"Could you repeat the numbers and the operation?",
  checkName:"I missed part of the name. Who did you mean?",
  micPaused:"The microphone paused. Tap to try again.",
  unclear:"I didn't quite follow. Could you put it another way?",
  listening:"Yes, I can hear you.",
  thinking:"Let me check that.",
  operation:"Should I add, subtract, multiply or divide?",
  repeatTime:"Could you repeat the time?",
  repeatWords:"Could you say that again?",
  search:"Tap Search to look that up.",
  failedSearch:"I couldn't verify that.",
  auto:"You've been looking after everyone else. Who's been looking after you?",
  gentle:"You sound tired. Shall we leave it till tomorrow?",
  firm:"Now, hang on a minute. What if you're wrong?",
  proud:"You did it, sir. You earned every bit of that.",
  dry:"If I may, sir, that's a terrible idea. And I suspect you know it.",
  neutral:"I'm here. What's on your mind?",
  welcome:"You're very welcome, sir.",
  quiet:"I'm here. Take your time. There's no rush.",
  relief:"You know what? I'm proud of you.",
  finish:"That's the last step. How did it go?",
  remember:"Save this on this device?",
  teach:"Keep this answer for future questions?",
  share:"Choose an app to receive this reply.",
  changed:"I found a different value. Review the change before I archive the old one.",
  shortcut:"Check what this shortcut does before running it. It may make changes in other apps."
};
// Only respond to complete short utterances. Never swallow a substantive
// question, an action or an ambiguous statement such as "I didn't win".
function humanSmallTalk(clean){
  if(/^(thanks|thank you|thanks a lot|thank you very much)( auron)?$/.test(clean))return humanLines.welcome;
  if(/^(?:i'm|i am|i feel|i'm feeling|feeling) (?:really |very |so |a bit )?(?:tired|exhausted|worn out)$/.test(clean))return humanLines.gentle;
  if(/^(?:i'm|i am|i feel|i'm feeling) (?:so |really |a bit )?(?:overwhelmed|anxious|scared|upset|struggling)$|^i(?:'ve)? had a (?:rough|bad|hard) day$/.test(clean))return humanLines.quiet;
  if(/^(?:i|we) (?:finally )?(?:did it|made it|won)$/.test(clean))return humanLines.proud;
  if(/^i (?:finally )?(?:got the job|passed my exam|made my first sale)$/.test(clean))return humanLines.relief;
  return "";
}
// Use words the user has explicitly said to set a starting tone. Only
// sentence lengths and delivery labels accompany the reply into the worker.
function humanThoughts(text,choice="auto",style="responsive",question=""){
  const lines=speechLines(text),turns=[];
  const q=String(question).toLowerCase().replace(/[’‘]/g,"'");
  const askedForCare=/\b(?:(?:i'm|i am|i feel|feeling|i've been) (?:so |really |a bit )?(?:lost|anxious|scared|exhausted|struggling|sad|tired|overwhelmed|worried|lonely)|i (?:failed|lost)|rough day|bad day|hard week|i can't cope)\b/.test(q);
  const success=/\b(?:i (?:finally )?(?:did it|passed|made my first sale|got the job|won)|we did it|we won)\b/.test(q);
  const manual=["gentle","neutral","firm","proud","dry"].includes(choice);
  const priority=/\b(?:unsafe|danger\w*|not safe|urgent|stop now|don't send|never share|security risk)\b/i;
  const setback=/\b(?:(?:not|never|hardly) (?:really )?(?:proud|good news|a win)|(?:didn't|haven't|hasn't|no longer|not) (?:actually )?(?:made it|won|done it|earned|win|passed|worked|succeeded))\b/i;
  const moods=lines.map(line=>{
    if(manual)return choice;
    if(priority.test(line))return "firm";
    if(setback.test(line))return "gentle";
    if(!askedForCare&&/\b(?:if i may|i suspect you know|just a thought|between you and me|one small snag)\b/i.test(line))return "dry";
    if(/\b(?:take your time|there's no rush|take a minute)\b/i.test(line))return "gentle";
    const mood=replyDelivery(line);
    if(mood==="neutral")return null;
    if(mood==="proud"&&askedForCare)return "gentle";
    return mood;
  });
  let carry=askedForCare?"gentle":success?"proud":null;
  for(let i=0;i<lines.length;i++){
    const line=lines[i],last=turns.at(-1),next=moods[i+1];
    const setup=line.length<=31&&next&&!priority.test(lines[i+1]);
    const mood=moods[i]||(setup&&next)||carry||replyDelivery(line,"auto",style);
    // Let a short follow-up inherit the preceding thought, but don't
    // drag an earlier emotion into unrelated details or a different topic.
    carry=(moods[i]||(i===0&&carry))&&lines[i+1]?.length<=60?mood:null;
    const part={size:line.length,mood};
    if(last&&last.parts.length<3&&/[.?!]$/.test(last.text)&&
      last.text.length+1+line.length<=86&&
      (last.text+line).replace(/\D/g,"").length<=8){
      last.text+=" "+line;last.parts.push(part);
    }else turns.push({text:line,parts:[part]});
  }
  return turns;
}
// Static 24 kHz phrases generated from our own public UI strings. The
// download is identical for every device and never includes a query.
async function humanSample(host,pack,turn,signal){
  if(!pack||!host.crypto?.subtle||!host.fetch)return null;
  const key=JSON.stringify([turn.text,turn.parts.map(p=>p.mood)]);
  const slice=pack.index[key];
  if(!slice)return null;
  try{
    const response=await host.fetch(pack.path,{signal,credentials:"omit",redirect:"error",cache:"force-cache"});
    if(!response.ok||response.redirected)return null;
    const bytes=await response.arrayBuffer();
    const digest=await host.crypto.subtle.digest("SHA-256",bytes);
    if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,"0")).join("")!==pack.sha)return null;
    const [offset,length]=slice,view=new DataView(bytes,offset,length);
    return Float32Array.from({length:length/2},(_,i)=>view.getInt16(i*2,true)/32768);
  }catch{return null;}
}
function makeReplyVoice(host,pack,openAudio,notify){
  const key="auron.reply.voice.v2";
  const deliveryKey="auron.reply.delivery.v2";
  const main=makeSpeechEngine(pack,host,true);
  const classic=makeSpeechEngine(pack.classic,host,true);
  const expressive=makeSpeechEngine(pack.expressive,host,true);
  const human=makeSpeechEngine(pack.human,host,true);
  let pref="human",choice="auto";
  try{
    pref=host.localStorage.getItem(key)||pref;
    choice=host.localStorage.getItem(deliveryKey)||choice;
  }catch{}
  function setDelivery(id){
    choice=["firm","gentle","proud","neutral","dry"].includes(id)?id:"auto";
    try{host.localStorage.setItem(deliveryKey,choice);}catch{}
  }
  function choose(id){
    pref=id;
    try{host.localStorage.setItem(key,id);}catch{}
    if(id!=="british")main.dispose();
    if(id!=="classic")classic.dispose();
    if(id!=="expressive")expressive.dispose();
    if(id!=="human")human.dispose();
    if(id!=="human"&&choice==="dry")setDelivery("auto");
  }
  function installed(){
    try{
      const list=host.speechSynthesis?.getVoices()||[];
      const score=v=>(/^en[-_]GB/i.test(v.lang)?50:0)+
        (/\b(Daniel|Oliver|Arthur|Malcolm)\b/i.test(v.name)?32:0)+
        (/premium|enhanced/i.test(v.name)?12:0)+(v.default?2:0);
      return list.filter(v=>v.localService===true&&/^en($|[-_])/i.test(v.lang)&&v.voiceURI&&
        !/bells|bad news|good news|cellos|boing|zarvox|whisper|trinoids|bahh|wobble|hysterical|jester|organ|pipe organ|bubbles|superstar|grandpa|grandma|junior|ralph|albert|fred|deranged|kathy/i.test(v.name))
        .sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name));
    }catch{return [];}
  }
  function dispose(){main.dispose();classic.dispose();expressive.dispose();human.dispose();}
  async function erase(){
    pref="human";choice="auto";
    try{for(const k of [key,deliveryKey,"auron.reply.voice.v1","auron.reply.delivery.v1"])host.localStorage.removeItem(k);}catch{}
    dispose();
    await main.erase();
  }
  function speak(text,pace=1,style="responsive",pulse=()=>{},status=()=>{},question=""){
    const bank=pref==="classic"?classic:pref==="expressive"?expressive:pref==="human"?human:main;
    const detailed=bank===expressive||bank===human;
    const isPack=pref==="british"||pref==="classic"||detailed;
    const sampleRate=detailed?24000:22050;
    const turns=bank===human?humanThoughts(text,choice,style,question):null;
    const lines=turns?turns.map(t=>t.text):speechLines(text);
    const moods=turns?turns.map(t=>t.parts.at(-1).mood):lines.map(line=>replyDelivery(line,choice,style));
    if(!lines.length)throw Error("Choose a short English answer to read.");
    const rate=Math.min(1.17,Math.max(.82,Number(pace)||1));
    const paceFactor=bank===human?1:["calm","butler","measured"].includes(style) ? .96:style==="bright"?1.045:1;
    let closed=false,timer,deadline,source,request,native,played=false,context,instant;
    let startup,usingDevice=false;
    const attempted=new Set();
    const abort=new AbortController(),listeners=[];
    const node={onended:null,completed:false,stop:()=>finish(false),
      addEventListener(type,fn){if(type==="ended")listeners.push(fn);}};
    function finish(ok,message){
      if(closed)return;
      closed=true;node.completed=ok;
      clearTimeout(timer);clearTimeout(deadline);clearTimeout(startup);abort.abort();request?.cancel();
      status("");
      if(source){source.onended=null;try{source.stop();}catch{}source.disconnect();source=null;}
      if(native){native.onend=native.onerror=null;host.speechSynthesis.cancel();native=null;}
      pulse(null);
      if(message)notify(message);
      const end=()=>{node.onended?.();for(const f of listeners)f();};
      if(node.onended)end();else queueMicrotask(end);
    }
    function watchdog(ms){
      clearTimeout(deadline);
      deadline=setTimeout(()=>finish(false,"Audio paused. Tap the speaker to retry."),ms);
    }
    function device(id){
      const voice=installed().find(v=>"device:"+v.voiceURI===id);
      if(!voice||voice.localService!==true||!host.SpeechSynthesisUtterance){
        finish(false,"Choose an installed voice in Voice settings.");return;
      }
      usingDevice=true;clearTimeout(startup);attempted.add(id);
      const u=native=new host.SpeechSynthesisUtterance(lines.join(" "));
      u.voice=voice;u.lang=voice.lang;u.rate=.95*rate*paceFactor;u.pitch=.90;
      u.onstart=()=>{if(!closed&&native===u){played=true;pulse(.48);}};
      u.onboundary=()=>{if(!closed)pulse(.82);};
      u.onend=()=>{if(native===u){native=null;finish(true);}};
      u.onerror=()=>{
        if(closed||native!==u)return;
        native=null;
        const next=installed().find(v=>!attempted.has("device:"+v.voiceURI));
        if(!played&&next&&attempted.size<2){
          try{device("device:"+next.voiceURI);return;}catch{}
        }
        finish(false,"Tap the speaker, or choose another installed voice.");
      };
      watchdog(46000);host.speechSynthesis.speak(u);
    }
    function render(index){
      if(instant)return Promise.resolve(instant);
      return new Promise((resolve,reject)=>{
        request=bank.render(lines[index],{done:resolve,fail:reject,pace:rate*paceFactor,delivery:turns?.[index].parts??moods[index]});
      });
    }
    function fail(){
      if(closed)return;
      if(usingDevice)return;
      if(isPack&&!played&&installed().length){
        clearTimeout(startup);abort.abort();request?.cancel();status("");
        notify("British voice unavailable. Using an installed voice.");
        try{device("device:"+installed()[0].voiceURI);return;}catch{usingDevice=false;}
      }
      finish(false,"Speech paused. Check Voice settings or tap the speaker to retry.");
    }
    async function play(){
      if(!isPack){
        try{device(pref);}catch{finish(false,"Couldn’t start your installed voice. Tap to retry.");}
        return;
      }
      // Never leave a person waiting behind a model download when a
      // confirmed local voice is available. Do not start a second speaker
      // after any sound has started, even if a later sentence stalls.
      startup=setTimeout(()=>{
        if(!closed&&!usingDevice&&!played&&installed().length)fail();
      },4500);
      context=openAudio();
      watchdog(detailed?180000:80000);
      let announced=false;
      if(turns?.length===1&&rate*paceFactor===1){
        instant=await humanSample(host,pack.human.samples,turns[0],abort.signal);
        if(closed||usingDevice)return;
      }
      if(!instant)await bank.prepare(abort.signal,n=>{
        if(!closed&&!usingDevice&&detailed)status(n<100?"Loading voice · "+n+"%":"Preparing voice…");
        if(!closed&&!usingDevice&&!announced&&n<100&&host.navigator?.onLine!==false){
          announced=true;notify(bank===human?"Loading Human Voice…":detailed?"Loading Expressive…":"Loading the British voice…");
        }
      });
      if(closed||usingDevice)return;
      if(context.state!=="running"){
        clearTimeout(deadline);
        deadline=setTimeout(()=>{if(!usingDevice)fail();},3000);
        await context.resume();
        if(closed||usingDevice)return;
        if(context.state!=="running"){fail();return;}
      }
      const renderLimit=detailed?60000:18000;
      watchdog(renderLimit);
      let pending=render(0);
      // In a two-line reply the second sentence often carries the point.
      // Prepare both before speaking so the intervening pause stays intentional.
      let prepared;
      if(bank===expressive&&lines.length===2&&lines.join(" ").length<=80){
        status("Preparing speech…");
        const first=await pending;
        if(closed||usingDevice)return;
        watchdog(renderLimit);
        prepared=await render(1);
        if(closed||usingDevice)return;
        pending=Promise.resolve(first);
      }
      for(let i=0;i<lines.length;i++){
        if(detailed&&!instant)status("Preparing speech…");
        const samples=await pending;
        if(closed||usingDevice)return;
        status("");
        const buffer=context.createBuffer(1,samples.length,sampleRate);
        buffer.getChannelData(0).set(samples);
        const current=source=context.createBufferSource();
        current.buffer=buffer;current.playbackRate.value=bank===classic ? .93 : 1;
        current.connect(context.destination);
        const untilEnd=new Promise(resolve=>{current.onended=resolve;});
        const start=context.currentTime;
        watchdog(Math.max(10000,buffer.duration*2000+3000));
        current.start();played=true;clearTimeout(startup);
        const animate=()=>{
          if(closed||source!==current)return;
          const pos=Math.floor((context.currentTime-start)*sampleRate*current.playbackRate.value);
          let level=0;
          for(let j=pos;j<Math.min(pos+600,samples.length);j+=4)level+=Math.abs(samples[j]);
          pulse(Math.min(1,level/10));host.requestAnimationFrame(animate);
        };
        animate();
        // Keep only one chunk ahead. Start filling it during playback.
        if(i+1<lines.length){
          pending=prepared?Promise.resolve(prepared):render(i+1);
          pending.catch(()=>{});
        }
        await untilEnd;
        if(closed||usingDevice)return;
        source=null;current.disconnect();pulse(0);
        if(i+1<lines.length){
          watchdog(renderLimit);
          await new Promise(resolve=>{timer=setTimeout(resolve,replyPause(lines[i],rate*paceFactor,bank===classic,moods[i]));});
          if(closed||usingDevice)return;
        }
      }
      finish(true);
    }
    // Begin Web Audio inside the button gesture. The event handlers are
    // attached synchronously by the orb before any asynchronous completion.
    play().catch(fail);
    return node;
  }
  return {speak,choose,selected:()=>pref,installed,erase,dispose,mb:main.mb,classicMb:classic.mb,
    expressiveMb:expressive.mb,humanMb:human.mb,delivery:()=>choice,setDelivery,
    prepareHuman:(signal,progress)=>human.prepare(signal,progress),
    saveDefault:async(signal)=>{
      if(pref!=="human"||host.navigator?.onLine===false||host.navigator?.connection?.saveData)return;
      await human.prepare(signal,()=>{},true);
    }};
}
