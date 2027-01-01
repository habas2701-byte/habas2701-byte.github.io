const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const src=p=>fs.readFileSync(p,"utf8");
const ctx=vm.createContext({setTimeout,clearTimeout},{codeGeneration:{strings:false,wasm:false}});
const code=["operation-lab.js","method-lab.js","method-answers.js","method-device.js"].map(p=>{
  const data=src(p);assert.ok(app.includes(data));return data;
}).join("\n");
const {MethodLab:M,MethodAnswers:A,makeMethodDevice:device}=vm.runInContext(code+"\n({MethodLab,MethodAnswers,makeMethodDevice})",ctx);
const report=M.round(null,194),get=k=>report.results[k].program;
test("The program search learns six recurrence rules and builds a seventh by recombination",()=>{
  const stats=M.totals(report);
  assert.equal(stats.active,7);assert.equal(stats.total,244);assert.equal(stats.passed,244);
  assert.ok(stats.programs>1000);
  const samples=M.examples("loss",17,28);
  assert.equal(M.invent(samples).winner,null);
  const parents=M.kinds.slice(0,6).map(k=>[k,get(k)]);
  const combined=M.invent(samples,parents);
  assert.equal(combined.expanded,true);
  assert.ok(combined.winner);assert.equal(combined.lineage.length,2);
  assert.ok(M.check(combined.winner,M.examples("loss",990971,60,true)).passed===60);
});
test("No objective name needed. A new weighted transport task can be learned from totals alone",()=>{
  function exercise(i){
    const edges=[[0,2,7+i,8],[1,2,8,2+i%4],[0,1,6,3],[2,3,2,i+1],[0,3,4+i,12]];
    const paths=[[0,3],[2,1,3],[4]];
    const sums=paths.map(path=>path.reduce((n,j)=>n+edges[j][2]*edges[j][3],0));
    return {g:{n:4,edges},y:Math.min(...sums)};
  }
  const demonstrations=[[2,6],[9,4],[12,7]].map(([x,y])=>({g:{n:2,edges:[[0,1,x,y]]},y:x*y}));
  const winner=M.invent([...demonstrations,...Array.from({length:18},(_,i)=>exercise(i))]).winner;
  assert.ok(winner);
  const tests=[...Array.from({length:30},(_,i)=>exercise(i+20)),
    {g:{n:5,edges:[[3,4,12,2],[2,3,4,3],[1,2,5,4],[0,1,3,9],[0,4,200,1]]},y:83}];
  assert.equal(M.check(winner,tests).passed,tests.length);
});
test("A bad trial cannot replace a passing method and failed incumbents are discarded",()=>{
  const good=get("capacity"),bad={...good,start:100};
  assert.ok(M.exam("capacity",bad,982).passed<32);
  assert.equal(M.decide(good,bad,"capacity",982).program,good);
  assert.equal(M.decide(bad,bad,"capacity",982).program,null);
  const large={n:3,edges:[[1,2,600,0],[0,2,400,0],[0,1,500,0]]};
  assert.equal(M.execute(good,large).value,500);
});
test("The interpreter rejects invalid tokens, excessive tree depth, division by zero and large states",()=>{
  const g={n:2,edges:[[0,1,1,0]]};
  for(const expr of ["fetch","eval","constructor",["eval","fee","fee"],["/","1","fee"],Array(100).fill(null)]){
    assert.equal(M.execute({...get("cost"),expr},g),null);
  }
  let tree="value";
  for(let i=0;i<8;i++)tree=["+","fee",tree];
  assert.equal(M.valid({...get("cost"),expr:tree}),false);
  assert.equal(M.execute(get("cost"),{n:10001,edges:[]}),null);
});
test("New graph shapes and independent project choices match enumeration",()=>{
  for(const k of M.kinds){
    const fresh=M.examples(k,857217,70,true);
    assert.equal(M.check(get(k),fresh).passed,fresh.length,k);
  }
  const items=[{cost:100,value:145,fee:100},{cost:60,value:90,fee:60},{cost:40,value:75,fee:40}];
  assert.equal(M.allocate(get("net"),100,items).value,65);
  assert.equal(M.allocate(get("net"),500,Array.from({length:12},(_,i)=>({cost:1<<i,value:1000,fee:0}))).value,8000);
});
test("Typed planning, implications, ambiguous input and infeasible routes",()=>{
  const answers=A.names.map(q=>A.answer(q,get).answer);
  assert.match(answers[0],/A → B → C.*7/);
  assert.match(answers[1],/Ads and Photos.*65/);
  assert.match(answers[2],/^Yes/);
  assert.match(answers[3],/A → B → C.*6/);
  assert.match(A.answer("If A then B. Given B, does A follow?",get).answer,/doesn’t follow/);
  assert.match(A.answer("If A then B. If B then A. Given B, does C follow?",get).answer,/doesn’t follow/);
  assert.match(A.answer("Most reliable route from A to C. A to C 71%, B to C 80%, A to B 90%",get).answer,/72%/);
  assert.match(A.answer("Cheapest route from A to C. A to B 3, C to B 4",get).answer,/No directed/);
  assert.match(A.answer("Best projects with a budget of 99. A costs 100 returns 900",get).answer,/unspent/);
  assert.equal(A.answer("Send a payment for 300",get),null);
  assert.equal(A.answer("What is photosynthesis?",get),null);
});
test("The packaged offline worker trains without networking. A local restart verifies its saved program",async()=>{
  const path=src("dist/index.html").match(/name="auron-method-worker" content="([^"]+)"/)[1];
  assert.ok(app.includes('meta[name="auron-method-worker"]'));
  assert.match(path,/^\/core\/methods-[a-f0-9]{20}\.js$/);
  let saved=null,calls=0,clock=1000;
  const make=()=>device({now:()=>clock,random:()=>124,storage:()=>({getItem:()=>saved,setItem:(k,v)=>saved=v,removeItem:()=>saved=null}),
    worker:()=>{
      calls++;
      const worker={terminate(){}},self={postMessage:data=>worker.onmessage({data})};
      vm.runInNewContext(src("dist"+path),{self},{codeGeneration:{strings:false,wasm:false}});
      worker.postMessage=data=>self.onmessage({data});return worker;
    }});
  const first=make(),a=await first.run();
  assert.equal(M.totals(a).passed,244);
  const next=make();await next.run();
  assert.equal(calls,1);assert.ok(next.get("net"));
  clock+=21600001;
  const b=await next.run();assert.equal(b.rounds,2);assert.equal(calls,2);
  assert.equal(b.results.cost.change,"retained");
  next.clear();assert.equal(saved,null);
});
test("A cancelled worker cannot commit a late result",async()=>{
  let w;
  const d=device({now:()=>10,random:()=>0,storage:()=>({getItem:()=>null,setItem:()=>assert.fail()}),
    worker:()=>w={terminate(){},postMessage(){}}});
  const pending=d.run();d.cancel();w.onmessage({data:report});
  assert.equal(await pending,null);assert.equal(d.status().report,null);
});
