// Separate transfer experiment. No benchmark tasks or answers are imported by Auron.
const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const {app}=require("./speech-fixture.cjs"),assert=require("node:assert/strict");
const code=fs.readFileSync("transfer322.js","utf8");
assert(app.includes(code));
const T=vm.runInThisContext(code+"\nTransfer322");
const seed=Number(process.argv[2]??crypto.randomBytes(4).readUInt32LE());
let state=seed>>>0;
const rand=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
const draw=n=>Math.floor(rand()*n);
const forms=[
  (x,y)=>x*y+Math.max(x,y),
  (x,y)=>(x+y)*Math.min(x,y),
  (x,y)=>x+Math.sqrt(x*x+y*y),
  (x,y)=>Math.max(x,y)+x/y,
  (x,y)=>Math.abs(x-y)/(x+y),
  (x,y)=>x*y-Math.abs(x-y),
  (x,y)=>x+y,
  (x,y)=>Math.min(x,y)
];
const tally=()=>({tasks:0,perfect:0,correct:0,wrong:0,unknown:0});
const results={compound:{cold:tally(),transfer:tally()},simple:{cold:tally(),transfer:tally()}};
let acquired=0;
for(let i=0;i<64;i++){
  const group=i%8<6?results.compound:results.simple;
  const gain=group===results.simple?1:2+draw(5),offset=group===results.simple?0:1+draw(12);
  const fn=(x,y)=>gain*forms[i%8](x,y)+offset;
  let closed=false;
  const learned=T.acquire((x,y)=>{assert(!closed);return fn(x,y)},draw(2**32));
  closed=true;
  if(learned.ok)acquired++;
  const order=[0,1,2,3],fee=draw(10)+1,divide=!!draw(2);
  for(let j=3;j>0;j--){const k=draw(j+1);[order[j],order[k]]=[order[k],order[j]];}
  function sample(test){
    const value=()=>test?121+rand()*200:1+draw(110);
    const x=value(),y=value(),rate=1+rand()*10,unused=value();
    const out=fn(x,y)*(divide?1/rate:rate)+fee;
    return [...order.map(j=>[x,y,rate,unused][j]),out];
  }
  const demos=Array.from({length:6},()=>sample(false));
  const memory=learned.ok?[{...learned.model,fields:["a","b"],name:"prior"}]:[];
  const proposals={cold:T.study(demos,4),transfer:T.study(demos,4,memory)};
  const future=Array.from({length:32},()=>sample(true));
  for(const [condition,m] of Object.entries(proposals)){
    const r=group[condition];r.tasks++;
    let correct=0;
    for(const row of future){
      const y=row[4],v=m.ok?m.predict(row.slice(0,4)):null;
      if(v===null)r.unknown++;
      else if(Math.abs(y-v)<=1e-6*Math.max(1,Math.abs(y)))correct++;
      else r.wrong++;
    }
    r.correct+=correct;if(correct===32)r.perfect++;
  }
}
console.log(JSON.stringify({seed,solver:crypto.createHash("sha256").update(code).digest("hex"),acquired,results},null,2));
