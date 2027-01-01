"use strict";
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {advance,previous}=require("./background.cjs"),{modules}=require("./study-lab.cjs");
const {StudyGraph,OperationLab,OrbWeb,StudyCycle,AuronStudy,MethodLab}=modules();
const script=f=>fs.readFileSync(f,"utf8");
const {makePublicStudy:factory,makeStudyDevice,makeMethodDevice}=vm.runInNewContext(
  ["public-study.js","study-device.js","method-device.js"].map(script).join("\n")+
  "\n({makePublicStudy,makeStudyDevice,makeMethodDevice})",
  {StudyGraph,OperationLab,OrbWeb,StudyCycle,AuronStudy,MethodLab,AbortController,setTimeout,clearTimeout});
const live=JSON.parse(script("public-round.json"));
const base={...live,graph:[{id:"Q1",name:"Otter",term:"Otter",date:"2025-03-05",edges:[["P279","Q2","Mammal"]]}]};
test("Generator continues from public facts alone and tolerates a public source outage",async()=>{
  const prior={...base,notes:["DO NOT COPY"],private:"DO NOT COPY"};
  const result=await advance(prior,async()=>{throw Error("offline")},89345);
  assert.equal(result.round,prior.round+1);assert.equal(result.discovered,0);
  assert.equal(result.graph[0].name,"Otter");assert.equal(result.passed,244);
  assert.ok(result.schedules>=12*result.operations.entries.length);
  assert.ok(!JSON.stringify(result).includes("DO NOT COPY"));
  assert.ok(previous(result).lab);
  assert.throws(()=>previous({...result,operations:{version:1,entries:[]}}));
});
function fixtures(read){
  const mem=new Map([["jarvis.genesis.v1.private","PERSONAL"]]);
  const store=()=>({getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v),removeItem:k=>mem.delete(k)});
  const study=makeStudyDevice({store,read,library:()=>[],allowed:()=>true,online:()=>true});
  const methods=makeMethodDevice({storage:store,random:()=>0});
  const start=()=>factory({read,store,enabled:()=>!study.status().paused,receive:(g,e)=>{study.usePublic(g);methods.usePublic(e);}});
  return {start,study,methods,mem};
}
test("Phone gets only a static file, validates operations, uses citations offline and supports pause and clear",async()=>{
  let calls=0;
  const {start,study,methods,mem}=fixtures(async(path,options)=>{
    assert.equal(path,"/background.json");assert.equal(options.method,"GET");
    assert.equal(options.body,undefined);assert.equal(options.credentials,"omit");
    calls++;return Response.json(base);
  });
  const a=start();
  assert.equal(await a.check(),true);assert.equal(await a.check(),false);
  assert.match(study.ask("Is an otter a kind of mammal?")?.answer||"",/Mammal/);
  const op=methods.operation("2/3");assert.ok(OperationLab.audit(op.code,op.table).ok);
  assert.equal(mem.has("auron.reasoning.v1.operations"),false);
  assert.equal(start().status().saved.round,base.round);
  study.pause(true);assert.equal(await a.check(true),false);assert.equal(calls,1);
  a.clear();assert.equal(start().status().saved,null);
  assert.equal(study.ask("Is an otter a kind of mammal?"),null);
  assert.equal(mem.get("jarvis.genesis.v1.private"),"PERSONAL");
});
test("Invalid and stale rounds and an interrupted request cannot replace a saved round",async()=>{
  let current=base;
  const {start}=fixtures(async()=>Response.json(current));
  const feed=start();assert.ok(await feed.check());
  for(const broken of [{...base,time:base.time-1},{...base,graph:[{id:"javascript:run()"}]},
    {...base,operations:{version:1,entries:[{code:"2/3",table:[[0,0]]}]}}]){
    current=broken;assert.equal(await feed.check(true),false);
    assert.equal(start().status().saved.time,base.time);
  }
  let finish;
  const c=fixtures(()=>new Promise(r=>finish=r)).start();
  const work=c.check();c.clear();finish(Response.json(base));assert.equal(await work,false);
  assert.equal(c.status().saved,null);
});
test("All code, voice packs, installers and model weights use the independent distribution",()=>{
  const page=script("dist/index.html"),app=require("./speech-fixture.cjs").app;
  assert.ok(app.includes(script("public-study.js")));
  assert.doesNotMatch(page+app+script("dist/sw.js"),/https?:\/\/[^\s"'<>]*(?:openai\.com|chatgpt\.(com|site))/i);
  assert.match(page,/name="auron-method-worker" content="\/core\//);
  for(const file of ["dist/voice","dist/butler"])assert.ok(fs.readdirSync(file).filter(x=>x.endsWith(".bin")).length>2);
});
