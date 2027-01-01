const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {app}=require("./speech-fixture.cjs");
const parts=["Cognition327","Cognition317","Transfer322","Strategy325"].map(n=>{
 const start=app.indexOf("const "+n+"=(()=>{"),end=app.indexOf("\n})();",start);
 assert(start>=0&&end>start,n);return app.slice(start,end+6);
});
const src=fs.readFileSync("cognition327.js","utf8");
assert(app.includes(src));
assert.doesNotMatch(src,/\b(fetch|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
const {C,T,base,device}=vm.runInNewContext([...parts,fs.readFileSync("transfer-device.js","utf8"),
  "({C:Cognition327,T:Transfer322,base:Strategy325.extend(Cognition317.symbolic,Strategy325.device(()=>null)),device:transferDevice322})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const make=()=>{
 let now=1234;const map=new Map(),storage=()=>({setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)});
 const lab=()=>C.device(storage,()=>now),search=C.transfer(base,lab()),store=()=>device(storage,Date.now,null,search);
 return {map,storage,lab,store,search,later:()=>now+=21600000};
};
const table=[[1,3],[2,18],[34,6],[24,27],[61,9],[39,32],[17,55],[70,18],[47,51],[92,7],[59,68],[75,68],[81,65],[110,54],[114,83],[99,124]].map(([x,y])=>[x,y,4+2*(x+y)+3*Math.max(0,x+y-71)]);
test("practice independently unlocks a new threshold and rates, with permanent replay after practice resets",()=>{
 const {lab,search,store}=make();
 assert(!T.study(table,2,[],4,search).ok);
 assert(lab().advance(313));
 const text=["small,large,fee",...table.map(r=>r.join(",")),"41,40,?"].join("\n");
 const read=store().solve(text);assert.equal(read.answers[0].value,196);
 assert.equal(read.m.methods.format,327);
 store().remember(text,read.token);
 const conflict=structuredClone(table);conflict[14][2]++;
 assert.match(T.study(conflict,2,[],4,search).reason,/Reserved row/);
 lab().clear();assert.equal(lab().open().programs.length,0);
 assert.match(store().use("fee",[41,40]).answer,/196/);
 assert(!JSON.stringify(store().open().d.items[0].rows).includes("[41,40,196]"));
});
test("learning uses intervention pairs, no repeated reading, active disagreement and a final isolated veto",()=>{
 const seen=new Set(),measure=(x,y)=>(x+y)%24;
 const r=C.experiment((x,y)=>{const k=x+":"+y;assert(!seen.has(k));seen.add(k);return measure(x,y);},81);
 assert(r.ok);assert(r.log.length);assert.equal(r.correct,32);assert.equal(seen.size,r.inputs+32);
 let i=0;
 const rejected=C.experiment((x,y)=>measure(x,y)+Number(++i===r.inputs+1),81);
 assert.equal(rejected.correct,31);assert.equal(rejected.ok,false);assert.equal(rejected.p,undefined);
 assert.equal(i,r.inputs+32);
 assert(!C.experiment(()=>7,12).ok);assert.throws(()=>C.experiment(()=>Infinity,83));
});
test("rollback remeasures the current and previous versions and removes irrecoverable rules",()=>{
 const {lab,map}=make(),key="auron.cognition.327";
 for(let i=0;i<10;i++)lab().advance(i+556,true);
 const get=()=>JSON.parse(map.get(key)),set=d=>map.set(key,JSON.stringify(d));
 let d=get();assert(d.items[0].backup);assert.equal(d.round,10);
 d.items[0].p[3]=192;set(d);
 assert(lab().open().programs.some(p=>p.index===0));
 d=get();assert.equal(d.recoveries,1);assert.equal(d.items[0].p[3],4);
 d.items[0].tests[0][2]++;set(d);
 assert(!lab().open().programs.some(p=>p.index===0));
 assert.equal(get().recoveries,2);
});
test("interval, persistence, real instrument checks, causal comparisons, learned probe priorities",()=>{
 const {lab,later,map}=make(),a=lab();assert(a.advance(606));assert(!lab().advance(987));later();assert(a.advance(617));
 for(let i=0;i<8;i++)a.advance(i+8,true);
 const {d,programs}=lab().open();
 assert.equal(programs.filter(p=>p.index>=0).length,9);assert(d.library.length>0);
 assert(d.probes.every(s=>s[0]>0));
 assert.equal(d.last.maskedErrors,0);assert(d.last.prior!=null);
 const parcel=programs.find(p=>p.index===0);
 assert.equal(C.compare(parcel,40,40,50,40).change,58);
 assert.throws(()=>C.compare(parcel,40,40,129,40));
 const hours=programs.find(p=>p.index===1);assert.equal(C.compare(hours,1,1,24,1).after,1);
 assert.equal(map.size,1);assert(!JSON.stringify(d).includes("user"));
});
test("malformed models and unsound stored templates are rejected",()=>{
 for(const bad of [null,[],[0,2,999,1,0,0],[1,1,3,1,3,2],[0,2,3,0,1,0],[0,5,8,1,0,8],["alert",0,6,4,0,0]])assert.equal(C.decode(bad),null);
 const {map,lab,search}=make();map.set("auron.cognition.327","{");assert.throws(()=>lab().advance(9));
 assert.throws(()=>T.study(table,2,[],4,search,{format:327,ids:[999]}));
});
test("competing fits with an unobserved tier transition cannot answer inside the gap",()=>{
 const {lab,search}=make();lab().advance(9);
 const rows=table.map(([x,y])=>[x,y,10+Math.ceil((x+y)/100)]);
 assert(!T.study(rows,2,[],4,search).ok);
 const fits=C.experiment((x,y)=>x+y>400?1000:0,13);assert(!fits.ok);
});
test("two verified batch operations transfer to independent inputs with different pack sizes and prices",()=>{
 const {lab,search}=make();
 for(let i=0;i<4;i++)lab().advance(i+112,true);
 const rows=Array.from({length:36},(_,i)=>{
   const a=1+(i*11)%83,b=1+(i*i+17*i)%97;
   return [a,b,7+2*Math.ceil(a/5)+3*Math.ceil(b/9)];
 });
 const m=T.study(rows,2,[],9,search);
 assert(m.ok);assert.equal(m.predict([44,68]),49);
 assert.equal(m.predict([44,129]),null);
 const changed=structuredClone(rows);changed[30][2]++;
 assert.match(T.study(changed,2,[],9,search).reason,/Reserved row/);
});
