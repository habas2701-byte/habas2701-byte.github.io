const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {app}=require("./speech-fixture.cjs");
const parts=["Lab","Core","Mind","Quantities","SpokenRequest","Foundation329"].map(m=>{
  const s=app.indexOf("const "+m+"=(()=>{");assert(s>=0);
  return app.slice(s,app.indexOf("\n})();",s)+6);
});
const {F,R}=vm.runInNewContext([...parts,"({F:Foundation329,R:SpokenRequest})"].join("\n"));
test("every minute converts both ways, including noon and midnight",()=>{
  for(let i=0;i<1440;i++){
    const full=new Date(i*60000).toISOString().slice(11,16);
    const natural=new Intl.DateTimeFormat("en-US",{timeZone:"UTC",hour:"numeric",minute:"2-digit",hour12:true}).format(new Date(i*60000)).replace(/\s/g," ");
    assert.ok(F.solve("what is "+full+" in am or pm").answer.includes(natural),full);
    assert.ok(F.solve("convert "+natural+" to 24 hour time").answer.includes(full),natural);
  }
  assert.match(F.solve("what is 3:00 in am or pm").answer,/3:00 AM.*3:00 PM.*15:00/);
  assert.match(F.solve("what is three in a m or p m").answer,/3:00 AM/);
  assert.match(F.solve("what is fifteen thirty in twelve hour time").answer,/3:30 PM/);
  assert.match(F.solve("convert 6:20 pm to 24-hour time").answer,/18:20/);
  assert.match(F.solve("is 12 am noon or midnight").answer,/midnight/);
  assert.match(F.solve("is 25:71 a time").answer,/valid clock/);
  assert.match(F.solve("how many minutes from 23:30 to 1:15").answer,/105 minutes/);
  assert.match(F.solve("what about 16",true).answer,/4:00 PM/);
  assert.equal(F.solve("what about 16"),null);
  assert.equal(F.supported("what is 3:00 in am or pm"),false);
});
test("amounts are checked in cents and costs decrease profit",()=>{
  const fmt=n=>(Math.abs(n)/100).toFixed(n%100?2:0);
  for(let i=0;i<500;i++){
    const r=(i*52981)%65537,c=(i*877)%32767;
    const a=F.solve("my revenue was €"+fmt(r)+" and my costs were €"+fmt(c));
    assert.ok(a.answer.startsWith((r<c?"Loss of ":r>c?"Profit of ":"Break-even at ")+"€"+fmt(r-c)+"."),a.answer);
  }
  assert.match(F.solve("I made 300 revenue and spent 180. What is my profit?").answer,/Profit of 120/);
  assert.match(F.solve("I made 300 revenue and spent 180 what is my profit").answer,/Profit of 120/);
  assert.match(F.solve("I made three hundred revenue and spent one hundred and eighty what is my profit").answer,/Profit of 120/);
  assert.match(F.solve("I earned 1200 and spent 300 on ads and 200 on inventory what is my profit").answer,/inventory/i);
  assert.match(F.solve("my costs were 45 and revenue was 55").answer,/Profit of 10/);
  assert.match(F.solve("my revenue is €30 and I spent $2").answer,/currencies/);
  assert.match(F.solve("my revenue is 50 what is my profit").answer,/total costs/);
  assert.match(F.solve("my revenue is 70 and I spent 80 and 30").answer,/total revenue/);
});
test("no command execution or unrelated time interpretation",()=>{
  for(const s of ["send 50 to Sam at 3:00","remind me at 3:00 to stretch","what time is it","what is the time in Berlin","I am tired","sell 20 at €5 cost €1","set an alarm for 4 pm","how about 20","what is the difference between revenue and profit","who is cristiano ronaldo"]){
    assert.equal(F.solve(s),null,s);
  }
  assert.equal(F.solve("what is twenty four times seven").answer,"168");
  assert.match(F.solve("my sales fell by 10 percent and grew by 10 percent is it the same").answer,/1% lower/);
  assert.match(F.solve("how many hours are in two days").answer,/48/);
  assert.match(F.solve("how many packs of 6 do I need for 31 items").answer,/6 packs/);
  assert.match(F.solve("how many packs of 0 do I need for 31 items").answer,/more than zero/);
});
test("conflicting names, time and costs go to review, never automatic search",()=>{
  const hear=(s,alt)=>R.transcript(s.split(" ").map((word,i)=>({word,conf:1,alternate:i?null:alt})));
  for(const [a,b] of [["who is taylor","who is tyler"],["it is six pm","it is six am"],["i earned fifty","i spent fifty"],["what is free and am or pm"],["he was cristiano ronaldo"]])
    assert.equal(hear(a,b).review,true,a);
  assert.equal(hear("hearing what time is it").text,"what time is it");
  assert.equal(hear("hearing send an email").text,"hearing send an email");
});
test("steady broadband noise stays idle and a following voice gets through",()=>{
  const gate=vm.runInNewContext(fs.readFileSync("speech-input.js","utf8")+"\nmakeSpeechGate")(48000,false,false,true);
  let seed=5;
  for(let i=0;i<330;i++){
    const frame=Float32Array.from({length:4096},()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296-.5)*.035);
    assert.equal(gate(frame).started,false);
  }
  let heard;
  for(let j=0;j<5;j++)heard=gate(Float32Array.from({length:4096},(_,i)=>.09*Math.sin(i/34)*Math.cos(i/560)));
  assert(heard.started);
});
