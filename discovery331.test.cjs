const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const parts=["Lab","Core","Apprentice39","Independent40","Boundary43","SkillLab","Cognition317","Transfer322","Strategy325","Independent326","Cognition327","Estimate326","Discovery331","Unified328"].map(n=>{
 const start=app.indexOf("const "+n+"=(()=>{"),end=app.indexOf("\n})();",start);
 assert(start>=0&&end>start,n);return app.slice(start,end+6);
});
const src=fs.readFileSync("discovery331.js","utf8");
assert(app.includes(src));
assert.doesNotMatch(src,/\b(fetch|localStorage|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
const {U,I,D,core,C,S}=vm.runInNewContext([...parts,"({U:Unified328,I:Independent40,D:Discovery331,core:Core,C:Cognition327,S:Strategy325})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
function setup(){
 let now=123,raw;
 const storage=()=>({setItem:(k,v)=>raw=v,getItem:k=>raw,removeItem:k=>raw=undefined});
 const device=(tool=core)=>D.device(storage,tool,()=>now),d=device();
 const search=U.activate(S.device(()=>null),C.device(()=>null),d);
 return {device,d,storage,search,engine:U.create({search}),later(){now+=21600000;}};
}
test("a disagreement chooses a new intervention, with no labels or reused checks",()=>{
 for(let seed=1;seed<=12;seed++){
   const seen=new Set(),fn=([a,b,c,d])=>seed*a*b-(seed+2)*c*a+3*d-8;
   const r=D.experiment(x=>{assert(!seen.has(x.join()));seen.add(x.join());return fn(x);},seed*1313);
   assert(r.ok);assert(r.splits>=1);assert.equal(r.correct,32);assert.equal(seen.size,r.used+32);
   assert(Math.abs(r.model.run([-2,500,1300,71])-fn([-2,500,1300,71]))<1e-6);
 }
});
test("drift on a reserved case vetoes the whole equation, including on reload",()=>{
 let count=0;
 const r=D.experiment(([a,b])=>a*b+(++count===13?1:0),42);
 assert.equal(r.correct,31);assert(!r.ok);assert.equal(r.model,null);assert.equal(count,42);
 assert(!D.experiment(([a,b,c])=>a*b*c,42).ok);
 assert.throws(()=>D.experiment(()=>Infinity,41));
 const {d,device}=setup();assert(d.advance(32));
 let calls=0;
 const changed=device({quick:s=>({net:core.quick(s).net+(++calls===17?5:0)})});
 assert.equal(changed.open().items.length,0);
});
test("visible practice honors elapsed time and stores only bounded seeds and scheduling data",()=>{
 const {d,storage,device,later}=setup();assert(d.advance(32));assert(!d.advance(78));
 later();assert(d.advance(78));assert(d.advance(112,true));
 assert.equal(d.open().items[1].model.run([10,7,3,5]).toFixed(2),"35.00");
 assert.equal(d.open().items[2].model.run([2,10,7,12]).toFixed(2),"7807.00");
 for(let i=0;i<9;i++)assert(d.advance(27+i,true));
 const learned=d.open().items.map(i=>i.pattern);
 assert(learned.length>7&&learned.length<=32);
 assert.equal(learned.length,new Set(learned).size);
 assert.deepEqual(device().open().items.map(i=>i.pattern),learned);
 assert(d.advance(32,true));assert(learned.every(p=>d.open().items.some(i=>i.pattern===p)));
 assert.deepEqual(Object.keys(JSON.parse(storage().getItem())).sort(),["at","round","seeds"]);
 storage().setItem("",'{"round":1,"at":1,"seeds":["bad"]}');
 assert.equal(d.open().items.length,0);assert(d.advance(12));d.clear();
 assert.equal(storage().getItem(),undefined);assert.equal(d.open().items.length,0);
});
const points=[[2,5,7,1],[9,3,4,11],[4,6,2,7],[15,8,2,3],[3,12,5,13],[11,2,9,10],[3,5,2,7],[7,2,7,3],[15,21,6,11],[9,5,12,15],[10,4,8,3],[11,14,2,8],[6,12,3,15],[2,1,7,3],[2,17,3,7],[10,5,4,9]];
const csv=(n,fn)=>["wind,area,time,heat,energy",...points.slice(0,n).map(x=>[...x,fn(...x)].join(","))].join("\n");
test("earned structural transfer works with new weights, reordered variables and a fresh subject",()=>{
 const {d,engine}=setup(),fn=(a,b,c,d)=>7+3*b*d+5*c*d-2*a;
 const text=csv(12,fn),t=I.parse(text);
 assert(!engine.learn(t).ok);
 assert(d.advance(157));
 const m=engine.learn(t);assert(m.ok,m.reason);assert.equal(m.methods.format,331);assert.equal(m.held,3);
 assert.equal(+m.predict(["3","4","5","6"]).value,fn(3,4,5,6));
 const record=engine.pack(m,text);d.clear();
 assert(!engine.learn(t).ok);
 assert.equal(+U.saved(record).predict(["3","4","5","6"]).value,fn(3,4,5,6));
 assert.throws(()=>U.saved(record.replace(/"ids":\[.*\]/,'"ids":[[500]]')));
 assert(d.advance(131));t.rows.at(-1)[4]="100";
 assert(!engine.learn(t).ok);
});
test("sufficient fitting rows enable independent search for another shape without practice",()=>{
 const {engine}=setup(),fn=(a,b,c,d)=>4*a*a+3*b*c-7*d+2;
 const m=engine.learn(I.parse(csv(16,fn)));assert(m.ok,m.reason);
 assert.equal(m.methods.format,331);assert.equal(+m.predict(["8","2","3","7"]).value,fn(8,2,3,7));
});
test("equally simple fits must agree before prediction",()=>{
 const {search}=setup(),X=points.map(([a,b,c])=>[a,b,c,a]);
 const r=search(X,X.map(([a,b,c])=>3*a*b+2*c+4),["a","b","c","d"]);
 assert(r.count>1);assert(Number.isNaN(r.run([2,3,4,5])));
});
test("the learned profit goal is verified in cents, including the previous whole unit",()=>{
 const {d,device}=setup(),q="how many units to make 300 profit at 20 cost 8 fixed 60";
 assert.match(d.target(q).answer,/checked profit/);
 assert(d.advance(812));assert.match(device().target(q).answer,/30 units.*300.00.*288.00/);
 assert.match(d.target("how many items to earn 1.99 profit at 1 cost 0.70").answer,/7 units/);
 assert.match(d.target(q.replace("20 cost","5 cost")).answer,/unreachable/);
 assert.match(d.target(q.replace("300","$300").replace("20","€20")).answer,/currency/);
 assert.match(device({quick:core.quick,economics:()=>({net:400})}).target(q).answer,/couldn’t verify/);
 assert.equal(d.target(q+" and buy stock"),null);
});
