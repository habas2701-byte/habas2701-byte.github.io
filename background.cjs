// Scheduled public learning only. No path to any private runner, browser or export.
"use strict";
const fs=require("node:fs"),crypto=require("node:crypto");
const {modules,fetchJSON}=require("./study-lab.cjs");
const {StudyGraph,StudyCycle,OperationLab,MethodLab}=modules();
const format="auron-exercises-1";
function previous(data){
  if(!data)return {cycle:StudyCycle.empty(),lab:null};
  if(data.format!==format||!Number.isSafeInteger(data.round)||data.round<1||
      !Number.isSafeInteger(data.time)||data.time>Date.now()+300000)throw Error("Invalid checkpoint");
  const cycle=StudyCycle.parse({...StudyCycle.empty(),step:data.round,graph:data.graph,recent:data.recent});
  const entries=OperationLab.restored(data.operations);
  if(!entries.length||entries.length!==data.operations.entries.length)throw Error("Rejected checkpoint");
  const results={};
  for(const kind of MethodLab.kinds){
    const p=data.results[kind];
    if(!MethodLab.valid(p.program))throw Error("Invalid method");
    results[kind]={program:p.program,replay:p.replay,failure:p.failure,lineage:p.lineage};
  }
  return {cycle,lab:{results,rounds:data.round,expansion:{version:1,entries}}};
}
async function advance(data,read=fetchJSON,seed=crypto.randomBytes(4).readUInt32LE()){
  let {cycle,lab}=previous(data);
  const next=MethodLab.round(lab,seed),stats=MethodLab.totals(next);
  const x=next.expansion;
  if(stats.active!==7||stats.passed!==stats.total||!x.entries.length||
     x.passed<12*x.entries.length||OperationLab.restored(x).length!==x.entries.length)
    throw Error("Learning tests failed. Keep the last working release.");
  // Only public, structured Wikidata facts can leave this job. No excerpts,
  // user interests, arbitrary URLs or raw responses are ever published.
  let discovered=0;
  try{
    const signal=AbortSignal.timeout(45000);
    const found=await StudyGraph.discover(cycle,signal,read,"");
    const date=new Date().toISOString().slice(0,10);
    const nodes=StudyGraph.clean(found.nodes.map(n=>({...n,date})));
    cycle=StudyCycle.attach({...cycle,recent:found.recent},nodes);
    discovered=nodes.length;
  }catch{
    const id=StudyGraph.plan(cycle).id;
    if(id)cycle.recent=[id,...cycle.recent].slice(0,18);
    console.warn("Public knowledge source unavailable. Previous facts retained.");
  }
  // A separate public exploration pass keeps a dead end or a narrow field
  // from monopolising the next round. No search terms or excerpts published.
  try{
    const scout=await StudyGraph.discover(cycle,AbortSignal.timeout(30000),read,"",true);
    const date=new Date().toISOString().slice(0,10);
    const nodes=StudyGraph.clean(scout.nodes.map(n=>({...n,date})));
    const known=new Set(cycle.graph.map(n=>n.id));
    cycle=StudyCycle.attach({...cycle,recent:scout.recent},nodes);
    discovered+=nodes.filter(n=>!known.has(n.id)).length;
  }catch{console.warn("Extra exploration unavailable. Retained existing knowledge.");}
  const results={};
  for(const kind of MethodLab.kinds){
    const {program,failure,lineage,replay}=next.results[kind];
    results[kind]={program,failure,lineage,replay};
  }
  const out={format,time:Date.now(),round:next.rounds,graph:cycle.graph,recent:cycle.recent,
    discovered,results,operations:{version:1,entries:x.entries},passed:stats.passed,schedules:x.passed};
  previous(out);
  return out;
}
async function run(){
  const file="public-round.json";
  const old=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,"utf8")):null;
  const next=await advance(old);
  const bytes=JSON.stringify(next,null,1)+"\n";
  if(Buffer.byteLength(bytes)>450000)throw Error("Checkpoint budget exceeded");
  fs.writeFileSync(file+".tmp",bytes);
  fs.renameSync(file+".tmp",file);
  console.log({round:next.round,concepts:next.graph.length,added:next.discovered,
    methods:next.passed,schedules:next.schedules,rules:next.operations.entries.length});
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={advance,previous};
