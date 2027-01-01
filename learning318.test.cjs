const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const {app}=require("./speech-fixture.cjs");
const files=["induction318.js","exceptions318.js","practice318.js","reason318.js","autodidact318.js","learn-ui318.js"];
const src=files.map(f=>fs.readFileSync(f,"utf8"));
for(const code of src){assert.ok(app.includes(code));assert.doesNotMatch(code,/\b(eval|fetch|Function|sendBeacon|XMLHttpRequest|WebSocket|importScripts|openURL)\s*\(|\.innerHTML/);}
const {I,P,R,device}=vm.runInNewContext([...src,"({I:Induction318,P:Practice318,R:Reason318,device:makeAutodidact318})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const store=()=>{let raw=null;return {getItem:()=>raw,setItem:(_,s)=>raw=s,removeItem:()=>raw=null};};
const words=["Amber","brOwn","aZure","willow","NORTH","SNOW","LARGE","River","spruce","orange","April","WATER"];
const pairs=words.map((w,i)=>[w+"-"+(i+5),w.toUpperCase()+"/"+String(i+5).padStart(3,"0")]);
test("An unfamiliar naming guide yields a checked procedure and rejects unrelated inputs",()=>{
 const text="Use these real examples.\n"+pairs.map(r=>r.join(" → ")).join("\n");
 const m=I.study(I.parse(text));assert.ok(m.ok);assert.equal(m.used,9);assert.equal(m.stats.total,3);
 assert.equal(m.predict("sand-52"),"SAND/052");assert.equal(m.predict("sand 52"),null);
 assert.throws(()=>I.study(pairs.concat([pairs[0]])),/different/);
 assert.throws(()=>I.parse("abc → x → y"),/one input/);
});
test("A withheld contradiction is a veto, never an invitation to refit",()=>{
 const x=structuredClone(pairs);x.at(-1)[1]="incorrect";
 const m=I.study(x);assert.equal(m.ok,false);assert.equal(m.predict,undefined);assert.equal(m.stats.first.index,3);
});
test("A partial demonstration does not license a guess. Pick an input that distinguishes rules",()=>{
 const x=["PINE","CHALK","BLUE","TEST"].map(w=>[w,w]);
 assert.equal(I.fit(x).predict("coral"),null);
 const reads=[];const a=I.explore(x,["GOLD","SunSet","blue"],w=>{reads.push(w);return w.toUpperCase();});
 assert.deepEqual(reads,["SunSet"]);assert.equal(a.m.predict("sAnd"),"SAND");
});
test("Two verified procedures compose to solve a problem outside the single-step grammar",()=>{
 const s=store(),d=device(()=>s);
 const first=words.map(w=>[w,w.slice(0,3)+"!"]);
 const second=words.map(w=>[w.slice(0,3)+"!",w.slice(1,3)]);
 const target=words.map(w=>[w,w.slice(1,3)]);
 assert.equal(I.study(target).ok,false);
 d.remember("begin",d.candidate(first));d.remember("finish",d.candidate(second));
 const draft=d.candidate(target);assert.ok(draft.model.ok);assert.equal(draft.model.rule,"begin → finish");
 d.remember("middle",draft);
 assert.equal(device(()=>s).use("middle","sKyline").value,"Ky");
 assert.throws(()=>d.forget("begin",d.open().token),/needs/);
});
test("Known teacher is used only for the chosen practice inputs. Skills replay after a restart",()=>{
 assert.equal(P.allowed("date en-US","2028-02-29"),true);
 assert.equal(P.allowed("date en-US","2027-02-29"),false);
 assert.equal(P.allowed("list es-ES","Ana|Luis|Isabel"),true);
 const s=store(),d=device(()=>s);
 assert.ok(d.resolve("date nl-NL","2127-08-03",false,55).reason);assert.equal(s.getItem(),null);
 const sample=d.resolve("date nl-NL","2127-08-03",true,55);assert.ok(sample.acquired);
 assert.equal(s.getItem().includes("2127-08-03"),false);
 const restored=device(()=>s);
 assert.equal(restored.use("date nl-NL","2127-08-03").value,sample.value);
 assert.ok(restored.use("date nl-NL","2025-02-29").reason);
 assert.equal(restored.resolve("date nl-NL","2127-08-03",true,99).acquired,undefined);
 const broken=JSON.parse(s.getItem());broken.practice[0].held[0][1]="wrong";s.setItem("",JSON.stringify(broken));
 assert.throws(()=>restored.use("date nl-NL","2127-08-03"),/failed replay/);
});
test("Every local practice goal has fresh, disjoint checks and never assumes a locale order",()=>{
 for(const name of P.lessons){
  const r=P.run(name,197011);assert.ok(r.ok,name+" "+r.reason);
  assert.equal(r.stats.correct,32);assert.ok(r.log.length);
  const a=P.replay(r);assert.ok(a.predict(r.sample));
 }
});
test("Automatic pacing, stale edits, data clearing and protection of a prior version",()=>{
 let t=1;const s=store(),d=device(()=>s,()=>t),draft=d.candidate(pairs);
 assert.equal(d.advance(45),true);assert.equal(d.advance(46),false);
 assert.throws(()=>d.remember("label",draft),/changed/);
 t+=21600000;assert.equal(d.advance(49),true);
 d.remember("label",d.candidate(pairs));assert.equal(d.use("label","ice-205").value,"ICE/205");
 assert.throws(()=>d.remember("label",d.candidate(pairs)),/in use/);
 d.clear(d.open().token);assert.equal(s.getItem(),null);
});
test("A contextual exception can be learned from a native teacher and replayed without it",()=>{
 const item=P.run("list es-ES",5523),m=P.replay(item);
 assert.ok(item.ok);
 const fmt=new Intl.ListFormat("es-ES");
 for(const end of ["Isabel","Índice","hijo","Hiena","Helena","Alejo"]){
   const words=["Ana","Luis",end];
   assert.equal(m.predict(words.join("|")),fmt.format(words));
 }
});
test("Novel conditional output is discovered on another field, without preconfigured exceptions",()=>{
 const target=x=>{const [a,b,c]=x.split("|");return a+" + "+b+(/^q/i.test(b)?" ~ ":" : ")+c;};
 const initial=["brown|red|sky","LAVa|GOLD|Sea","lime|FirsT|ICE","tIDe|sea|wAtER"].map(x=>[x,target(x)]);
 const base=I.fit(initial),x="wind|Quartz|clay";assert.notEqual(base.predict(x),target(x));
 const repair=vm.runInNewContext(src.slice(0,2).join("\n")+"\nExceptions318.repair");
 const result=repair(base,target);
 assert.ok(result.initialErrors);assert.equal(result.m.predict(x),target(x));
});
test("A hidden prerequisite model supports shortest plans, impossible goals and no-op commands",()=>{
 const model=R.model(4,["charge","load","finish"],(s,a)=>a==="charge"?s|1:a==="load"?(s&1?s|2:null):((s&3)===3?(s|4)&~1:null));
 const p=R.plan(model,0,6);assert.equal(p.map(x=>x.action).join(" "),"charge load finish");
 assert.equal(R.plan(model,0,8),null);assert.equal(R.plan(model,2,2).length,0);
 assert.throws(()=>R.model(4,["change"],s=>s&1?s^2:s),/another switch/);
});
test("Each intervention is distinct and held-out transitions include rejected actions",()=>{
 for(let n=5;n<=8;n++){
  const m=R.experiment(2431+n,n);assert.ok(m.ok);assert.equal(m.goals,32);assert.equal(m.fresh+m.probes,n*2**n);
  assert.equal(new Set(m.model.history.map(r=>r[0]+" "+r[1])).size,m.probes);
  assert.ok(m.model.history.some(r=>r[2]===null));
 }
});
test("Labels resembling instructions remain plain data",()=>{
 const x=I.study(pairs.map(([w,y])=>[w,"<img> "+y]));assert.ok(x.ok);
 assert.equal(x.predict("rain-8"),"<img> RAIN/008");assert.equal(x.predict("bad\nrain-8"),null);
 assert.throws(()=>I.parse("x".repeat(24001)),/under/);
});
