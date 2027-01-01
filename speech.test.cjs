const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const {spawnSync}=require("node:child_process");
const read=name=>fs.readFileSync(name,"utf8");
const {app,pack,butler,hostFixture}=require("./speech-fixture.cjs");
const sources=["speech-engine.js","speech-input.js","spoken-request.js","orb-tasks.js","speech-output.js"].map(p=>read(p));
const roots=["Lab","Core","Mind","Planner","Ledger","Dialogue","Quantities"];
const blocks=roots.map(name=>{
  const a=app.indexOf("const "+name+"=(()=>{"),b=app.indexOf("\n})();",a);
  assert.ok(a>=0&&b>a);return app.slice(a,b+6);
});
const lib=vm.runInNewContext([...blocks,...sources,"({makeSpeechEngine,makeSpeechGate,captureEnglish,matchesAuronWake,makeReplyVoice,speechLines,replyPause,SpokenRequest,makeOrbTasks,"+roots.join(",")+"})"].join("\n"),
  {setTimeout,clearTimeout,AbortController,DOMException,Response,Blob,queueMicrotask});
const tasks=lib.makeOrbTasks(lib),R=lib.SpokenRequest;
const interpret=(raw,last)=>R.task(R.clean(raw),tasks,last);
test("The release ships the verified offline worker with no remote or browser transcription fallback",()=>{
  for(const s of sources)assert.ok(app.includes(s));
  assert.ok(app.includes(read("orb-ui.js")));
  assert.ok(!/\b(?:webkit)?SpeechRecognition\b/.test(app));
  assert.ok(!/speechSynthesis\b/.test(sources.slice(0,4).join("\n")),"input uses only the offline decoder");
  assert.ok(!app.includes("Speaker.synth("),"old oscillator is never used for replies");
  assert.ok(!app.replace(read("speech-output.js"),"").includes(".speechSynthesis.speak("));
  const [id,size]=pack.boot;
  const code=fs.readFileSync("dist/voice/"+id.slice(0,24)+".js");
  assert.equal(code.length,size);
  assert.equal(crypto.createHash("sha256").update(code).digest("hex"),id);
  assert.doesNotMatch(code.toString(),/\b(?:fetch|XMLHttpRequest|importScripts|WebSocket|eval)\b\s*\(|new Function\(/);
  assert.ok(code.toString().includes(read("speech-worker.js")));
  assert.match(read("dist/index.html"),/'wasm-unsafe-eval'/);
  assert.doesNotMatch(read("dist/index.html"),/'unsafe-eval'/);
});
test("Natural time blocks, topics and contextual edits need no templates from the user",()=>{
  for(const [text,minutes] of [
    ["Okay Auron, I've got half an hour, what should I do first?",30],
    ["Can you help me plan my next thirty five minutes",35],
    ["I have twenty five minutes to spare can you help me plan my day",25],
    ["Please give me a forty five minute plan",45],
    ["I've only got a quarter of an hour",15],
    ["How should I spend an hour and a half?",90],
    ["I have one hundred and twenty minutes free",120]]){
    assert.equal(interpret(text)?.minutes,minutes,text);
  }
  assert.equal(interpret("What should I do first today")?.kind,"day");
  assert.equal(interpret("make that fifty instead",{kind:"day"}).minutes,50);
  assert.equal(interpret("What about this month",{kind:"profit"}).period,"this month");
  assert.equal(interpret("What about this month"),null);
  assert.equal(interpret("How much money did I make last month?").period,"last month");
  assert.equal(interpret("Can you tell me what time it is?").kind,"time");
  assert.equal(interpret("How is my company doing right now?").kind,"review");
  assert.equal(interpret("Can you find some business opportunities for dog walking?").topic,"dog walking");
  assert.equal(interpret("I'm thinking of opening an online store selling climbing gear").topic,"climbing gear");
  assert.equal(interpret("What about hiking boots instead",{kind:"launch"}).topic,"hiking boots");
  assert.equal(interpret("Help me study biology").topic,"biology");
  assert.equal(interpret("Can you do some research on electric bikes?").topic,"electric bikes");
});
test("Spoken numbers, price scenarios, currency boundaries and explanations",()=>{
  assert.equal(R.clean("two thousand three hundred and sixty five point zero five dollars"),"$2365.05");
  const q="If I sell thirty shirts for twenty five euros each and they cost ten euros each what is my profit?";
  const scenario=interpret(q).sale;
  assert.equal(scenario.net,45000);
  assert.equal(lib.Dialogue.adjust(scenario,R.saleChange(R.clean("How about fifty?"))).sale.net,75000);
  assert.throws(()=>interpret(q.replace("ten euros","ten dollars")),/one currency/);
  assert.match(lib.Quantities.solve(R.clean("what is fifteen percent of two hundred euros"),{}).answer,/€30/);
  assert.equal(interpret("How much did I make last month?").kind,"profit");
  assert.equal(interpret("I have a problem with my website"),null);
});
test("Voice drafts are local, correctly dated and separate from any save",()=>{
  const reminder=q=>R.reminder(R.clean(q),"2026-03-20T19:40");
  assert.equal(reminder("remind me to call Sam in twenty five minutes").draft.when,"2026-03-20T20:05");
  assert.equal(reminder("remind me to study tomorrow at five p m").draft.when,"2026-03-21T17:00");
  assert.equal(reminder("remind me to leave tomorrow at eight").draft,undefined);
  assert.equal(reminder("remind me to leave today at five PM").draft,undefined);
  assert.equal(reminder("remind me to leave in zero minutes").draft,undefined);
  assert.equal(reminder("remind me to leave").draft,undefined);
  for(const q of ["Please send my results to Sam","Buy ten shares","don't plan my day","check my profit and transfer two euros","delete everything","run a script"]){
    assert.ok(R.risky(R.clean(q)),q);
    assert.equal(interpret(q),null);
  }
  assert.ok(R.stop("stop listening"));
  assert.ok(R.transcript([{word:"fifty",conf:.58},{word:"minutes",conf:1}]).review);
  assert.ok(!R.transcript([{word:"help",conf:.95},{word:"me",conf:1}]).review);
});
const next=()=>new Promise(r=>setImmediate(r));
test("An interrupted or corrupt install fails closed and cannot start listening",async()=>{
  const fixture=hostFixture(),engine=lib.makeSpeechEngine(pack,fixture.host);
  fixture.breakDownload();
  await assert.rejects(engine.prepare(new AbortController().signal),/interrupted/);
  assert.equal(engine.ready(),false);assert.equal(fixture.store.size,0);
  assert.throws(()=>engine.begin(48000,{}));
  const c=new AbortController();c.abort();
  await assert.rejects(engine.prepare(c.signal),/stopped/);
});
test("Real decoder compiles without dynamic JS and recognizes untrained audio after an offline restart",async t=>{
  const f=hostFixture(),engine=lib.makeSpeechEngine(pack,f.host);
  t.after(()=>engine.dispose());
  await engine.prepare(new AbortController().signal);
  const loaded=f.fetches;assert.ok(loaded>10);
  engine.dispose();f.host.navigator.onLine=false;
  await engine.prepare(new AbortController().signal);
  assert.equal(f.fetches,loaded);
  async function decode(samples,rate,wakeOnly=false){
    return new Promise((resolve,reject)=>{
      const turn=engine.begin(rate,{done:resolve,partial:()=>{},fail:reject,wakeOnly});
      for(let i=0;i<samples.length;i+=4096)turn.pcm(samples.slice(i,i+4096));
      turn.end();
    });
  }
  assert.deepEqual(await decode(new Float32Array(32000),16000),[]);
  for(const [phrase,ok] of [["hey auron",true],["hey there",false],["good morning",false]]){
    const raw=spawnSync("ffmpeg",["-v","error","-f","lavfi","-i","flite=text='"+phrase+"':voice=slt","-ar","16000","-ac","1","-f","s16le","-"]);
    if(raw.error?.code==="ENOENT"){t.diagnostic("FFmpeg unavailable for wake fixtures");break;}
    assert.equal(raw.status,0);
    const clip=new Float32Array(raw.stdout.length/2+24000);
    clip.set(Float32Array.from(new Int16Array(raw.stdout.buffer,raw.stdout.byteOffset,raw.stdout.length/2),x=>x/32768),8000);
    const words=await decode(clip,16000,true);
    assert.equal(lib.matchesAuronWake(words),ok,phrase+" "+JSON.stringify(words));
  }
  // No fixtures are passed to Auron during setup. Flite is only a test source.
  for(const [rate,phrase,kind] of [[48000,"i have twenty five minutes to spare can you help me plan my day","day"],
      [44100,"i want to start a business selling climbing gear","launch"],[16000,"what time is it","time"]]){
    const raw=spawnSync("ffmpeg",["-v","error","-f","lavfi","-i","flite=text='"+phrase+"':voice=slt","-ar",String(rate),"-ac","1","-f","s16le","-"],{maxBuffer:8000000});
    if(raw.error?.code==="ENOENT"){t.diagnostic("Install FFmpeg with Flite to test synthesized utterances");break;}
    assert.equal(raw.status,0,raw.stderr?.toString());
    const samples=Float32Array.from(new Int16Array(raw.stdout.buffer,raw.stdout.byteOffset,raw.stdout.length/2),x=>x/32768);
    const words=await new Promise((resolve,reject)=>{
      const source=mockMicrophone(rate);
      const capture=lib.captureEnglish({...source,engine,visible:()=>true,level(){},partial(){},thinking(){assert.equal(source.stopped(),1);},
        done:resolve,fail:reject,quiet:()=>reject(Error("Missed speech")),
        ready(){
          const block=new Float32Array(samples.length+rate*2);block.set(samples,Math.floor(rate*.3));
          for(let i=0;i<block.length;i+=4096)source.push(block.slice(i,i+4096));
        }});
      t.after(capture.cancel);
    });
    const decoded=R.transcript(words);
    assert.equal(decoded.review,false,decoded.text);
    assert.equal(interpret(decoded.text)?.kind,kind,decoded.text);
    if(kind==="day")assert.equal(interpret(decoded.text).minutes,25);
    if(kind==="launch")assert.equal(interpret(decoded.text).topic,"climbing gear");
  }
  assert.equal(f.fetches,loaded);
  engine.dispose();await engine.erase();assert.equal(f.store.size,0);
});

function mockMicrophone(rate=48000){
  let stopped=0;
  const track={stop(){stopped++;},addEventListener(){}};
  const processor={connect(){},disconnect(){}};
  const device={getUserMedia:async()=>({getTracks:()=>[track],getAudioTracks:()=>[track]})};
  const context={sampleRate:rate,state:"running",createMediaStreamSource:()=>({connect(){},disconnect(){}}),
    createScriptProcessor:()=>processor};
  return {device,context,stopped:()=>stopped,push:frame=>processor.onaudioprocess?.({inputBuffer:{getChannelData:()=>frame}})};
}
test("Natural speech cancellation, silence and a backgrounded app cannot leave a live track or act on stale audio",async()=>{
  const frames=new Float32Array(4096).fill(.07),silence=new Float32Array(4096);
  const options={ready(){},done(){assert.fail("no dispatch")},fail:assert.fail,level(){},thinking(){},partial(){},visible:()=>true};
  let late,lateTrack=0;
  const attempt=lib.captureEnglish({...options,context:{sampleRate:48000},device:{getUserMedia:()=>new Promise(res=>late=res)}});
  await next();attempt.cancel();late({getTracks:()=>[{stop(){lateTrack++}}]});await next();assert.equal(lateTrack,1);
  const src=mockMicrophone();
  let quiet=0;
  lib.captureEnglish({...options,...src,followUp:true,quiet:()=>quiet++,engine:{begin:()=>assert.fail("no speech")}});
  await next();
  for(let i=0;i<105;i++)src.push(silence);
  assert.equal(quiet,1);assert.equal(src.stopped(),1);
  const second=mockMicrophone();
  let visible=true,cancelled=0,sink;
  lib.captureEnglish({...options,...second,visible:()=>visible,engine:{begin(rate,handlers){
    sink=handlers;return {pcm(){},cancel(){cancelled++;},end(){assert.fail("interrupted");}};
  }}});
  await next();second.push(frames);second.push(frames);
  visible=false;second.push(frames);visible=true;sink.done([{word:"profit",conf:1}]);
  assert.equal(cancelled,1);assert.equal(second.stopped(),1);
  let denied;
  lib.captureEnglish({...options,...mockMicrophone(),fail:e=>denied=e,device:{getUserMedia:async()=>{throw {name:"NotAllowedError"};}}});
  await next();assert.match(denied.message,/access is off/);
});
test("A short natural pause keeps the same turn and a complete thought stops recording",()=>{
  const gate=lib.makeSpeechGate(48000,false),voice=new Float32Array(4096).fill(.014),silence=new Float32Array(4096);
  for(let i=0;i<8;i++)gate(voice);
  for(let i=0;i<10;i++)assert.equal(gate(silence).complete,false);
  gate(voice);let complete;
  for(let i=0;i<14;i++)complete=gate(silence).complete;
  assert.equal(complete,true);
});
test("The wake window never dispatches pre-wake audio, and only accepts a separate question",async()=>{
  const mic=mockMicrophone(16000);
  const words=s=>s.split(" ").map(word=>({word,conf:.99}));
  assert.equal(lib.matchesAuronWake(words("hey ron delete everything")),false);
  assert.equal(lib.matchesAuronWake([{word:"hey",conf:.1},...words("ron")]),false);
  const queries=["hey there","hey ron","what time is it"];
  let armed=0,done=[],ready=false;
  const engine={begin(rate,handlers){
    const q=queries.shift();
    assert.equal(!!handlers.wakeOnly,!!queries.length);
    return {cancel(){},pcm(){},end(){handlers.done(words(q));}};
  }};
  const session=lib.captureEnglish({...mic,engine,visible:()=>true,ready(){ready=true;},woke(){armed++;},
    level(){},thinking(){},partial:assert.fail,fail:assert.fail,quiet:assert.fail,done:w=>done.push(w)});
  await next();assert.ok(ready);
  const push=(n,volume)=>{for(let i=0;i<n;i++)mic.push(new Float32Array(4096).fill(volume));};
  push(56,0);
  push(3,.1);push(4,0);assert.equal(armed,0);assert.equal(done.length,0);
  push(3,.1);push(4,0);assert.equal(armed,1);assert.equal(done.length,0);
  push(5,.1);push(6,0);
  assert.deepEqual(done,[words("what time is it")]);assert.equal(mic.stopped(),1);
  session.cancel();
});
test("A URL launch releases the mic if Safari blocks audio resume",async()=>{
  const mic=mockMicrophone();
  mic.context.state="suspended";mic.context.resume=()=>new Promise(()=>{});
  const err=await new Promise(resolve=>lib.captureEnglish({...mic,visible:()=>true,fail:resolve,done:assert.fail,ready:assert.fail}));
  assert.match(err.message,/Tap the mic/);assert.equal(mic.stopped(),1);
});
test("The real British renderer plays arbitrary text after an offline restart, with no voice service",async t=>{
  const fixture=hostFixture(true),host=fixture.host;
  const engine=lib.makeSpeechEngine(butler,host,true);
  t.after(()=>engine.dispose());
  await engine.prepare(new AbortController().signal);engine.dispose();
  const n=fixture.fetches;assert.ok(n>2);host.navigator.onLine=false;
  await engine.prepare(new AbortController().signal);
  const render=text=>new Promise((done,fail)=>engine.render(text,{done,fail}));
  const clip=await render("How may I help you today?");
  assert.ok(clip.length>15000&&clip.length<160000);
  assert.ok(clip.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  assert.ok(clip.some(x=>Math.abs(x)>.05));
  assert.notDeepEqual(clip,await render("Of course."));
  const duration=async pace=>(await new Promise((done,fail)=>engine.render("You have time to make that decision.",{done,fail,pace}))).length;
  assert.ok(await duration(.85)>await duration(1.17),"phoneme timing responds to the pace control");
  assert.equal(fixture.fetches,n);
  engine.dispose();
  fixture.host.navigator.onLine=true;
  const classic=lib.makeSpeechEngine(butler.classic,fixture.host,true);
  t.after(()=>classic.dispose());
  await classic.prepare(new AbortController().signal);
  assert.equal(fixture.fetches,n+butler.classic.files.find(f=>f.name==="weights").parts.length,"reuse local code and runtime");
  fixture.host.navigator.onLine=false;
  const original=await new Promise((done,fail)=>classic.render("Good evening.",{done,fail}));
  assert.ok(original.length>6000&&original.some(x=>Math.abs(x)>.05));
  classic.dispose();
  await engine.erase();assert.equal(fixture.store.size,0);
  await assert.rejects(engine.prepare(new AbortController().signal),/missing/);
});
test("Choice of device speech excludes remote and novelty voices, cancellation never signals success",async()=>{
  const voices=[{name:"Daniel",localService:false,voiceURI:"remote",lang:"en-GB"},
    {name:"Bells",localService:true,voiceURI:"bad",lang:"en-US"},
    {name:"Oliver Enhanced",localService:true,voiceURI:"apple",lang:"en-GB"}];
  const played=[],warnings=[];
  const h={SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},speechSynthesis:{
    getVoices:()=>voices,cancel(){},speak(utterance){played.push(utterance);}
  }};
  const speaker=lib.makeReplyVoice(h,butler,assert.fail,s=>warnings.push(s));
  assert.equal(speaker.installed().length,1);
  speaker.choose("device:remote");
  let endCount=0;
  let node=speaker.speak("Private text.");node.onended=()=>endCount++;
  await next();assert.equal(played.length,0);assert.equal(endCount,1);assert.equal(node.completed,false);
  speaker.choose("device:apple");
  node=speaker.speak("Today’s profit is €12.50.");node.onended=()=>endCount++;
  assert.equal(played[0].voice,voices[2]);assert.match(played[0].text,/12 euros and 50 cents/);
  const stale=played[0].onend;
  node.stop();stale();assert.equal(endCount,2);assert.equal(node.completed,false);
  node=speaker.speak("How may I help?");played[1].onend();assert.equal(node.completed,true);
  assert.equal(warnings.length,1);
});
test("Playback schedules locally rendered audio and cancels outstanding chunks without replay",async()=>{
  const buffers=[],started=[],renders=[],events=[],speeds=[];
  const bank={ready:()=>true,mb:20,prepare:async()=>{},render(text,handlers){
    renders.push(text);speeds.push(handlers.pace);setImmediate(()=>handlers.done(new Float32Array(8000)));return {cancel(){}};
  }};
  const create=vm.runInNewContext(read("speech-output.js")+"\nmakeReplyVoice",{makeSpeechEngine:()=>({...bank,dispose(){}}),setTimeout,clearTimeout,AbortController,queueMicrotask});
  const ac={state:"running",currentTime:0,createBuffer(ch,n,sr){buffers.push([ch,n,sr]);return {getChannelData:()=>new Float32Array(n),duration:n/sr};},
    createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},start(){started.push(this);},stop(){this.stopped=true;}};}};
  const voice=create({requestAnimationFrame(){},navigator:{onLine:false}},butler,()=>ac,assert.fail);
  voice.choose("british");
  const node=voice.speak("Of course, I can help with that. What is your priority now?",.85);
  node.onended=()=>events.push("done");
  await next();await next();
  assert.equal(started.length,1);assert.equal(renders.length,2);
  assert.equal(started[0].playbackRate.value,1);
  assert.deepEqual(speeds,[.85,.85]);
  assert.deepEqual(buffers[0],[1,8000,22050]);
  node.stop();await next();assert.deepEqual(events,["done"]);assert.equal(node.completed,false);
  assert.equal(started[0].stopped,true);assert.equal(started.length,1);
});
test("The butler keeps short thoughts apart, preserves prices and paces questions",()=>{
  assert.deepEqual(Array.from(lib.speechLines("Good evening, sir. Take your time. We’ll work it out together.")),
    ["Good evening, sir.","Take your time.","We'll work it out together."]);
  assert.deepEqual(Array.from(lib.speechLines("Dr. Lee expects £12.50. Shall we check it?")),
    ["Dr. Lee expects 12 pounds and 50 pence.","Shall we check it?"]);
  assert.ok(lib.replyPause("My advice?",1)>lib.replyPause("My advice,",1));
  assert.ok(lib.replyPause("Good evening.",.85)>lib.replyPause("Good evening.",1.17));
  assert.equal(lib.replyPause("Good evening.",1,true),135);
  assert.ok(app.includes("Auron · British butler")&&app.includes("Auron · Classic"));
});
test("Use the trained English vowel pairs and keep quiet consonants near the edge of a phrase",()=>{
  const worker=read("butler-worker.js");
  const source=worker.slice(worker.indexOf("  function appendPhones"),worker.indexOf("  async function generate"));
  const symbols=JSON.parse(read("butler-symbols.json"));
  const {appendPhones,trimRoom,contour}=vm.runInNewContext(source+"\n({appendPhones,trimRoom,contour})",{britishSymbols:symbols});
  for(const [word,sound] of [["tˈaɪm","aɪ"],["haʊ","aʊ"],["bɔɪ","ɔɪ"],["weɪt","eɪ"],["noʊ","oʊ"]]){
    const seq=[];appendPhones(seq,word);assert.ok(seq.includes(symbols[sound][0]),word);
  }
  const input=new Float32Array(40000);
  input.fill(.002,5000,5750);input.fill(.1,5800,29200);input.fill(.002,29200,29800);
  const piece=trimRoom(input);
  assert.ok(piece.length<30000&&piece.length>24800);assert.ok(piece.includes(Math.fround(.002)));
  assert.throws(()=>trimRoom(new Float32Array(9000)),/No speech/);
  const question=contour(piece,"Ready?"),statement=contour(piece,"Ready.");
  assert.ok(question.length<statement.length);
  assert.ok(statement.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
});
test("Automatic delivery follows the words of a reply and honours an override",()=>{
  const delivery=vm.runInNewContext(read("speech-output.js")+"\nreplyDelivery");
  for(const [text,expected] of [
    ["Well done, sir!","proud"],["Do not risk your savings!","firm"],
    ["You’re not alone.","gentle"],["Here are your totals.","neutral"],
    ["Who’s been looking after you?","gentle"],["Stop before you spend that.","firm"],
    ["You didn't make your first sale.","neutral"],["Good news? Check your risk first!","firm"]]){
    assert.equal(delivery(text),expected);
    assert.equal(delivery(text,"gentle"),"gentle");
  }
  assert.ok(lib.replyPause("Have a rest.",1,false,"gentle")>lib.replyPause("Have a rest.",1,false,"proud"));
});
test("The expressive voice plans an accent on the right word, including final questions",()=>{
  const symbols=JSON.parse(read("expression-pack.json")).vocab;
  const {actingPlan,actingFocus}=vm.runInNewContext(
    read("expression-worker.js")+"\n({actingPlan,actingFocus})",{stageSymbols:symbols});
  assert.equal(actingFocus(["your","first","sale"],"proud"),1);
  assert.equal(actingFocus(["you","did","it","sir"],"proud"),1);
  assert.equal(actingFocus(["if","i","may","that's","a","terrible","idea"],"firm"),5);
  const a=actingPlan("hˈuːz lˈʊkɪŋ ˈɑːftə jˈuː?","Who's looking after you?","gentle",1);
  const b=actingPlan("hˈuːz lˈʊkɪŋ ˈɑːftə jˈuː.","Who's looking after you.","gentle",1);
  assert.equal(a.ids.length,a.speed.length);assert.equal(a.ids.length,a.accent.length);
  assert.ok(a.accent.at(-4)>b.accent.at(-4));
  assert.ok(a.speed.at(-4)<a.speed[2]);
  assert.ok(a.volume.at(-4)>1.1);
  assert.throws(()=>actingPlan("k".repeat(240),"a","proud",1),/phrase/);
});
test("The expressive pack is opt-in. The local worker speaks new words after offline restart and forgets them on dispose",async t=>{
  const fixture=hostFixture(true),host=fixture.host,values=new Map();
  host.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};
  const instance=()=>lib.makeReplyVoice(host,butler,assert.fail,assert.fail);
  const speaker=instance();
  assert.equal(speaker.selected(),"human");
  assert.equal(speaker.delivery(),"auto");
  speaker.choose("expressive");speaker.setDelivery("firm");
  assert.equal(instance().selected(),"expressive");assert.equal(instance().delivery(),"firm");
  assert.equal(fixture.fetches,0);
  const engine=lib.makeSpeechEngine(butler.expressive,host,true);
  t.after(()=>engine.dispose());
  await engine.prepare(new AbortController().signal);
  const n=fixture.fetches;assert.ok(n>10);engine.dispose();host.navigator.onLine=false;
  await engine.prepare(new AbortController().signal);
  const render=delivery=>new Promise((done,fail)=>engine.render("One last thing, sir.",{done,fail,delivery}));
  const sample=await render("firm");
  assert.ok(sample.length>10000&&sample.length<100000);
  assert.ok(sample.some(x=>Math.abs(x)>.04));
  assert.ok(sample.every(x=>Number.isFinite(x)&&Math.abs(x)<=1));
  assert.deepEqual(sample,await render("firm"));
  assert.notDeepEqual(sample,await render("gentle"));
  assert.equal(n,fixture.fetches);
  engine.dispose();await speaker.erase();
  assert.equal(values.size,0);assert.equal(fixture.store.size,0);
  await assert.rejects(engine.prepare(new AbortController().signal),/missing/);
});
test("Two short expressive lines are ready before the first sound. Cancellation prevents both",async()=>{
  const ready=[],started=[],rates=[],changes=[],pending=[];
  const create=vm.runInNewContext(read("speech-output.js")+"\nmakeReplyVoice",{
    makeSpeechEngine:pack=>({
      dispose(){},prepare:async()=>{},
      render(line,h){
        assert.equal(pack,butler.expressive);ready.push(h.delivery);pending.push(h.done);
        return {cancel(){}};
      }
    }),setTimeout,clearTimeout,AbortController,queueMicrotask
  });
  const ac={state:"running",currentTime:0,createBuffer(ch,n,sr){rates.push(sr);
    return {getChannelData:()=>new Float32Array(n),duration:n/sr};},
    createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},stop(){},start(){started.push(this);}};}};
  const speaker=create({requestAnimationFrame(){},navigator:{onLine:false}},butler,()=>ac,assert.fail);
  speaker.choose("expressive");
  const play=()=>speaker.speak("Well done, sir. You can rest now.",1,"responsive",()=>{},x=>changes.push(x));
  const utterance=play();await next();
  const complete=async()=>{pending.shift()(new Float32Array(5000));await next();};
  await complete();assert.equal(started.length,0);
  assert.deepEqual(ready,["proud","gentle"]);
  utterance.stop();await complete();assert.equal(started.length,0);assert.equal(changes.at(-1),"");
  const ok=play();await next();await complete();await complete();
  assert.equal(started.length,1);started[0].onended();
  await new Promise(resolve=>setTimeout(resolve,355));
  assert.equal(started.length,2);started[1].onended();await next();
  assert.equal(ok.completed,true);assert.deepEqual(rates,[24000,24000]);
});
const human=vm.runInNewContext(read("speech-output.js")+"\n({humanLines,humanThoughts,humanSmallTalk,humanSample})");
test("Human Voice follows emotion across short lines, keeps prices intact, and respects a manual delivery",()=>{
  const plan=human.humanThoughts;
  const moods=(...args)=>Array.from(plan(...args).flatMap(turn=>turn.parts.map(p=>p.mood)));
  assert.deepEqual(moods(human.humanLines.auto),["gentle","gentle"]);
  assert.deepEqual(moods(human.humanLines.dry),["dry","dry"]);
  assert.deepEqual(moods(human.humanLines.proud),["proud","proud"]);
  assert.deepEqual(moods("We can talk. What's on your mind?","auto","responsive","I'm so tired"),["gentle","gentle"]);
  assert.deepEqual(moods("I'm sorry. This is dangerous."),["gentle","firm"]);
  assert.deepEqual(moods("I'm not proud of you."),["gentle"]);
  assert.deepEqual(moods("I understand. You did it!","neutral"),["neutral","neutral"]);
  assert.deepEqual(moods("You did it! You can rest now."),["proud","gentle"]);
  const text="Dr. Harris expects £83.50. Is that correct? Will you check? A later sentence is separate.";
  const turns=plan(text);
  assert.equal(turns.map(t=>t.text).join(" "),lib.speechLines(text).join(" "));
  assert.match(turns[0].text,/83 pounds and 50 pence/);
  assert.equal(turns.length,2);
  assert.ok(turns.every(t=>t.parts.length<=3&&t.text.length<=86));
  assert.equal(plan("Is that all? Just a moment.").length,1);
});
test("Human quick replies only accept standalone comments",()=>{
  for(const [request,id] of [["I'm so tired","gentle"],["Thank you","welcome"],["I finally did it!","proud"],["I had a hard day","quiet"],["I passed my exam","relief"]])
    assert.equal(human.humanSmallTalk(R.clean(request)),human.humanLines[id],request);
  for(const request of ["I didn't win","I'm not tired","I'm exhausted but how much profit did we make?","thanks now send a message","I did it wrong","I lost"])
    assert.equal(human.humanSmallTalk(R.clean(request)),"",request);
});
test("Every included take plays offline from one static file, without loading the speech worker or sending personal text",async()=>{
  const samples=butler.human.samples,recordings=fs.readFileSync("dist"+samples.path);
  const bytes=recordings.buffer.slice(recordings.byteOffset,recordings.byteOffset+recordings.byteLength);
  const host={crypto:crypto.webcrypto,async fetch(path,opts){
    assert.equal(path,samples.path);assert.equal(opts.credentials,"omit");assert.equal(opts.redirect,"error");
    assert.ok(!opts.body);return {ok:true,arrayBuffer:async()=>bytes};
  }};
  let used=0;
  for(const [name,text] of Object.entries(human.humanLines)){
    const turn=human.humanThoughts(text,["firm","gentle","neutral","proud","dry"].includes(name)?name:"auto");
    assert.equal(turn.length,1);
    const pcm=await human.humanSample(host,samples,turn[0]);
    assert.ok(pcm&&pcm.length>24000&&pcm.some(x=>Math.abs(x)>.1),name);
    used+=pcm.length*2;
  }
  assert.equal(used,recordings.length);
  const check=(text,delivery)=>human.humanSample(host,samples,human.humanThoughts(text,delivery)[0]);
  assert.equal(await check("I'm here. What's on your mind, Jamie?"),null);
  assert.equal(await check(human.humanLines.neutral,"proud"),null);
  new Uint8Array(bytes)[42]^=1;
  assert.equal(await check(human.humanLines.neutral),null,"bad file must fall back to local synthesis");
});
test("Human Voice can preview with an empty model cache and cancel before playback",async()=>{
  const samples=butler.human.samples,started=[],values=new Map();
  const host={crypto:crypto.webcrypto,navigator:{onLine:false},requestAnimationFrame(){},
    localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)},
    fetch:async path=>{assert.equal(path,samples.path);return new Response(fs.readFileSync("dist"+path));}};
  const ac={state:"running",currentTime:0,createBuffer(ch,n,sr){
      assert.equal(sr,24000);return {getChannelData:()=>new Float32Array(n),duration:n/sr};},
    createBufferSource(){return {playbackRate:{},connect(){},disconnect(){},stop(){},
      start(){started.push(this);setImmediate(()=>this.onended?.());}};}};
  const speaker=lib.makeReplyVoice(host,butler,()=>ac,assert.fail);
  speaker.choose("human");
  const play=()=>speaker.speak(human.humanLines.auto,1,"responsive",()=>{},()=>{},"private note");
  const stopped=play();stopped.stop();assert.equal(stopped.completed,false);
  const active=play();
  await new Promise(resolve=>active.onended=resolve);
  assert.ok(active.completed);assert.equal(started.length,1);
  assert.ok(!JSON.stringify([...values]).includes("private note"));
  speaker.setDelivery("dry");speaker.choose("british");assert.equal(speaker.delivery(),"auto");
  speaker.dispose();
});
test("The actual Human worker reuses Expressive, restarts offline, and renders new speech in one pass",async t=>{
  const f=hostFixture(true),host=f.host;
  const expr=lib.makeSpeechEngine(butler.expressive,host,true);
  const engine=lib.makeSpeechEngine(butler.human,host,true);
  t.after(()=>{engine.dispose();expr.dispose();});
  const signal=new AbortController().signal;
  await expr.prepare(signal);expr.dispose();
  const before=f.fetches;
  await engine.prepare(signal);assert.equal(f.fetches,before+1);
  engine.dispose();host.navigator.onLine=false;await engine.prepare(signal);
  const [turn]=human.humanThoughts("One more cup? The kettle's on.");
  assert.equal(turn.parts.length,2);
  const render=()=>new Promise((done,fail)=>engine.render(turn.text,{done,fail,delivery:turn.parts}));
  const audio=await render();
  assert.ok(audio.length>24000&&audio.length<160000);
  assert.ok(audio.every(v=>Number.isFinite(v)&&Math.abs(v)<1));
  assert.ok(audio.some(v=>Math.abs(v)>.12));
  assert.deepEqual(audio,await render());assert.equal(f.fetches,before+1);
  await engine.erase();assert.equal(f.store.size,0);
});
test("A soft pause uses silence at a sentence boundary and leaves continuous sound intact",()=>{
  const {humanPauses}=vm.runInNewContext(read("human-worker.js")+"\n({humanPauses})");
  const sound=new Float32Array(18000).fill(.25),d=[8,2,2,18],gaps=[{token:2,ms:310}];
  const before=sound.slice();
  assert.equal(humanPauses(sound,d,0,gaps),sound);
  assert.deepEqual(sound,before);
  sound.fill(0,4800,7200);
  const extended=humanPauses(sound,d,0,gaps);
  assert.equal(extended.length,18000+5040);
  assert.deepEqual(Array.from(extended.slice(0,4800)),Array.from(before.slice(0,4800)));
  assert.ok(extended.slice(4800,4800+7440).every(v=>v===0));
  assert.ok(extended.slice(-10800).every(v=>v===.25));
});
test("Voice controls switch delivery, preview, save and cancel without changing the existing choices",async()=>{
  const src=read("orb-ui.js"),controls=[],played=[],dry={},body={},prefs=new Map();
  function add(parent,tag,textContent){
    const c={parentElement:parent,tag,textContent,replaceChildren(){},querySelector(){return dry;},setAttribute(){}};
    controls.push(c);return c;
  }
  const nop=()=>{},values={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
  const replyVoice=lib.makeReplyVoice({localStorage:values},butler,assert.fail,assert.fail);
  let aborted=false;
  replyVoice.prepareHuman=async(signal,progress)=>{progress(50);await next();aborted=signal.aborted;};
  const ctx={replyVoice,body,clearTimeout,followTimer:null,stopAudio:nop,input:{blur:nop},panel:nop,buttons:nop,$:()=>({}),
    add,grid:add,select:(parent,name,label,items,value)=>Object.assign(add({},name,label),{value}),
    button:(parent,text,click)=>Object.assign(add(parent,"button",text),{click}),
    speech:null,speak:s=>played.push(s),voicePace:()=>1,humanLines:human.humanLines,
    AbortController,window:{},start:nop,voiceOptions:nop,closeTask:null};
  vm.runInNewContext(src.slice(src.indexOf("  function outputOptions()"),src.indexOf("  function voiceOptions()"))+"\noutputOptions()",ctx);
  const picker=controls.find(c=>c.tag==="select"),delivery=controls.find(c=>c.tag==="spoken-delivery");
  const preview=controls.find(c=>c.textContent==="Preview voice"),save=controls.find(c=>c.textContent==="Save voice offline");
  const progress=controls.find(c=>c.id==="reply-progress");
  assert.equal(picker.value,"human");
  picker.value="classic";picker.onchange();assert.ok(save.hidden&&dry.disabled);
  picker.value="human";picker.onchange();assert.ok(!save.hidden&&!dry.disabled);
  preview.click();delivery.value="dry";delivery.onchange();preview.click();
  assert.deepEqual(played,[human.humanLines.auto,human.humanLines.dry]);
  const pending=save.click();assert.ok(preview.disabled);await pending;
  assert.match(progress.textContent,/ready offline/);assert.equal(preview.disabled,false);
  const again=save.click();ctx.closeTask();await again;assert.ok(aborted);
  picker.value="expressive";picker.onchange();
  assert.ok(save.hidden&&dry.disabled);assert.equal(delivery.value,"auto");
});

test("Just talk waits through long silence and releases the mic before answering",async()=>{
  const mic=mockMicrophone(48000);
  const silence=new Float32Array(4096),v=new Float32Array(4096).fill(.032);
  const frames=[],heard=[];
  const opts={...mic,visible:()=>true,direct:true,level(){},partial(){},fail:assert.fail,ready(){},
    thinking(){assert.equal(mic.stopped(),1);},quiet:()=>assert.fail("no idle timeout"),
    done:words=>heard.push(words),engine:{begin(rate,handlers){
      return {pcm(frame){frames.push(frame[0]);},cancel(){},end(){handlers.done([{word:"test",conf:1}]);}};
    }}};
  const turn=lib.captureEnglish(opts);
  try{
    await new Promise(resolve=>setImmediate(resolve));
    for(let i=0;i<1800;i++)mic.push(silence);
    assert.deepEqual(frames,[]);
    for(let i=0;i<4;i++)mic.push(v);
    assert.ok(frames.length>=8&&frames.length<=14);
    for(let i=0;i<9;i++)mic.push(silence);
    assert.equal(mic.stopped(),0);
    for(let i=0;i<4;i++)mic.push(v);
    for(let i=0;i<15;i++)mic.push(silence);
    assert.equal(heard.length,1);assert.equal(mic.stopped(),1);
  }finally{turn.cancel();}
});
test("A second interpretation cannot silently change quantities, refusals or action risk",()=>{
  for(const [text,alternate] of [["fifty minutes","fifteen minutes"],["do this","do not do this"],
      ["call sam","tell sam"],["buy one book","buy two books"],["go now","never go now"]]){
    const words=text.split(" ").map(word=>({word,conf:1}));words[0].alternate=alternate;
    const out=R.transcript(words);
    assert.equal(out.review,true,text);assert.equal(out.alternate,alternate);
  }
  assert.equal(R.transcript([{word:"hello",conf:1,alternate:"hi"}]).review,false);
});

test("Ambiguous microphone controls in an already listening session switch it off",()=>{
  const ui=read("orb-ui.js");
  const off=vm.runInNewContext(ui.slice(ui.indexOf("  function micOffRequest("),ui.indexOf("  function respondToVoice("))+"\nmicOffRequest",{wording:R});
  for(const s of ["stop listening","start listening","it's not listening","please stop recording","turn off the mic","stop"])assert.ok(off(s),s);
  for(const s of ["are you listening","start a business","i need advice","how do i stop listening to music"])assert.ok(!off(s),s);
});
test("Slower audio keeps the last partial overlap in bounds at phone sample rates",()=>{
  const worker=read("speech-worker.js");
  const stretch=vm.runInNewContext(worker.slice(worker.indexOf("  function slower("),worker.indexOf("  function accept("))+"\nslower");
  for(const rate of [16000,44100,48000]){
    const hop=Math.round(rate*.020);
    for(const n of [125,137,156,199,237]){
      const audio=new Float32Array(hop*n+137).fill(.05);
      const stretched=stretch(audio,rate);
      assert.equal(stretched.length,Math.floor(audio.length*1.28));
      assert.ok(stretched.every(Number.isFinite));
    }
  }
});
