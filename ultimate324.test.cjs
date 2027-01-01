const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const files=["ultimate324.js","venture317.js","demonstrations323.js","example-engine323.js","example-dialogue323.js"];
const src=files.map(f=>fs.readFileSync(f,"utf8"));
const start=app.indexOf("  const currencies={EUR:"),end=app.indexOf("  const strength=10;",start);
assert(start>=0&&end>start);
const {U,tutor,V,quick}=vm.runInThisContext("(()=>{const Core=(()=>{"+app.slice(start,end)+
  "return {amount,currencies,economics,cents,quick};})();\n"+src.join("\n")+
  "\nreturn {U:Ultimate324,tutor:exampleTutor323(()=>null,s=>s),V:Venture317,quick:Core.quick}})()");
test("one orb replaces the release directories and keeps all four learners local",()=>{
  assert(app.includes(src[0]));
  assert(!/\b(fetch|sendBeacon|eval|XMLHttpRequest|Function|WebSocket|importScripts|innerHTML)\b/.test(src[0]));
  assert(!app.includes('"Command guide"')&&!app.includes('"All abilities"'));
  for(const key of ["function guide(){Orbit.find();}","function domain(){Orbit.find();}","Orbit.mount();","function home46()"])assert(app.includes(key),key);
});
test("find distinct jobs once, search by task or historical title, never run during search",()=>{
  let called=0;
  const enter=()=>called++,a=["Profit II","Analyze sales",enter],b=["Profit III","Analyze costs",enter];
  const d=U.directory([[a,b], [a,["Ledger","Sales and costs",enter]]]);
  assert.equal(d.items.length,3);assert.equal(d.search("profit").length,2);
  assert.equal(d.search("help me analyze my sales")[0].note,a[1]);
  assert.equal(d.search("PROFIT III")[0].note,b[1]);
  assert.equal(d.search("unknown").length,0);assert.equal(called,0);
  d.search("profit")[0].open();assert.equal(called,1);
});
test("table, question, text and weekly records use different validators",()=>{
  assert.equal(U.kind("a,b,c\n4,2,8\n5,2,?"),"table");
  assert.equal(U.kind("4 by 2 => 8\n3 by 5 → 15"),"questions");
  assert.equal(U.kind("Lake-4 → LAKE/004\ngreen-32 → GREEN/032"),"procedure");
  assert.equal(U.kind(V.example),"weekly");
  for(const q of ["","one row","mail\naccount","a,b,c\n"+"0".repeat(80001)])assert.equal(U.kind(q),null);
});
const sale=quick("sell 40 at €25, cost €10, fixed €100");
test("the verified examples cross-check both denominators against the original economics",()=>{
  const result=U.review(sale,tutor);
  assert.equal(result.heading,"€500 before tax");
  assert.match(result.answer,/60%.*150%.*32.*€380.*7 sales/);
  assert(result.privateTurn);
  const bad={get:()=>({tasks:[{name:"Markup",verified:true,formula:{predict:()=>20}}]})};
  assert.match(U.review(sale,bad).answer,/margin unverified.*markup unverified/);
  assert.throws(()=>U.review({...sale,net:1},tutor));
  assert.match(U.review(quick("sell 3 at £1, cost £0"),tutor).answer,/markup undefined/);
});
test("edits preserve fixed costs, recalculate totals and reject currency changes or fractional items",()=>{
  const updated=U.revise(sale,"what if cost was €12.50");
  assert.equal(updated.net,40000);assert.equal(sale.net,50000);
  assert.match(U.review(updated,tutor).answer,/50%.*100%.*€300/);
  assert.equal(U.revise(updated,"change sales to 12").net,5000);
  assert.throws(()=>U.revise(updated,"sales 4.5"));
  assert.throws(()=>U.revise(updated,"price $5"));
  assert.equal(U.revise(sale,"price drops 10%"),null);
  assert.match(U.review(U.revise(sale,"price 9"),tutor).answer,/before scaling/);
});

const parts=["cognition317.js","transfer322.js","transfer-device.js"].map(p=>fs.readFileSync(p,"utf8"));
for(const part of parts)assert(app.includes(part));
const {T,extra,device}=vm.runInThisContext("(()=>{"+parts.join("\n")+
  "\nreturn {T:Transfer322,extra:Cognition317.symbolic,device:transferDevice322}})()");
const points=Array.from({length:28},(_,i)=>[i+1,1+(i*i*3+13*i+7)%31]);
test("compare the same fitting, reserved and unseen rows with and without extended formula search",()=>{
  // Designed coverage test. Partial guesses count as failures. No score
  // from these known families is a measure of general intelligence.
  const tasks=[
    (a,b)=>a+b,(a,b)=>a*b,(a,b)=>a/b,(a,b)=>a-b,Math.hypot,Math.min,Math.max,(a,b)=>Math.abs(a-b),
    (a,b)=>Math.sqrt(a+b),(a,b)=>Math.log1p(a+b),(a,b)=>Math.sqrt(a*b),(a,b)=>Math.log1p(a*b),
    (a,b)=>Math.sqrt(a)+Math.sqrt(b),(a,b)=>a*a+b*b,(a,b)=>Math.log1p(a)+Math.log1p(b),(a,b)=>Math.sqrt(a)+b,
    (a,b)=>a%b,(a,b)=>Math.sin(a+b),(a,b)=>Math.floor(a/b),(a,b)=>Math.cos(a*b)
  ];
  const score=[0,0],wrong=[0,0];
  for(const f of tasks){
    const rows=points.slice(0,16).map(([a,b])=>[a,b,f(a,b)]);
    const result=[null,extra].map((fn,k)=>{
      const m=T.study(rows,2,[],4,fn);
      if(!m.ok)return false;
      assert.equal(m.held,4);
      const predictions=points.slice(16).map(x=>[m.predict(x),f(...x)]);
      if(predictions.some(([v,y])=>v!==null&&Math.abs(v-y)>1e-6*Math.max(1,Math.abs(y)))){wrong[k]++;return false;}
      if(predictions.some(([v])=>v===null))return false;
      score[k]++;return true;
    });
    if(result[0])assert(result[1]);
  }
  console.log("Designed numeric checks out of",tasks.length,"before and after",score,"wrong",wrong);
  assert(score[1]>score[0]);assert.deepEqual(wrong,[0,0]);
});
test("a reserved failure is final even when another learner is available",()=>{
  const rows=points.slice(0,12).map(([a,b])=>[a,b,a+b]);
  rows.at(-1)[2]++;
  const failed=T.study(rows,2,[],3,()=>assert.fail("Second chance after a veto"));
  assert(!failed.ok);assert.match(failed.reason,/Reserved row/);
  const extended=points.slice(0,12).map(([a,b])=>[a,b,Math.sqrt(a+b)]);
  extended.at(-1)[2]++;
  assert.match(T.study(extended,2,[],3,extra).reason,/Reserved row/);
});
test("a combined skill can be saved by choice, verified on restart and used in another problem",()=>{
  const db=new Map(),storage=()=>({getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)});
  const connect=()=>device(storage,Date.now,()=>{},extra);
  const raw=["a,b,length",...points.slice(0,12).map(([a,b])=>[a,b,Math.sqrt(a+b)].join(",")),"19,6,?"].join("\n");
  const d=connect(),r=d.solve(raw);
  assert(r.m.symbolic);assert(Math.abs(r.answers[0].value-5)<1e-6);assert.equal(db.size,0);
  d.remember(raw,r.token);
  const saved=connect().open().skills;
  assert.equal(saved.length,1);assert.match(saved[0].rule,/sqrt/);
  const rows=points.slice(0,14).map(([a,b],i)=>[a,b,3+i%5,Math.sqrt(a+b)*(3+i%5)]);
  const m=T.study(rows,3,saved,4,extra);
  assert(m.ok);assert(m.parents.includes("length"));assert(Math.abs(m.predict([19,6,3])-15)<1e-6);
});
