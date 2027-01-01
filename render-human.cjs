// From a freshly built dist, render just the fixed public replies with the
// shipping worker. Rebuild afterwards to add the sample bank to the shell.
const fs=require("node:fs"),vm=require("node:vm"),crypto=require("node:crypto");
const {butler,hostFixture}=require("./speech-fixture.cjs");
const source=["speech-output.js","speech-engine.js"].map(p=>fs.readFileSync(p,"utf8")).join("\n");
const {makeSpeechEngine,humanLines,humanThoughts}=vm.runInNewContext(
  source+"\n({makeSpeechEngine,humanLines,humanThoughts})",
  {setTimeout,clearTimeout,AbortController,DOMException,Blob,Response});
async function render(){
  const {host}=hostFixture(true),engine=makeSpeechEngine(butler.human,host,true);
  const index={},pcm=[];
  let offset=0;
  try{
    await engine.prepare(new AbortController().signal);
    host.navigator.onLine=false;
    for(const [name,text] of Object.entries(humanLines)){
      const mode=["gentle","proud","firm","dry","neutral"].includes(name)?name:"auto";
      const turns=humanThoughts(text,mode);
      if(turns.length!==1||turns[0].text!==text)throw Error("Check preview length or spelling");
      const delivery=turns[0].parts;
      const audio=await new Promise((done,fail)=>engine.render(text,{delivery,done,fail}));
      const bytes=Buffer.alloc(audio.length*2);
      for(let i=0;i<audio.length;i++)bytes.writeInt16LE(Math.round(32767*audio[i]),i*2);
      const key=JSON.stringify([text,delivery.map(p=>p.mood)]);
      index[key]=[offset,bytes.length];offset+=bytes.length;pcm.push(bytes);
      console.log(name,delivery.map(p=>p.mood).join(", "),Math.round(audio.length/24),"ms");
    }
  }finally{engine.dispose();}
  const bank=Buffer.concat(pcm);
  const sha=crypto.createHash("sha256").update(bank).digest("hex");
  fs.writeFileSync("human-lines.bin",bank);
  fs.writeFileSync("human-lines.json",JSON.stringify({sha,index},null,2)+"\n");
}
render().catch(e=>{console.error(e.message);process.exitCode=1;});
