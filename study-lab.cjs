// Private workstation runner. Only fixed public search endpoints receive requests.
// No HTTP listener, assistant account, API keys, access to the phone or user files.
"use strict";
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const execFile=require("node:util").promisify(require("node:child_process").execFile);
const dir=path.resolve(__dirname,"private-study");
const file=path.join(dir,"lessons.json"),lock=path.join(dir,"run.pid");
const read=name=>fs.readFileSync(path.join(__dirname,name),"utf8");
function modules(){
  const app=read("dist/core/"+fs.readdirSync(path.join(__dirname,"dist/core")).find(f=>/^auron-.*\.js$/.test(f)));
  const code=["Lab","Core","Mind","Research","SpokenRequest"].map(name=>{
    const a=app.indexOf("const "+name+"=(()=>{"),b=app.indexOf("\n})();",a);
    if(a<0||b<a)throw Error("Missing "+name);
    return app.slice(a,b+6);
  });
  return vm.runInNewContext([...code,read("orb-sources.js"),read("orb-web.js"),read("orb-study.js"),read("research320.js"),read("study-graph.js"),read("study-cycle.js"),read("operation-lab.js"),read("method-lab.js"),
    "({OrbWeb,AuronStudy,Research320,StudyGraph,StudyCycle,OperationLab,MethodLab})"].join("\n"),{URL,setTimeout,clearTimeout,AbortController,DOMException},
    {codeGeneration:{strings:false,wasm:false}});
}
const allowed=new Set(["www.wikidata.org/w/api.php","en.wikipedia.org/w/api.php","api.mwmbl.org/search/","api.crossref.org/works",
  "nl.wikipedia.org/w/api.php","openlibrary.org/search.json","api.stackexchange.com/2.3/search/advanced",
  "hn.algolia.com/api/v1/search","archive.org/advancedsearch.php","www.ebi.ac.uk/europepmc/webservices/rest/search"]);
async function fetchJSON(raw,opts){
  const u=new URL(raw);
  const cited=u.host==="api.crossref.org"&&/^\/works\/10\.\d{4,9}%2F[A-Za-z0-9._();-]{1,125}$/.test(u.pathname)&&!u.search;
  if(u.protocol!=="https:"||(!allowed.has(u.host+u.pathname)&&!cited)||u.username||u.password)throw Error("Not a research endpoint");
  const {stdout}=await execFile("curl",["-q","--fail","--silent","--max-time","8","--max-filesize","1500000",
    "--proto","=https","--user-agent","AuronStudy/1.0 (personal research; low frequency)",u.href],
    {signal:opts.signal,maxBuffer:1600000});
  return new Response(stdout);
}
function stored(){
  if(!fs.existsSync(file))return null;
  return JSON.parse(fs.readFileSync(file,"utf8"));
}
function acquire(){
  fs.mkdirSync(dir,{recursive:true,mode:0o700});
  if(fs.existsSync(lock)){
    const pid=Number(fs.readFileSync(lock,"utf8"));
    if(!Number.isInteger(pid)||pid<=1)throw Error("Check runner lock");
    try{
      process.kill(pid,0);
      if(process.platform!=="linux"||!/^State:\s+Z/m.test(fs.readFileSync("/proc/"+pid+"/status","utf8")))
        throw Error("Auron study is already running");
    }catch(e){if(!["ESRCH","ENOENT"].includes(e.code))throw e;}
    fs.unlinkSync(lock);
  }
  fs.writeFileSync(lock,String(process.pid),{flag:"wx",mode:0o600});
  process.on("exit",()=>{if(fs.readFileSync(lock,"utf8")===String(process.pid))fs.unlinkSync(lock);});
}
function experiment(lab){
  const saved=path.join(dir,"methods.json");
  let prior=null;
  try{
    if(fs.statSync(saved).size<128000)prior=JSON.parse(fs.readFileSync(saved,"utf8"));
  }catch{/* Cold start or interrupted local report. */}
  const now=Date.now();
  if(prior?.version===1&&prior.expansion?.version===1&&Number.isFinite(prior.time)&&prior.time<=now&&now-prior.time<21600000)return;
  const seed=require("node:crypto").randomBytes(4).readUInt32LE();
  const report={...lab.round(prior,seed),time:now};
  fs.writeFileSync(saved+".tmp",JSON.stringify(report,null,2),{mode:0o600});
  fs.renameSync(saved+".tmp",saved);
  console.log(JSON.stringify({utc:new Date().toISOString(),experiment:report.rounds,...lab.totals(report),operations:report.expansion.entries.length,schedules:report.expansion.passed}));
}
async function run(){
  process.umask(0o077);
  acquire();
  process.once("SIGTERM",()=>process.exit(0));
  process.once("SIGINT",()=>process.exit(0));
  const loop=process.argv.includes("--loop");
  const {StudyCycle,AuronStudy,StudyGraph,MethodLab}=modules();
  let recheck=process.argv.includes("--recheck");
  const delay=ms=>new Promise(r=>setTimeout(r,ms));
  for(;;){
    try{
      if(!fs.existsSync(path.join(dir,"paused"))){
        // The offline experiment has its own clock. Upstream outages cannot
        // prevent local learning and failed trials never stop research.
        try{experiment(MethodLab);}catch{console.error("Local reasoning trial interrupted. Keeping the last saved report.");}
        let data=StudyCycle.parse(stored());
        // A cold start samples several distinct subjects. Later rounds bound
        // missed work to a single batch even after a long suspension.
        const count=recheck||!data.step?4:1;
        if(recheck){data={...data,next:0};recheck=false;}
        for(let i=0;i<count;i++){
          if(!StudyCycle.due(data,Date.now())&&i===0)break;
          if(i)await delay(1600);
          const next=await StudyCycle.advance(data,Date.now(),new AbortController().signal,fetchJSON);
          const model=AuronStudy.train(next.lessons),reason=StudyGraph.compile(next.graph);
          const weights=model.items.filter(i=>model.accepted.has(i.term)).map(i=>({
            term:i.term,weights:[...i.weights],source:i.rows[0].row.url,check:i.hold.row.url
          }));
          fs.writeFileSync(path.join(dir,"model.tmp"),JSON.stringify({trained:new Date(),weights,rules:reason.rules,multi:reason.multi}),{mode:0o600});
          fs.writeFileSync(file+".tmp",JSON.stringify(next),{mode:0o600});
          fs.renameSync(file+".tmp",file);
          fs.renameSync(path.join(dir,"model.tmp"),path.join(dir,"model.json"));
          console.log(JSON.stringify({utc:new Date().toISOString(),step:next.step,subject:next.step===data.step?null:next.graph[0]?.term,paths:reason.multi,topics:next.lessons.length,
            accepted:[...model.accepted],nextCheck:new Date(next.next).toISOString()}));
          data=next;
          if(next.next-Date.now()<2000000)break;
        }
      }
    }catch(e){console.error(new Date().toISOString(),e.name,"Study unavailable. Retrying in ten minutes.");if(!loop)throw e;await delay(540000);}
    if(!loop)break;
    await delay(60000);
  }
}
if(require.main===module)run().catch(e=>{console.error(e.message);process.exitCode=1;});
module.exports={modules,fetchJSON};
