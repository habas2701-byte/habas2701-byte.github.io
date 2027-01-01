const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const parts=["Apprentice39","Independent40","Boundary43","SkillLab","Cognition317","Strategy325","Independent326"].map(n=>{
 const start=app.indexOf("const "+n+"=(()=>{"),end=app.indexOf("\n})();",start);
 assert(start>=0&&end>start,n);return app.slice(start,end+6);
});
const source=fs.readFileSync("independent326.js","utf8");
assert(app.includes(source));
assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
const {learn,H,I}=vm.runInNewContext([...parts,"({learn:(t,history=true)=>Cognition317.discover(t,[],[],Strategy325,history?Independent326:null),H:Independent326,I:Independent40})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const fixture=()=>({fields:["kg"],target:"delivery",rows:[...Array.from({length:48},(_,i)=>i+1),18.1,18.3,18.55,18.6,18.7,18.8,18.9].map(x=>[String(x),x<18.65?"standard":"freight"])});
const csv=()=>["kg,delivery",...fixture().rows.map(r=>r.join(","))].join("\n");
test("no archive leaves the old learner unchanged, independent review can veto but never correct the draft",()=>{
 const t=fixture(),base={...t,rows:t.rows.slice(0,48)};
 const a=learn(base),b=learn(base,false);
 assert.equal(a.used,36);assert.equal(a.held,12);
 for(const x of ["1","18.42","18.6","19","40"])assert.deepEqual(a.predict([x]),b.predict([x]));
 const before=JSON.stringify(t),m=learn(t);
 assert(m.ok);assert.equal(m.held,12);assert.equal(m.used,43);assert.equal(m.report.surprises,2);
 assert.match(H.change(m.report,m.fields),/18–19 to 18.6–18.7/);
 assert.equal(m.predict(["18.59"]).estimated,false);assert.equal(m.predict(["18.63"]).estimated,true);
 assert.equal(JSON.stringify(t),before);
 t.rows[37][1]="standard";const v=learn(t);
 assert(!v.ok);assert.equal(v.report.surprises,m.report.surprises);
 assert.deepEqual(v.report.before,m.report.before);assert.match(v.reason,/reserved/);
});
test("use records beyond the old budget, including contradictions outside the gap",()=>{
 const t=fixture();t.rows.push(["53","standard"]);
 assert(!learn(t).ok);
 assert(learn(t,false).ok);
 t.rows.pop();t.rows.push(["18.63","standard"],["18.66","freight"]);
 const m=learn(t);assert.equal(m.used,45);
 assert.equal(m.predict(["18.63"]).estimated,false);
});
test("updates preserve row order, deduplicate repeated exports and block conflicts",()=>{
 const raw=csv(),extended=H.append(raw,raw+"\n18.63,standard");
 assert.equal(extended,raw+"\n18.63,standard");
 assert.throws(()=>H.append(raw,"kg,delivery\n18.60,freight"),/disagree/);
 assert.throws(()=>H.append(raw,raw),/No new/);
 assert.throws(()=>H.append(raw,"size,delivery\n18.59,standard"),/header/);
 assert.equal(I.parse(extended).rows.length,56);
 const saved=H.mark+extended;
 assert.match(H.recall([saved],"Delivery","18.63").answer,/delivery · standard/);
 assert.match(H.recall([saved],"Delivery","18.64").answer,/Estimate/);
 assert.match(H.recall([saved,saved],"Delivery","18.63").answer,/Several/);
 assert.doesNotMatch(H.recall([raw],"Delivery","18.63").answer,/standard/);
});
test("unseen categorical input abstains and reversal is learned",()=>{
 const t=fixture();t.fields.unshift("route");
 t.rows=t.rows.map(([x,y],i)=>[i%2?"a":"b",x,y==="standard"?"X":"Y"]);
 const m=learn(t);
 assert(m.ok);assert.equal(m.predict(["a","5"]).value,"X");assert.equal(m.predict(["c","2"]).value,null);
});
test("a local instrument teaches unknown discrete boundaries without repeat readings, failed review blocks use",()=>{
 for(const boundary of [1,200,613,999,1439,1440]){
   const seen=new Set(),m=H.measure(0,1440,x=>{
    assert(!seen.has(x));seen.add(x);return x<boundary?"late":"early";
   });
   assert.equal(m.at,boundary);assert.equal(m.checks,32);assert.equal(seen.size,m.observations+32);
   let count=0;
   assert.equal(H.measure(0,1440,x=>++count===m.observations+1?"wrong":x<boundary?"late":"early"),null);
 }
 assert.equal(H.measure(0,1440,()=>"same"),null);
});
test("check actual device time zone transitions, including a half-hour change and no transition",()=>{
 const now=Date.UTC(2025,0,1);
 assert.equal(H.clocks("Europe/Amsterdam",now).at*60000,Date.UTC(2025,2,30,1));
 assert.equal(H.clocks("Australia/Lord_Howe",now).at*60000,Date.UTC(2025,3,5,15));
 assert.match(H.clocks("UTC",now).answer,/No offset/);
 assert.throws(()=>H.clocks("Not/Real",now));
});
