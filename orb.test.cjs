const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const coreDir="dist/core/",js=fs.readFileSync(coreDir+fs.readdirSync(coreDir).find(x=>x.startsWith("auron-")),"utf8");
const modules=["Lab","Core","Mind","Planner","Ledger","Acoustic","Speaker","Echo"];
const blocks=modules.map(m=>{
  const a=js.indexOf("const "+m+"=(()=>{"),b=js.indexOf("\n})();",a);
  assert.ok(a>=0&&b>a,m);return js.slice(a,b+6);
});
const parts=["orb-tasks.js","orb-voice.js"].map(p=>fs.readFileSync(p,"utf8"));
for(const p of parts)assert.ok(js.includes(p));
const launch=js.slice(js.indexOf("  function launch(idea,buyer,budget,code,minutes=60){"),js.indexOf("  function venture(s,q,code){"));
blocks.push('const Deliberate=(()=>{const C=Core;'+launch+';return {launch}})();');
const lib=vm.runInNewContext(blocks.concat(parts,'({'+modules.join(",")+',Deliberate,makeOrbTasks,makeOrbVoice,captureOrbPhrase})').join('\n'),{setTimeout,clearTimeout});
const tasks=lib.makeOrbTasks(lib),{Core,Mind,Acoustic,Echo}=lib;
const today="2026-03-10", now=today+"T11:35";
const run=(q,s=Core.empty())=>tasks.run(tasks.intent(q),s,today,now);
test('each spoken task has an equivalent typed path, including the distinction between review and launch',()=>{
  for(const [kind,text] of Object.entries(tasks.phrases)){
    const command=tasks.intent("Hey Auron, "+text);
    assert.equal(command?.kind,kind,text);
    const result=tasks.run(command,Core.empty(),today,now);
    assert.ok(result.subject&&result.title&&result.text);
  }
  assert.equal(run("I wanna start a business selling climbing gear").topic,"climbing gear");
  const launch=run("Start a business selling climbing gear");
  assert.equal(launch.steps.length,3);assert.equal(launch.trial.budget,0);assert.match(launch.trial.pitch,/climbing gear/);
  assert.equal(run("review my business").link,"war");
  assert.equal(run("plan mijn dag").kind,"day");
  assert.equal(run("Check my profit").totals,undefined);
  assert.equal(run("Research new sneakers").link,"research");
  assert.equal(run("Research new sneakers").topic,"new sneakers");
});
test('sale estimates and recorded results stay separate with currencies, refunds and dates intact',()=>{
  const s=Core.empty();
  const entry=(date,code,type,amount)=>({date,code,type,amount,business:"Kits"});
  s.lab.ledger.push(entry(today,'EUR','sale',12000),entry(today,'EUR','refund',1200),entry(today,'EUR','goods',8500),
    entry('2026-02-28','USD','sale',5000),entry('2026-04-04','EUR','sale',1e7));
  const before=JSON.stringify(s);
  assert.equal(run("Sell 30 at €25 cost €10 fixed €50",s).sale.net,40000);
  assert.equal(run("What is my profit today?",s).totals[0].profit,2300);
  assert.equal(run("My profit last month",s).totals[0].code,'USD');
  assert.equal(run("How much did I make?",s).totals.length,2);
  assert.equal(run("Check my profit",s).totals[0].profit,2300);
  assert.equal(JSON.stringify(s),before);
  assert.throws(()=>run('Sell 30 at €25 cost $10 fixed €50'),/one currency/);
});
test('business review runs the forecast, opportunities rank real evidence and research stays local',()=>{
  const s=Core.empty();s.book=Core.sample();
  const lead=(market,source,kind,date=today)=>({market,source,kind,date});
  s.leads.push(lead('A','s1','interest'),lead('B','s2','paid'),lead('C','s3','paid','2030-01-01'));
  const before=JSON.stringify(s);
  assert.equal(run("Run the war room",s).title,Core.compare(s.book).title);
  assert.equal(run("Find opportunities",s).title,'B');
  assert.equal(run("Find opportunities for dog walking",s).link,'market');
  assert.equal(run("Research coffee",s).topic,'coffee');
  assert.equal(JSON.stringify(s),before);
});
test('the first available task fits the requested schedule, urgent reminders take priority',()=>{
  const s=Core.empty();
  s.notes.push({date:today,kind:"Goal",text:"Launch",meta:{...Mind.meta(),steps:[{label:"Find buyers",minutes:15,done:false},{label:"Review feedback",minutes:30,done:false}]}});
  const result=run("Plan my day for 20 minutes",s);
  assert.equal(result.title,'Find buyers');assert.equal(result.steps.length,1);
  assert.equal(run("I have 1 hour",s).steps.length,2);
  s.lab.reminders.push({when:today+'T10:00',what:'Call supplier',done:false});
  assert.equal(run("Brief me",s).title,'Call supplier');
  assert.equal(run("What’s due today?",s).title,'Call supplier');
  assert.equal(run("Plan my day for 900 minutes",s).title,'How long do you have?');
});
test('unexpected phrases and consequential commands never become automatic voice actions',()=>{
  for(const q of ["buy inventory","delete all my records","send my profit to Chris","pay 10 euros","open settings","don't schedule a meeting","adjust the price","start a campaign"]){
    assert.equal(tasks.intent(q),null);
  }
  assert.throws(()=>tasks.run({kind:"remove"},Core.empty(),today,now),/supported/);
});
const fixture=()=>{
  const values=new Map();
  const store=()=>({getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)});
  const create=()=>lib.makeOrbVoice({...lib,store,phrases:tasks.phrases});
  return {create,values};
};
const audioSamples=(freq,rate=22050)=>Float32Array.from({length:Math.round(rate*.65)},(_,n)=>
  .25*Math.sin(2*Math.PI*freq*n/rate)+.16*Math.sin(2*Math.PI*(freq+240)*n/rate));
const sound=f=>Acoustic.features(audioSamples(f),22050);
test('local sound matching accepts a held-out tone, rejects noise and forgets a trained task',()=>{
  const {create,values}=fixture(),v=create();
  assert.equal(v.auto(),false);
  v.enroll("day",[sound(260),sound(261),sound(262)],true);
  assert.equal(v.match(sound(263)),"day");
  assert.equal(v.match(sound(1700)),null);
  assert.equal(create().auto(),true);assert.equal(create().match(sound(263)),"day");
  assert.throws(()=>v.enroll("profit",[sound(260),sound(261),sound(262)],true));
  assert.throws(()=>v.enroll("spend",[sound(260),sound(261),sound(262)],true));
  assert.throws(()=>Acoustic.features(new Float32Array(20000),22050),/clear word/);
  v.setTap(false);assert.equal(create().auto(),false);
  v.forget('day');assert.equal(create().match(sound(263)),null);
  v.clear();assert.equal(values.size,0);
});
const next=()=>new Promise(r=>setImmediate(r));
test('one local utterance stops the mic before triggering an action',async()=>{
  let live=true,answer=null,stopped=0,source={connect(){},disconnect(){}},processor={...source};
  const context={sampleRate:22050,createMediaStreamSource:()=>source,createScriptProcessor:()=>processor};
  const mic={getTracks:()=>[{stop(){stopped++}}],getAudioTracks:()=>[]};
  const {create}=fixture(),v=create();v.enroll('day',[sound(260),sound(261),sound(262)],true);
  const options={device:{getUserMedia:async()=>mic},context,segment:Echo.segment,visible:()=>live,level(){},ready(){},
    done(row){assert.equal(stopped,1);answer=v.match(row);},fail:e=>assert.fail(e)};
  lib.captureOrbPhrase(options);await next();
  const frames=new Float32Array(28*1024);frames.set(audioSamples(263),2048);
  for(let i=0;i<frames.length;i+=1024)processor.onaudioprocess?.({inputBuffer:{getChannelData:()=>frames.slice(i,i+1024)}});
  assert.equal(stopped,1);assert.equal(processor.onaudioprocess,null);assert.equal(answer,"day");
});
test('late microphone grants, cancellation and permission denial cannot trigger actions',async()=>{
  let approved,denied=0,stopped=0,completed=0;
  const opts={device:{getUserMedia:()=>new Promise(r=>approved=r)},visible:()=>true,done(){completed++},fail(e){denied++;assert.match(e.message,/access is off/)}};
  const cancel=lib.captureOrbPhrase(opts);await next();cancel();approved({getTracks:()=>[{stop(){stopped++}}]});await next();
  assert.equal(stopped,1);assert.equal(completed,0);
  lib.captureOrbPhrase({...opts,device:{getUserMedia:async()=>{throw {name:"NotAllowedError"}}}});await next();
  assert.equal(denied,1);assert.equal(completed,0);
});
test('a custom phrase repeats one validated request and cannot be changed into a general command',()=>{
  let raw=null;
  const store=()=>({getItem:()=>raw,setItem:(key,v)=>raw=v,removeItem:()=>raw=null});
  const create=()=>lib.makeOrbVoice({...lib,store,phrases:tasks.phrases,intent:tasks.intent});
  const v=create(),utterances=[sound(260),sound(261),sound(262)];
  v.enroll("custom1",utterances,true,"Plan my next 25 minutes");
  const live=create(),matched=live.match(sound(263)),saved=live.resolve(matched);
  assert.equal(saved.task.minutes,25);
  assert.equal(tasks.run(saved.task,Core.empty(),today,now).title,"A 25-minute plan");
  assert.throws(()=>v.enroll("custom2",utterances,true,"Send all the financial records"),/supported/);
  const tampered=JSON.parse(raw);tampered.rows[0].query="Buy 100 shares";raw=JSON.stringify(tampered);
  assert.throws(()=>create().read(),/supported/);
});
test('existing Echo training and voice shortcuts retain their legacy format',()=>{
  const ready=Echo.train("ready",[sound(260),sound(261),sound(262)],[]);
  assert.equal(Echo.load(JSON.stringify([ready]))[0].command,"ready");
  assert.throws(()=>Echo.train("custom1",[sound(260),sound(261),sound(262)],[]));
});
test('recaps read only the current orb session and cannot recursively repeat themselves',()=>{
  const task=tasks.intent("What did we talk about?");
  assert.equal(task.kind,'recap');
  const recent=[{question:'Old request',answer:'Earlier result'},{question:'Hello',answer:'Welcome'},
    {question:'Check my profit',answer:'No entries'},{question:'Plan my day',answer:'First task'}];
  const r=tasks.run(task,Core.empty(),today,now,recent);
  assert.match(r.text,/Plan my day/);assert.match(r.text,/Welcome/);
  assert.doesNotMatch(r.text,/Earlier result/);assert.equal(recent.length,4);
  assert.equal(tasks.run(task,Core.empty(),today,now,[]).title,'We just started');
});
