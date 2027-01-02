// Exercise the exact packaged reader, with no network or private records.
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {app,butler}=require("./speech-fixture.cjs");
const src=name=>fs.readFileSync(name,"utf8");
const lib=["Lab","Core","Mind","Quantities","SpokenRequest","Foundation329"].map(m=>{
  const i=app.indexOf("const "+m+"=(()=>{");assert.ok(i>=0);
  return app.slice(i,app.indexOf("\n})();",i)+6);
});
const {F,R}=vm.runInNewContext([...lib,"({F:Foundation329,R:SpokenRequest})"].join("\n"));
const heard=(raw,candidate,alternate)=>F.hearing(raw.split(" ").map((word,i)=>({word,conf:1,...(i?{}:{localReading:candidate,alternate})})));
test("Open dictation remains visible and the second reading is strictly local",()=>{
  const result=heard("what is free and am or pm","what is three and am or pm");
  assert.match(result.local.answer,/If you meant.*3:00 AM.*15:00/);
  assert.match(result.local.speech,/If you meant/);assert.ok(result.local.privateTurn);
  assert.equal(result.text,"what is free and am or pm");
  assert.equal(heard("what is free and am or pm").review,true);
  for(const phrase of ["pay three euros","set three alarms","do not send it","is the motor at fifteen hundred rpm","never call me","who is Taylor","message Sam","what is ninety times two"]){
    assert.equal(heard(phrase,"what is three am or pm").local,undefined,phrase);
  }
  assert.ok(heard("what is fifty plus five","what is fifteen plus five").review);
  assert.ok(heard("what is fifty plus five","what is fifty minus five").review);
  assert.ok(heard("what is fifty plus five",null,"what is fifteen plus five").review);
  assert.ok(heard("what is forty two nine six").review);
  assert.equal(heard("he was ada lovelace").prompt,"checkName");
  assert.equal(F.hearing([]).prompt,"missed");
});
test("A quick question can have a lead-in, filler or mid-sentence correction",()=>{
  assert.equal(F.question("Okay Auron, um, could you tell me what time it is right now?"),"time");
  assert.equal(F.question("Can you still hear me clearly?"),"listening");
  assert.equal(F.question("Are you listening?"),"listening");
  assert.equal(F.question("Stop listening"),"");
  assert.equal(F.question("What time is it in Seoul?"),"");
  assert.equal(F.question("Tell me what time it is and send a message"),"");
  assert.equal(F.solve("I was wondering if you could tell me what nine plus seventeen is").answer,"26");
  assert.equal(F.solve("what is six times uh five sorry i meant seven").answer,"42");
  assert.equal(F.solve("how many seconds or in five minutes").answer,"300 seconds.");
  assert.equal(F.solve("what is six times five and then pay sam"),null);
});
test("Spoken numbers can be disambiguated and corrected within one minute",()=>{
  const step=(s,ctx,ms=120)=>F.mathTurn(R.clean(s),ctx?.next,ms);
  const a=step("what is twelve and five");
  assert.ok(!a.answer&&a.next);
  const b=step("multiply them",a);
  assert.equal(b.answer,"12 times 5 is 60.");
  const c=step("change the second number to three",b);
  assert.equal(c.answer,"12 times 3 is 36.");
  assert.equal(step("now divide that by six",c).answer,"36 divided by 6 is 6.");
  assert.equal(step("divide",a,60120),null);
  assert.equal(step("send it",b),null);
  assert.equal(step("times five",null),null);
  assert.match(step("what is nine divided by zero").answer,/zero/);
});
test("A voice-like empty decode can ask again without treating steady room sound as speech",()=>{
  const gate=vm.runInNewContext(src("speech-input.js")+"\nmakeSpeechGate")(48000,false,false,true);
  const quiet=new Float32Array(4096);
  for(let i=0;i<80;i++)assert.equal(gate(quiet).speechLike,false);
  const voice=Float32Array.from(quiet,(_,i)=>.06*Math.sin(i/34)*Math.cos(i/460));
  for(let i=0;i<6;i++)gate(voice);
  let frame;
  for(let i=0;i<14;i++)frame=gate(quiet);
  assert.ok(frame.complete&&frame.speechLike);
});
test("Slow renderer yields to one installed local voice and ignores late completions",async()=>{
  const timers=new Map(),plays=[],events=[],ready=[];
  const set=(fn,ms)=>{timers.set(ms,fn);return ms;};
  const make=vm.runInNewContext(src("speech-output.js")+"\nmakeReplyVoice",{
    setTimeout:set,clearTimeout:i=>timers.delete(i),queueMicrotask,AbortController,
    makeSpeechEngine:()=>({prepare:()=>new Promise(r=>ready.push(r)),dispose(){},render(){events.push("unexpected");}})
  });
  const host={navigator:{onLine:false},SpeechSynthesisUtterance:class{constructor(text){this.text=text;}},
    speechSynthesis:{getVoices:()=>[false,true].map(localService=>({name:"Daniel",voiceURI:"en"+localService,lang:"en-GB",localService})),
      speak:u=>plays.push(u),cancel(){}}};
  const voice=make(host,butler,()=>({state:"running"}),()=>{});
  voice.choose("british");
  const node=voice.speak("The answer is six.");
  node.onended=()=>events.push("end");
  timers.get(4500)();
  assert.equal(plays.length,1);assert.equal(plays[0].voice.localService,true);
  ready.shift()();await new Promise(r=>setImmediate(r));
  assert.deepEqual(events,[]);
  plays[0].onend();assert.equal(node.completed,true);assert.deepEqual(events,["end"]);
  const stopped=voice.speak("This should be cancelled.");
  const timer=timers.get(4500);stopped.stop();timer();
  assert.equal(plays.length,1);
});
