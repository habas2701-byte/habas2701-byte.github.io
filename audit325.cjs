// Separate from the release. All data are synthetic. Supplying a numeric seed
// repeats a challenge. The old and new methods see the same training examples.
const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const seed=process.argv[2]===undefined?crypto.randomBytes(4).readUInt32LE():Number(process.argv[2]);
if(!Number.isInteger(seed)||seed<0||seed>4294967295)throw Error("Supply an unsigned 32-bit seed.");
const src=["transfer322.js","strategy325.js","cognition317.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n");
const {S,C,T}=vm.runInThisContext("(()=>{"+src+"\nreturn {S:Strategy325,C:Cognition317,T:Transfer322}})()");
const lab=S.device(()=>null);lab.advance(seed);
const names=["prior","composed","practiced"];
const variants=[C.symbolic,S.extend(C.symbolic,S.device(()=>null)),S.extend(C.symbolic,lab)];
let state=seed;
const draw=max=>1+Math.floor(max*((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296));
const cases=[
  (x,y,z)=>x*y+z,(x,y,z)=>(x+y)*z,(x,y,z)=>x*y/z,(x,y,z)=>Math.max(x,y)+z,
  (x,y,z)=>Math.ceil(x/y)*z,(x,y,z)=>Math.floor(x/y)+z,
  (x,y,z)=>(x%y)*z,(x,y,z)=>Math.round(x/y)*z,
  (x,y,z)=>Math.sqrt(x*y)/z,(x,y,z)=>Math.log1p(x+y)*z,
  (x,y,z)=>Math.ceil(x/y)*z+y,(x,y,z)=>Math.max(x-y,0)*z+1,
  (x,y,z)=>Math.exp(-x/y)*z,(x,y,z)=>x**2+y**2+z**2,
  (x,y,z)=>Math.min(Math.ceil(x/y),z),(x,y,z)=>Math.floor((x+y)/z)
];
const totals=names.map(()=>({solved:0,wrong:0,abstained:0}));
console.log(JSON.stringify({seed,names,tasks:cases.length*3,fit:18,held:6,fresh:32}));
for(let i=0;i<cases.length;i++)for(let j=0;j<3;j++){
  const order=[[0,1,2],[2,0,1],[1,0,2]][j],data=[],seen=new Set();
  while(data.length<56){
    const x=[draw(400),draw(32),draw(71)];
    if(seen.has(x.join()))continue;
    seen.add(x.join());data.push([...order.map(k=>x[k]),cases[i](...x)]);
  }
  const scores=variants.map((fn,k)=>{
    const m=T.study(data.slice(0,24),3,[],6,fn);
    const trials=data.slice(24).map(([a,b,c,y])=>{
      const v=m.ok?m.predict([a,b,c]):null;
      return v===null?0:Math.abs(v-y)<=1e-6*Math.max(1,Math.abs(y))?1:-1;
    });
    const kind=trials.includes(-1)?"wrong":trials.includes(0)?"abstained":"solved";
    totals[k][kind]++;return kind;
  });
  console.log(JSON.stringify({family:i,order,scores}));
}
console.log(JSON.stringify({seed,names,totals}));
