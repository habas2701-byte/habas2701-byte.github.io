const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const {app}=require(process.cwd()+"/speech-fixture.cjs");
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
let s=95862304;
const draw=n=>Math.floor(((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)*n);
const {d,engine}=setup(),baseline=setup().engine;
assert(d.advance(draw(10000000)));
const results={initialSeed:95862304,tasks:40,unpracticed:0,afterOneExperiment:0,withheldEach:3,additionalChecksPerTask:32};
for(let i=0;i<results.tasks;i++){
 const ix=[0,1,2,3],perm=Array.from({length:4},()=>ix.splice(draw(ix.length),1)[0]),w=Array.from({length:4},()=>1+draw(31));
 const fn=x=>{const [a,b,c,d]=perm.map(j=>x[j]);return w[0]*b*c+w[1]*a*c-w[2]*d+w[3]};
 const row=()=>Array.from({length:4},()=>1+draw(40));
 const text=["width,depth,weight,offset,score",...Array.from({length:12},()=>{const x=row();return [...x,fn(x)].join(",")})].join("\n");
 const table=I.parse(text),before=baseline.learn(table),after=engine.learn(table);
 const testRows=Array.from({length:32},row);
 const passes=m=>m.ok&&m.held===3&&testRows.every(x=>Number(m.predict(x.map(String)).value)===fn(x));
 if(passes(before))results.unpracticed++;if(passes(after))results.afterOneExperiment++;
}
console.log(JSON.stringify(results));
