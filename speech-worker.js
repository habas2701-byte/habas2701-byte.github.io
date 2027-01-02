/* Dedicated, offline-only speech process. The host supplies verified files.
   It has no network loader, task access, persistent storage or action dispatch. */
(()=>{
  let engine,model,recognizer,pointer,turn,words=[],samples=0,previous="";
  let rate,clip,count,first,last;
  const mounted=[];
  const maxFrames=8192;
  // Auron is outside this English dictionary. Use the closest pronunciations
  // with distractors and the unknown-word token to reject ordinary speech.
  const wakeGrammar=JSON.stringify(["hey aaron","hey or on","hey our own","hey erin",
    "hey ron","hey are on","hey there","hey all","hey siri","hey jarvis","hello","[unk]"]);
  const post=message=>self.postMessage(message);
  function closeTurn(){
    recognizer?.delete();recognizer=null;words=[];previous="";samples=0;
    clip=null;count=0;first=Infinity;last=0;
  }
  function commit(packet){
    // Vosk can emit several final segments inside a single utterance.
    const decoded=JSON.parse(packet);
    for(const entry of decoded.result||[]){
      if(entry.word&&Number.isFinite(entry.conf)){
        words.push({word:entry.word,conf:entry.conf});
        first=Math.min(first,entry.start);last=Math.max(last,entry.end);
      }
    }
  }
  // Waveform similarity overlap-add. Stretch timing without lowering pitch.
  // The short search aligns neighbouring periods before crossfading them.
  function slower(input,rate){
    const hop=Math.round(rate*.020),radius=Math.round(rate*.007),step=Math.max(1,Math.floor(rate/8000));
    const out=new Float32Array(Math.floor(input.length*1.28));
    out.set(input.subarray(0,2*hop));
    for(let i=hop;i+2*hop<=out.length;i+=hop){
      // The final overlap still needs a full two hops of readable input.
      const target=Math.min(input.length-2*hop,Math.round(i/1.28));
      let best=target,score=-Infinity;
      const limit=Math.min(input.length-2*hop,target+radius);
      for(let j=target-radius;j<=limit;j+=step){
        let dot=0,power=1e-8;
        for(let k=0;k<hop;k+=step){
          const x=input[j+k];dot+=x*out[i+k];power+=x*x;
        }
        const quality=dot/Math.sqrt(power);
        if(quality>score){best=j;score=quality;}
      }
      for(let k=0;k<hop;k++){
        out[i+k]+=(input[best+k]-out[i+k])*(k/hop);
        out[i+hop+k]=input[best+hop+k];
      }
    }
    return out;
  }
  function accept(frame){
    const offset=pointer/4;
    for(let i=0;i<frame.length;i++)engine.HEAPF32[offset+i]=Number.isFinite(frame[i])?frame[i]*32768:0;
    return recognizer.AcceptWaveform(pointer,frame.length);
  }
  // A second acoustic pass has a very small vocabulary. It may supply
  // evidence to the local arithmetic/clock readers only. Never replace
  // the open dictation result, an action, or a search with this guess.
  const numbers="zero oh one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand point";
  const digits=new Set(numbers.split(" "));
  const basics=["[unk]","don't","do not","not","no","cancel","stop listening","send","call","pay","buy",
    "never","please","what is","what's","how much is","is","could you tell me","tell me","convert","i meant",
    "from","to","in","and","of","by","are in","how many","there","it","now","the","for","this","that",...digits];
  const clockGrammar=JSON.stringify([...basics,"am or pm","a m or p m","is it","in the morning","at night","noon",
    "midnight","in twelve hour time","twenty four hour time","in military time","what time is it","hours","minutes"]);
  const mathsGrammar=JSON.stringify([...basics,"plus","times","minus","divided by","multiplied by","calculate",
    "percent of","percent","off","seconds","minutes","hours","days","weeks","months","years","are there in"]);
  function secondPass(text){
    if(count>rate*7||/\b(?:send|call|stop|not|never|cancel|pay|buy|cost|revenue|dollars?|euros?|pounds?|remind|alarm|schedule|set|open|order|sell|delete|message)\b|n't\b/.test(text))return null;
    if(!/^(?:what|how|convert|is|his|calculate|could you|can you|tell me|while)\b/.test(text))return null;
    const tokens=text.split(" "),n=tokens.filter(t=>digits.has(t)).length;
    if((n||tokens.includes("free"))&&/\b(?:rpm|am|pm|[ap] m|hour time|military time|twelve time)\b/.test(text)&&
       !/\b(?:am or pm|a m or p m|in (?:twelve|twenty four) hour time)$/.test(text.replace(/\bfree\b.*$/,"")))return clockGrammar;
    if(!n)return null;
    if(/\b(?:times|plus|minus|divided by|multiplied by|percent of) \w+$/.test(text)&&digits.has(tokens.at(-1))&&n>=2)return null;
    if(n>=2||/\b(?:times?|plus|minus|percent|divided|seconds|minutes|hours|days|weeks)\b/.test(text))return mathsGrammar;
    return null;
  }
  function replay(input,grammar){
    closeTurn();
    recognizer=grammar?new engine.Recognizer(model,rate,grammar):new engine.Recognizer(model,rate);
    recognizer.SetWords(true);
    for(let i=0;i<input.length;i+=4096){
      if(accept(input.subarray(i,i+4096)))commit(recognizer.Result());
    }
    commit(recognizer.FinalResult());
    return words;
  }
  function retryFast(){
    if(!clip||count<rate*.25)return;
    const original=words;
    const text=original.map(w=>w.word).join(" ");
    const grammar=secondPass(text);
    const pace=last>first?words.length/(last-first):0;
    const fast=words.length>=3&&((pace>=3.7&&words.some(w=>w.conf<.84))||
      (count<=rate*7&&(pace>=4.5||pace>=3&&words.some(w=>w.conf<.66))));
    if(!grammar&&!fast)return;
    const input=new Float32Array(count);
    let at=0;
    for(const frame of clip){input.set(frame,at);at+=frame.length;}
    if(grammar){
      const other=replay(input,grammar);
      words=original;
      if(other.length>=3&&other.length<=20&&other.every(w=>w.word!=="[unk]"&&w.conf>=.30&&(!digits.has(w.word)||w.conf>=.76))){
        words[0].localReading=other.map(w=>w.word).join(" ");
      }
      return;
    }
    const candidate=replay(slower(input,rate),null);
    const score=list=>list.reduce((s,w)=>s+w.conf,0)/list.length;
    const overlap=candidate.filter(w=>original.some(a=>a.word===w.word)).length;
    const choose=overlap>=.6*Math.max(original.length,candidate.length)&&
      score(candidate)>score(original)+.015&&candidate.every(w=>w.conf>=.78);
    words=choose?candidate:original;
    if(candidate.length)words[0].alternate=(choose?original:candidate).map(w=>w.word).join(" ");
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
        rate=msg.rate;
        if(!msg.wakeOnly)clip=[];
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
        retryFast();
        post({type:"final",id:turn,words});
        closeTurn();return;
      }
      if(msg.type!=="pcm")return;
      const frame=msg.frame;
      if(!(frame instanceof Float32Array)||frame.length>maxFrames)throw Error("Invalid input");
      if(clip){
        count+=frame.length;
        if(count>Math.min(rate*12,576000))clip=null;
        else clip.push(frame);
      }
      const boundary=accept(frame);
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
