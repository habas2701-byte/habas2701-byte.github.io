// Separate diagnostic only. This never writes to the original benchmark.
// Run node audit327.cjs [seed]. Measure the same release cold and warmed,
// without any user corrections. Only the local simulations teach the library.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const {app}=require("./speech-fixture.cjs");
const parts=["Cognition327","Cognition317","Transfer322","Strategy325"].map(n=>{
 const start=app.indexOf("const "+n+"=(()=>{"),end=app.indexOf("\n})();",start);
 assert(start>=0&&end>start,n);return app.slice(start,end+6);
});
const {C,T,base}=vm.runInNewContext([...parts,
  "({C:Cognition327,T:Transfer322,base:Strategy325.extend(Cognition317.symbolic,Strategy325.device(()=>null))})"].join("\n"),{},{codeGeneration:{strings:false,wasm:false}});
const seed=Number(process.argv[2]??require("crypto").randomInt(1,4294967295));
let state=seed;
const draw=max=>1+Math.floor(max*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296));
const map=new Map(),storage=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v)});
const warm=C.device(storage),cold=C.device(()=>null);
let generated=0,masked=0,probes=0;
for(let i=0;i<18;i++){
 warm.advance(draw(2147483647),true);
 const {last}=warm.open().d;
 generated+=Number(last.workshop.ok);masked+=Number(last.trial.correct===32);probes+=last.log.length;
}
const summary={seed,rounds:18,generated,masked,probes,verified:warm.open().programs.length};
const families=[
 ["tiered rates",(a,b,k,r,s)=>s+r*(a+b)+3*Math.max(0,a+b-k)],
 ["capacity blocks",(a,b,k,r,s)=>s+r*Math.ceil((a+b)/k)],
 ["imbalance fee",(a,b,k,r,s)=>s+r*Math.max(0,Math.abs(a-b)-k)],
 ["cycles",(a,b,k,r,s)=>s+r*((a+b)%k)],
 ["peak discount",(a,b,k,r,s)=>s+(r+3)*Math.max(a,b)-2*Math.max(0,Math.max(a,b)-k)],
 ["different structure",(a,b,k,r,s)=>s+r*Math.ceil(a/k)+Math.ceil(b/9)*3]
];
const methods=[C.transfer(base,cold),C.transfer(base,C.device(storage))];
const results=[];
for(const [name,fn] of families){
 const row={name},stats=methods.map(()=>({perfect:0,correct:0,unknown:0,wrong:0}));
 for(let i=0;i<12;i++){
   const k=11+draw(59),r=draw(9),s=draw(25),seen=new Set();
   const cases=Array.from({length:64},()=>{
     let a,b;
     do{a=draw(128);b=draw(128);}while(seen.has(a+","+b));seen.add(a+","+b);
     return [a,b,fn(a,b,k,r,s)];
   });
   methods.forEach((solver,j)=>{
     const m=T.study(cases.slice(0,32),2,[],8,solver);
     let n=0;
     for(const [x,y,z] of cases.slice(32)){
       const guess=m.ok?m.predict([x,y]):null;
       if(guess===null)stats[j].unknown++;
       else if(Math.abs(guess-z)<1e-7)n++;else stats[j].wrong++;
     }
     stats[j].perfect+=Number(n===32);stats[j].correct+=n;
   });
 }
 results.push({...row,cold:stats[0],practiced:stats[1]});
}
const total=k=>Object.fromEntries(["perfect","correct","unknown","wrong"].map(m=>[m,results.reduce((a,r)=>a+r[k][m],0)]));
console.log(JSON.stringify({summary,tasks:72,queries:2304,results,cold:total("cold"),practiced:total("practiced")},null,2));
