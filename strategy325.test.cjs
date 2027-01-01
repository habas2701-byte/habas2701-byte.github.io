const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const parts=["Apprentice39","Independent40","Boundary43","SkillLab","Cognition317","Transfer322","Strategy325","Venture317","Ultimate324"].map(name=>{
  const start=app.indexOf("const "+name+"=(()=>{"),end=app.indexOf("\n})();",start);
  assert(start>=0&&end>start,name);return app.slice(start,end+6);
});
const source=fs.readFileSync("strategy325.js","utf8");
assert(app.includes(source));
assert.doesNotMatch(source,/\b(fetch|XMLHttpRequest|sendBeacon|eval|Function|WebSocket|importScripts|innerHTML)\b/);
const {S,C,T,device,route}=vm.runInNewContext([...parts,fs.readFileSync("transfer-device.js","utf8"),
  "({S:Strategy325,C:Cognition317,T:Transfer322,device:transferDevice322,route:Ultimate324.kind})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const fixture=()=>{
  const data=new Map(),storage=()=>({getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)});
  let now=42;
  const lab=S.device(storage,()=>now),search=S.extend(C.symbolic,lab);
  return {lab,data,storage,search,open:()=>device(storage,Date.now,()=>{},search),later:()=>now+=21600000};
};
const table=Array.from({length:24},(_,i)=>{
  const a=1+(37*i+17)%113,b=2+(i*5)%13,c=2+(i*13)%17;
  return [a,b,c,Math.ceil(a/b)*c];
});
const csv=["quantity,capacity,rate,shipping",...table.map(r=>r.join(",")),"75,8,4,?"].join("\n");
test("practice distinguishes rules from probes, survives restart and respects the interval",()=>{
  const {lab,data,storage,later}=fixture();
  assert.equal(lab.open().programs.size,0);
  assert.equal(lab.advance(568).programs.size,8);
  assert.equal(lab.advance(701).round,1);
  later();assert.equal(lab.advance(702).round,2);
  assert.equal(S.device(storage).open().programs.size,8);
  assert(!JSON.stringify([...data]).includes("quantity"));
  data.set("auron.strategies.325",'{"round":4,"seeds":["bad",null,3.8,-1]}');
  assert.equal(S.device(storage).open().programs.size,0);
  lab.clear();assert.equal(lab.open().programs.size,0);
});
test("a simulation unlocks a calculation that was unavailable before practice, including on reordered inputs",()=>{
  const {open,lab,search}=fixture();
  assert(!T.study(table,3,[],6,search).ok);
  lab.advance(9832);
  const m=T.study(table,3,[],6,search);
  assert.equal(m.predict([75,8,4]),40);
  assert.equal(m.source,"Containers");
  const reorder=table.map(([a,b,c,y])=>[b,c,a,y]);
  assert.equal(T.study(reorder,3,[],6,search).predict([8,4,75]),40);
  const d=open(),r=d.solve(csv);assert.equal(d.open().skills.length,0);
  d.remember(csv,r.token);lab.clear();
  assert.match(open().question("calculate shipping for rate 4, quantity 75 and capacity 8").answer,/shipping · 40/);
  assert.match(open().question("what is shipping with 8 capacity, 75 quantity, 4 rate").answer,/shipping · 40/);
  for(const s of ["rate 4, rate 8, 75 quantity","capacity 4 and 20 quantity","rate 2, quantity 75, capacity 8, send 5"])
    assert.match(open().question("calculate shipping for "+s).answer,/give each value once/);
  assert.equal(open().question("send a message"),null);
  lab.advance(9832);
  const bad=table.map(r=>r.slice());bad.at(-1)[3]++;
  assert.match(T.study(bad,3,[],6,search).reason,/Reserved/);
});
test("one numeric input works, and short explanations can outrank fitted coincidences",()=>{
  const {search}=fixture();
  const raw="time,cost\n1,4\n2,6\n3,8\n4,10\n5,12\n6,14\n8,?";
  assert.equal(route(raw),"table");const t=T.parse(raw);
  assert.equal(T.study(t.rows,t.n,[],2,search).predict([8]),18);
  const data=Array.from({length:16},(_,i)=>[i+1,1+(i*i*3+13*i+7)%31]);
  for(const f of [(a,b)=>a%b,(a,b)=>Math.floor(a/b),(a,b)=>Math.sin(a+b),(a,b)=>Math.cos(a*b)]){
    const rows=data.map(x=>[...x,f(...x)]),m=T.study(rows,2,[],4,search);
    assert(m.ok);assert(Math.abs(m.predict([29,7])-f(29,7))<1e-8);
  }
});
test("separate policies for two zones refuse new categories, unknown boundaries or held-out failures",()=>{
  const t={fields:["zone","kg"],target:"action",rows:[]};
  for(const x of [1,2,3,4,5,6,7,8,9,10,11,12,0,13,14,15])for(const zone of ["east","west"])
    t.rows.push([zone,String(x),x<=(zone==="east"?4:8)?"ship":"hold"]);
  assert.equal(route(["zone,kg,action",...t.rows.map(r=>r.join(","))].join("\n")),"policy");
  assert(!C.discover(t,[],[]).ok);
  const m=C.discover(t,[],[],S);assert.equal(m.kind,"combined");
  assert.equal(m.predict(["east","6"]).value,"hold");
  assert.equal(m.predict(["west","6"]).value,"ship");
  assert.equal(m.predict(["east","4.5"]).value,null);
  assert.equal(m.predict(["south","7"]).value,null);
  t.rows.at(-1)[2]="ship";
  assert(!C.discover(t,[],[],S).ok);
});
test("a combined policy derives a boundary from multiple numeric inputs",()=>{
  const t={fields:["items","unit"],target:"band",rows:[]};
  for(const [a,b] of [[1,2],[8,7],[9,1],[4,7],[2,4],[12,3],[3,5],[5,6],[1,8],[6,5],[2,9],[3,7],[5,3],[9,4],[10,2],[3,9],[1,11],[8,5],[4,2],[7,4],[6,1],[6,8],[7,2],[5,8]])
    t.rows.push([String(a),String(b),a*b>20?"high":"low"]);
  const m=C.discover(t,[],[],S);
  assert(m.ok,m.reason);assert.equal(m.predict(["2","5"]).value,"low");
  assert.equal(m.predict(["11","3"]).value,"high");
});
