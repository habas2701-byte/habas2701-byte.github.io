const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const src=["transfer322.js","transfer-device.js","transfer-ui.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n");
const {T,device}=vm.runInThisContext("(()=>{"+src+"\nreturn {T:Transfer322,device:transferDevice322}})()");
const points=[[3,4,2,11],[5,12,3,7],[8,15,5,4],[7,24,1,16],[9,12,4,19],[12,5,6,2],[6,8,2,13]];
const table=(header,make)=>[header,...points.map((values,i)=>{
  const row=make(...values);if(i===6)row[row.length-1]="?";return row.join(",");
})].join("\n");
const measurement=(a,b)=>a+b+Math.hypot(a,b);
const quotes=table("height,rate,width,quote",(x,y,p)=>[y,p,x,measurement(x,y)*p+5]);
function fixture(){
  const local=new Map(),storage=()=>({getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v),removeItem:k=>local.delete(k)});
  let now=101;
  const make=()=>device(storage,()=>now,()=>measurement);
  return {local,make,dev:make(),later:()=>now+=21600000};
}
test("transfer ships in the phone app without network or code loading",()=>{
  assert(app.includes(src));
  assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
  assert.match(app,/transfer322\.practice/);
});
test("probe only distinct inputs and reject an inconsistent reserved sample",()=>{
  const keys=new Set();
  const skill=T.acquire((a,b)=>{keys.add([a,b].join());return measurement(a,b);},75823);
  assert.equal(keys.size,42);assert(skill.targeted>0);assert.equal(skill.model.held,32);
  assert.equal(skill.model.predict([9,12]),36);
  let count=0;
  const miss=T.acquire((x,y)=>measurement(x,y)+(++count===42?1:0),75823);
  assert(!miss.ok);assert.match(miss.reason,/Reserved/);
  assert(!T.acquire((x,y)=>42,3301).ok);
});
test("vary ratios after apparently constant first observations",()=>{
  const skill=T.acquire((x,y)=>Math.abs(x-y)/(x+y),1039);
  assert(skill.ok);
  assert(Math.abs(skill.model.predict([90,10])-.8)<1e-9);
});
test("once per interval, relearn after restart, replay old checks and forget safely",()=>{
  const {dev,make,later,local}=fixture();
  assert.throws(()=>dev.solve(quotes));
  assert(dev.practice(99));assert(!make().practice(98));
  const result=make().solve(quotes);
  assert.deepEqual(result.parents,["triangle"]);
  assert.equal(result.answers[0].value,53);
  assert.equal(dev.open().skills.length,1);
  dev.remember(quotes,result.token);
  const a=make().open();
  assert.equal(a.d.items[1].rows.length,6);
  assert.match(make().use("quote",[12,3,5]).answer,/95/);
  assert.throws(()=>dev.forget("triangle",a.token),/Forget quote/);
  later();assert(dev.practice(88));
  assert.throws(()=>dev.forget("quote",a.token),/changed/);
  dev.forget("quote",dev.open().token);
  assert.equal(dev.open().skills.length,2);
  dev.clear();assert.equal(local.size,0);
  assert.equal(device(()=>null).practice(99),false);
});
test("compose two successive transfers from an unrelated learned table",()=>{
  const {dev,make}=fixture();
  const f=(a,b)=>a*b+Math.min(a,b);
  const biased=table("left,right,units",(x,y)=>[x,y,f(x,y)]);
  assert.throws(()=>dev.solve(biased),/Reserved/); // all fitting rows had left < right
  const stage1=biased.replace("5,12,65","13,5,70");
  // When count and red are both smaller than blue, swapping them gives
  // the same answer. Include independent variation on the next job.
  const narrow=table("count,blue,red,volume",(x,y,p)=>[p,y,x,p*f(x,y)+7]);
  const stage2=narrow.replace("3,12,5,202","3,5,12,202");
  const stage3=table("mass,extra,load,speed,energy",(x,y,p,k)=>[y,k,p,x,(p*f(x,y)+7)*k+1])
    .replace("12,7,3,5,","5,7,3,12,");
  for(const [i,t] of [stage1,stage2,stage3].entries()){
    const s=make().solve(t);assert.equal(s.m.depth,i+1);
    dev.remember(t,s.token);
    if(i===0)assert.throws(()=>dev.solve(narrow),/Reserved/);
  }
  assert.equal(make().solve(stage3).answers[0].value,(2*f(6,8)+7)*13+1);
  assert.throws(()=>fixture().dev.solve(stage3));
  assert.throws(()=>dev.forget("units",dev.open().token),/volume/);
});
test("reject repeated inputs, executable text and unverified evidence",()=>{
  assert.throws(()=>T.parse(quotes.replace("8,2,6,?","4,2,3,?")),/already/);
  assert.throws(()=>T.parse(quotes.replace("8,2,6,?","=A1,2,6,?")),/plain/);
  assert.throws(()=>T.parse(quotes.replace("5,6,12,185","4,2,3,99")),/Duplicate/);
  const {dev,local}=fixture();dev.practice(694);
  const {d}=dev.open();d.items[0].rows[40][2]+=1;local.set("auron.transfer.322",JSON.stringify(d));
  assert.throws(()=>dev.open(),/verified/);
  dev.clear();assert.equal(dev.open().skills.length,0);
});
test("abstain when competing column assignments disagree on a new case",()=>{
  const model=T.study([1,2,3,4,5,6].map(i=>[i,i,i*i,i]),3);
  assert(model.ok);assert.equal(model.predict([8,9,80]),null);
  assert.equal(model.predict([8,8,80]),null); // third column divided by first was viable too
  assert.equal(model.predict([8,8,64]),8);
});
test("a simpler formula cannot silently ignore an untested input boundary",()=>{
  const rows=[[11,20,5],[2,18,3],[7,10,6],[9,27,2],[8,21,4],[12,17,9]]
    .map(([x,y,p])=>[x,y,p,x*p+6]);
  const model=T.study(rows,3);
  assert(model.ok);assert.equal(model.predict([8,20,4]),38);
  assert.equal(model.predict([20,8,4]),null);
});
test("transfer with irrelevant columns and a different result position",()=>{
  const {dev}=fixture();dev.practice(68452);
  const content="noise,total,width,rate,height\n"+points.map(([x,y,p,j],i)=>[j,i===6?"?":measurement(x,y)*p+5,x,p,y].join(",")).join("\n");
  assert.equal(dev.solve(content).answers[0].value,53);
  assert.throws(()=>dev.solve(content.replace(",185,",",182,")),/Reserved/);
});
