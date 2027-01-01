const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const parts=["Apprentice39","Independent40","Boundary43","SkillLab","Cognition317","Transfer322","Strategy325","Independent326","Cognition327","Estimate326","Unified328"].map(n=>{
 const start=app.indexOf("const "+n+"=(()=>{"),end=app.indexOf("\n})();",start);
 assert(start>=0&&end>start,n);return app.slice(start,end+6);
});
const src=fs.readFileSync("unified328.js","utf8");
assert(app.includes(src));
assert.doesNotMatch(src,/\b(fetch|localStorage|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
const {U,I,C,B,E,S}=vm.runInNewContext([...parts,"({U:Unified328,I:Independent40,C:Cognition327,B:Boundary43,E:Estimate326,S:Strategy325})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const csv=["kg,delivery",...Array.from({length:48},(_,i)=>(i+1)+","+(i<18?"light":"heavy"))].join("\n");
test("a policy uses only fitting examples, including with hostile parent, archive and memory access",()=>{
 const trap=new Proxy({},{get:()=>assert.fail("External context consulted")});
 const t=I.parse(csv),m=U.learn(t,trap);
 assert(m.ok);assert.equal(m.held,12);assert.equal(m.used,36);
 const p=m.predict(["18.4"]);assert(p.estimated);assert.equal(p.value,"light");
 assert.equal(p.support,3);assert.match(p.witness,/Both fit/);
 assert.equal(m.predict(["19"]).estimated,false);assert.equal(m.predict([""]).value,null);
 t.rows[38][1]="light";const blocked=U.learn(t,trap);
 assert(!blocked.ok);assert.equal(blocked.predict,undefined);assert.equal(blocked.held,12);
 assert.deepEqual(p,m.predict(["18.4"]));
});
test("the three ways to locate a cutoff vote without incorporating the review partition",()=>{
 const t=I.parse(csv);t.rows=t.rows.slice(0,36);
 for(const r of t.rows)r[1]=+r[0]===1?"low":"high";
 t.rows[0][0]="-6";
 const s=U.propose(B,E,t),v=s.views[0];assert(v[0]!==v[1]);
 assert.equal(s.centers[0],v.slice().sort((x,y)=>x-y)[1]);
 assert(s.centers[0]>=-6&&s.centers[0]<=2);
});
test("the arithmetic vocabulary supplies an absolute-gap decision that single-column rules miss",()=>{
 const rows=Array.from({length:48},(_,i)=>{
   const a=20+((i*17)%47),b=a+(i%2?1:-1)*[1,2,9,10][i%4];
   return [String(a),String(b),Math.abs(a-b)>5?"inspect":"clear"];
 });
 const t={fields:["left","right"],target:"status",rows};
 const m=U.learn(t);assert(m.ok,m.reason);assert.match(m.rule,/abs/);
 assert.equal(m.predict(["20","10"]).value,"inspect");
 assert.equal(m.predict(["21","20"]).value,"clear");
 assert.equal(m.predict(["25","20"]).value,null);
});
test("decision memory uses checked calculations, blocks unsafe intermediates and expires on a topic change",()=>{
 let now=0;
 const model={name:"weight",fields:["a","b"],outside:x=>x[0]>25,predict:x=>x[0]*x[1]};
 const engine=U.create({clock:()=>now,transfer:{open:()=>({skills:[model]})}});
 const rec=engine.pack(engine.learn(I.parse(csv)),csv);
 const ask=q=>engine.prediction(q,()=>[rec]);
 assert.match(ask("predict delivery for weight(3,4)").answer,/12 → delivery · light/);
 assert.match(ask("predict delivery for weight with 5 and 4").answer,/20 → delivery · heavy/);
 assert.match(ask("what about 18.4?").answer,/Estimate/);
 assert.match(ask("why?").answer,/Both fit/);
 now+=300001;assert.equal(ask("why"),null);
 assert(ask("Predict delivery for 17").privateTurn);
 assert.equal(ask("hello"),null);assert.equal(ask("and 18"),null);
 assert.match(ask("predict delivery for weight(37,8)").answer,/couldn’t verify/);
 assert.match(ask("predict delivery for weight(1,2,3)").answer,/couldn’t verify/);
 assert.match(ask("predict delivery for weight(4,send)").answer,/couldn’t verify/);
 assert.match(U.recall([rec,rec],"delivery","23").answer,/Several/);
 assert(U.saved(csv).ok);assert.equal(U.saved(csv).source,undefined);
});
test("a verified practice method moves to the independent table flow and replays with its original method set",()=>{
 const db=new Map(),storage=()=>({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)});
 const c=C.device(storage),engine=U.create({search:U.activate(S.device(storage),c)});
 const inputs=[[1,3],[2,18],[34,6],[24,27],[61,9],[39,32],[17,55],[70,18],[47,51],[92,7],[59,68],[75,68],[81,65],[110,54],[114,83],[99,124]];
 const raw=["a,b,fee",...inputs.map(([x,y])=>[x,y,4+2*(x+y)+3*Math.max(0,x+y-71)].join(","))].join("\n");
 assert(!engine.learn(I.parse(raw)).ok);
 c.advance(202);const m=engine.learn(I.parse(raw));assert(m.ok,m.reason);
 assert.equal(m.methods.format,327);
 const rec=engine.pack(m,raw);c.clear();
 assert.equal(engine.saved(rec).predict(["41","40"]).value,"196");
 assert.match(engine.recall([rec],"fee","41,40").answer,/196/);
 assert.throws(()=>engine.saved(rec.replace('"rule":"','"rule":"corrupt')));
});
test("the shared resolver prioritizes support and saved skills and passes citations and reviews through",()=>{
 const calls=[],engine=U.create({
   dialogue:{turn:q=>q==="worried"?{answer:"support"}:null},
   tutor:{reset(){},turn:q=>{calls.push(q);return {answer:"examples"};}},
   transfer:{question:q=>q==="known"?{answer:"saved"}:null},
   study:()=>({ask:(q,get)=>get(q)}),methods:()=>({get:q=>"proof "+q})
 });
 assert.equal(engine.local("worried","known").answer,"support");
 assert(engine.local("known","known").privateTurn);
 assert.equal(engine.local("other","other").answer,"examples");
 assert.deepEqual(calls,["other"]);assert.equal(engine.proof("source"),"proof source");
});
