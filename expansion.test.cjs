const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const code=["operation-lab.js","method-lab.js","method-device.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n");
const {OperationLab:L,MethodLab:M,makeMethodDevice:device}=vm.runInNewContext(
  code+"\n({OperationLab,MethodLab,makeMethodDevice})",{}, {contextCodeGeneration:{strings:false,wasm:false}});
const net=M.learn("net",null,194).program;
const words=n=>Array.from({length:2**n},(_,i)=>i.toString(2).padStart(n,"0"));
test("Equal totals can require different next actions. A shortest counterexample distinguishes them",()=>{
  assert.equal(L.audit("2/3",[[0,0]]).word,"111");
  const op=L.learn("2/3");
  assert.equal(op.table.length,3);
  assert.ok(op.repairs>0);
  assert.equal(L.apply(op.table,"1011"),true);
  assert.equal(L.apply(op.table,"0111"),false);
  assert.equal(L.audit(op.code,op.table).ok,true);
});
test("A black-box inventory experiment learns an unfamiliar, history-dependent operation without a schedule specification",()=>{
  // Start with two units. 1 replenishes, 0 sells. Reject overflow or underflow.
  function valid(word){
    let stock=2;
    for(const c of word){
      stock+=c==="1"?1:-1;
      if(stock<0||stock>5)return false;
    }
    return true;
  }
  const short=Array.from({length:8},(_,i)=>words(i+1)).flat();
  const op=L.induce(valid,table=>{
    const word=short.find(x=>valid(x)!==L.apply(table,x));
    return {ok:word===undefined,word,checked:short.length};
  });
  assert.equal(op.table.length,6);
  for(const word of words(14))assert.equal(L.apply(op.table,word),valid(word));
  assert.equal(L.apply(op.table,"01".repeat(80)+"111"),true);
  assert.equal(L.apply(op.table,"01".repeat(80)+"1111"),false);
});
test("Two verified operations teach a smaller combined one and recover the same decisions on long traces",()=>{
  const a=L.learn("2/3"),b=L.learn("3/5"),c=L.learn("2/3&3/5",[a,b]);
  assert.equal(c.uses.join("&"),c.code);
  assert.equal(c.table.length,5);
  assert.ok(c.table.length<a.table.length*b.table.length);
  for(const seq of words(11)){
    const word="100010".repeat(7)+seq;
    assert.equal(L.apply(c.table,word),L.apply(a.table,word)&&L.apply(b.table,word));
  }
  c.table[0][1]=-1;
  assert.equal(L.audit(c.code,c.table).ok,false);
  assert.equal(L.solve(c,[5,6],net,M.execute),null);
});
test("Plan values match brute force, including losses, negative choices, patterns and overlapping limits",()=>{
  const values=[80,90,100,40,50,80,90];
  const example=L.solve(L.learn("2/3"),values,net,M.execute);
  assert.equal(example.value,390);assert.equal(example.days.join(),"1,3,4,6,7");
  for(const rule of ["1/4","2/3&3/5","!011&!0010","!000","3/6&!101"]){
    const op=L.learn(rule);
    for(const series of [values,[-5,-2,-7,-9],[-1,27,84,-10,5,0,9,83]]){
      const optimum=Math.max(...words(series.length).filter(w=>L.accepts(L.spec(rule),w))
        .map(w=>series.reduce((s,v,i)=>s+w[i]*v,0)));
      assert.equal(L.solve(op,series,net,M.execute).value,optimum);
    }
  }
  assert.equal(L.solve(L.learn("1/3"),values,net,()=>null),null);
});
test("Automatic rounds grow the library, recheck old entries, and preserve audited rules if the scorer is missing",()=>{
  const a=L.round(null,6,net,M.execute),b=L.round(a,65,net,M.execute);
  assert.ok(a.repairs>0&&a.entries.length>=5&&b.entries.length>a.entries.length);
  assert.equal(b.passed,12*b.entries.length);
  assert.equal(b.entries.every(e=>L.audit(e.code,e.table).ok),true);
  assert.equal(L.round(b,8,null,M.execute).entries.length,b.entries.length);
  b.entries[0].table=[[0,0]];
  assert.equal(L.restored(b).length,b.entries.length-1);
  assert.equal(L.restored({version:1,entries:[null,{code:"2/3",table:[[0,100]]}]}).length,0);
});
test("Local custom operations survive restart. Corrupt copies are rebuilt, and cleared rules stay cleared",()=>{
  const map=new Map(),storage=()=>({getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)});
  const start=()=>device({storage,random:()=>0});
  let d=start();assert.equal(d.operation("run()"),null);
  const a=d.operation("!011&1/4");
  assert.ok(a);assert.equal(map.size,1);
  assert.equal(JSON.stringify(start().operation(a.code).table),JSON.stringify(a.table));
  const [key]=map.keys(),data=JSON.parse(map.get(key));
  data.entries[0].table=[[0,0]];map.set(key,JSON.stringify(data));
  d=start();assert.ok(L.audit(a.code,d.operation(a.code).table).ok);
  d.clear();assert.equal(map.size,0);
});
