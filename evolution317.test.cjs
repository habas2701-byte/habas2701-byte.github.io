const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {app}=require("./speech-fixture.cjs");
const files=["cognition317.js","evolution-device.js","venture317.js","venture-device.js"];
const modules=["Apprentice39","Independent40","Boundary43","SkillLab"];
const parts=modules.map(m=>{
  const start=app.indexOf("const "+m+"=(()=>{"),end=app.indexOf("\n})();",start);
  assert.ok(start>=0&&end>start,m);return app.slice(start,end+6);
});
for(const f of files){const s=fs.readFileSync(f,"utf8");assert.ok(app.includes(s));assert.doesNotMatch(s,/\b(fetch|XMLHttpRequest|eval|Function|sendBeacon|WebSocket)\s*\(/);parts.push(s);}
const {C,V,L,D,E}=vm.runInNewContext([...parts,"({C:Cognition317,V:Venture317,L:SkillLab,D:ventureDevice,E:evolutionDevice})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const table=(fn,n=32)=>({fields:["length","offset"],target:"distance",rows:Array.from({length:n},(_,i)=>{
 const a=i+1,b=1+(i*i+3*i)%19;return [a,b,fn(a,b)].map(String);
})});
function store(){
 const m=new Map();return {getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
test("3.28 retains Cognitive Evolution and the pinned engine",()=>{
 const source=JSON.parse(fs.readFileSync("release-source.json"));
 assert.equal(source.version,"3.28");assert.equal(source.engine,"3.16");assert.equal(source.release,JSON.parse(fs.readFileSync("dist/release.json")).release);
});
test("Composed programs generalize beyond observed numbers and existing feature vocabulary",()=>{
 const fn=(a,b)=>7+2*Math.sqrt(a*a+b*b),t=table(fn);
 assert.equal(L.study(t).ok,false);
 const m=C.discover(t,[],[]);assert.ok(m.ok);assert.equal(m.kind,"program");assert.equal(m.held,8);
 for(let a=35;a<95;a++)assert.ok(Math.abs(+m.predict([String(a),"21"]).value-fn(a,21))<1e-7);
 assert.equal(m.predict(["oops","2"]).value,null);
 t.rows.at(-1)[2]="8";const blocked=C.discover(t,[],[]);
 assert.equal(blocked.ok,false);assert.match(blocked.reason,/row 32/);
});
test("A synthesized rule transfers to a differently named and reordered table",()=>{
 const m=C.learn(table((a,b)=>Math.sqrt(a+b)));
 const rows=Array.from({length:36},(_,i)=>{const a=i+1,b=i*i%13+1,c=i*3%17+2;return [a,b,c,Math.sqrt(a+c)*b+2].map(String);});
 const t={fields:["width","copies","height"],target:"result",rows};
 assert.equal(L.study(t).ok,false);
 const r=C.discover(t,[m],[]);assert.ok(r.ok);assert.match(r.rule,/skill 1/);
 for(let i=40;i<100;i++)assert.ok(Math.abs(+r.predict([String(i),"13","7"]).value-(Math.sqrt(i+7)*13+2))<1e-6);
});
test("Neural architecture search, numerical veto, abstention and reliability feedback",()=>{
 const fn=x=>1/(1+Math.exp(-(x-50)/16));
 const t={fields:["x"],target:"a",rows:Array.from({length:48},(_,i)=>{const x=i<2?i*100:(1+(i*37)%99);return [String(x),String(fn(x))];})};
 const m=C.discover(t,[],[]);assert.ok(m.ok);assert.equal(m.trials.length,3);assert.ok(m.width);
 assert.equal(m.predict(["101"]).value,null);assert.equal(m.predict(["33.5"]).estimated,true);
 for(let i=0;i<100;i++)assert.ok(Math.abs(+m.predict([String(i+.5)]).value-fn(i+.5))<.05);
 t.rows.at(-1)[1]="900";assert.equal(C.discover(t,[],[]).ok,false);
 assert.equal(C.prior([{width:8,success:true},{width:12,success:false}])[0].width,8);
});
test("No alternate model can rescue a veto from a simpler fitted formula",()=>{
 const t=table((x,y)=>x*y);t.rows.at(-1)[2]="900";
 assert.match(C.discover(t,[],[]).reason,/reserved/);
});
test("Autonomous practice and rechecked skill retention survive a device restart",()=>{
 const s=store();let now=1;const first=E(()=>s,()=>now);
 for(const seed of [0,5000,68,90123,11099,109832]){
   const last=first.advance(seed,true).history.at(-1);
   assert.equal(last.correct,32);assert.equal(last.success,true);
 }
 const second=E(()=>s,()=>now);assert.equal(second.skills().length,2);
 assert.equal(second.advance(7).history.length,6);now+=21600000;
 assert.equal(second.advance(8).history.length,7);
 second.clear();assert.equal(second.skills().length,0);
});
const sample={text:V.example,available:"1000",reserve:"800",limit:"50",currency:"EUR"};
test("Portfolio reconciles gross, net, operating profit, loss detection and caps in cents",()=>{
 const r=V.review(sample),[a,b]=r.rows;
 assert.equal(r.profit,50300);assert.equal(r.net,217800);
 assert.equal(a.offer,"Trail kit");assert.equal(a.profit,64300);assert.equal(a.cap,5000);
 assert.equal(b.profit,-14000);assert.equal(b.cap,0);assert.ok(b.flags.length);
 assert.ok(a.forecast.history.length===2);assert.equal(a.forecast.history[0].prediction,42000);
 assert.equal(V.review({...sample,reserve:"999.99"}).cap,1);
 assert.equal(V.review({...sample,reserve:"1001"}).cap,0);
});
test("Forecast errors use earlier periods only and method selection adapts",()=>{
 const f=values=>V.review({...sample,text:V.header+"\n"+values.map((p,i)=>["2026-03-"+String(2+7*i).padStart(2,"0"),"A",100,30,p,0,0,0,0,0].join(",")).join("\n")}).rows[0].forecast;
 const one=f([100,200,250,275]),two=f([100,200,250,500]);
 assert.equal(one.history[1].method,"damped trend");
 assert.equal(one.history[1].prediction,two.history[1].prediction);
 assert.notEqual(one.history[1].actual,two.history[1].actual);
});
test("Malformed or overlapping snapshots and missing weeks fail closed",()=>{
 for(const data of [{limit:"-1"},{reserve:"0.001"},{currency:"XXX"},{text:V.example+"\n"+V.example.split("\n")[1]},
   {text:V.example.replace("2026-03-16","2026-03-17")},{text:V.example.replace("800,32","12,32")},
   {text:V.example.replace("Trail kit","=eval()")}])assert.throws(()=>V.review({...sample,...data}));
});
test("Local operator runs once per day with explicit persistence and stale write protection",()=>{
 let day="2026-03-24";const m=store(),d=D(()=>m,()=>day);
 assert.equal(d.tick(),null);assert.equal(d.save(sample,""),1);
 const first=d.load();assert.equal(first.tasks[0].name,"Desk mat");
 assert.equal(d.tick(),null);day="2026-03-26";assert.equal(d.tick(),2);
 assert.throws(()=>d.toggle(0,first.token));
 assert.equal(d.toggle(0,d.load().token),1);
 assert.equal(d.load().done.length,1);d.clear(d.load().token);
 assert.equal(d.tick(),null);
});
test("Market excerpts are deduplicated and maintain source references",()=>{
 const a={title:"Product",body:"A waiting list for spare parts."};
 const out=V.signals([a,a,{title:"Trends",body:"Falling demand for products."}]);
 assert.equal(out.length,2);assert.equal(out[1].source,3);assert.match(out[1].snippet,/Falling/);
});
