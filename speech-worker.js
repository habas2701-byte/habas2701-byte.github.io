/* Dedicated, offline-only speech process. The host supplies verified files.
   It has no network loader, task access, persistent storage or action dispatch. */
(()=>{
  let engine,model,recognizer,pointer,turn,words=[],samples=0,previous="";
  const mounted=[];
  const maxFrames=8192;
  // Auron is outside this English dictionary. Use the closest pronunciations
  // with distractors and the unknown-word token to reject ordinary speech.
  const wakeGrammar=JSON.stringify(["hey aaron","hey or on","hey our own","hey erin",
    "hey ron","hey are on","hey there","hey all","hey siri","hey jarvis","hello","[unk]"]);
  const post=message=>self.postMessage(message);
  function closeTurn(){
    recognizer?.delete();recognizer=null;words=[];previous="";samples=0;
  }
  function commit(packet){
    // Vosk can emit several final segments inside a single utterance.
    const decoded=JSON.parse(packet);
    for(const entry of decoded.result||[]){
      if(entry.word&&Number.isFinite(entry.conf))words.push({word:entry.word,conf:entry.conf});
    }
  }
  async function mount({name,size,data}){
    if(name==="decoder.wasm"){
      engine=await LoadVosk({wasmBinary:new Uint8Array(data[0]),print:()=>{},printErr:()=>{}});
      engine.SetLogLevel(-1);
      return;
    }
    const path="/english/"+name;
    const stream=new Blob(data).stream().pipeThrough(new DecompressionStream("gzip"));
    const bytes=new Uint8Array(await new Response(stream).arrayBuffer());
    if(bytes.length!==size)throw Error("Wrong length");
    engine.FS.mkdirTree(path.slice(0,path.lastIndexOf("/")));
    engine.FS.writeFile(path,bytes,{canOwn:true});
    mounted.push(path);
  }
  self.onmessage=async({data:msg})=>{
    try{
      if(msg.type==="mount"){await mount(msg);post({type:"mounted"});return;}
      if(msg.type==="build"){
        model=new engine.Model("/english");
        for(const path of mounted)engine.FS.unlink(path);
        pointer=engine._malloc(maxFrames*4);
        if(!pointer)throw Error("Low memory");
        post({type:"ready"});return;
      }
      if(msg.type==="begin"){
        closeTurn();
        turn=msg.id;
        // The native speech front end handles the current hardware rate,
        // including changes after Bluetooth input has been selected.
        recognizer=msg.wakeOnly?new engine.Recognizer(model,msg.rate,wakeGrammar):new engine.Recognizer(model,msg.rate);
        recognizer.SetWords(true);
        return;
      }
      if(!recognizer||msg.id!==turn)return;
      if(msg.type==="cancel"){closeTurn();return;}
      if(msg.type==="end"){
        commit(recognizer.FinalResult());
        post({type:"final",id:turn,words});
        closeTurn();return;
      }
      if(msg.type!=="pcm")return;
      const frame=msg.frame;
      if(!(frame instanceof Float32Array)||frame.length>maxFrames)throw Error("Invalid input");
      const offset=pointer/4;
      for(let i=0;i<frame.length;i++)engine.HEAPF32[offset+i]=frame[i]*32768;
      const boundary=recognizer.AcceptWaveform(pointer,frame.length);
      samples+=frame.length;
      if(!boundary&&samples<8192)return;
      samples=0;
      if(boundary)commit(recognizer.Result());
      const partial=boundary?"":JSON.parse(recognizer.PartialResult()).partial;
      const text=[...words.map(w=>w.word),partial].filter(Boolean).join(" ");
      if(previous!==text){previous=text;post({type:"partial",id:turn,text});}
    }catch{post({type:"fault",id:msg.id});}
  };
})();
