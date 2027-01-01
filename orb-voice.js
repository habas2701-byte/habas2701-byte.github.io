/* Supervised, on-device shortcuts. The only persisted audio-derived material
   is a small set of spectral vectors per selected task. No raw recordings. */
function makeOrbVoice({Echo,Acoustic,phrases,store,intent}){
  const key="auron.orb.shortcuts.v1";
  const slots=["custom1","custom2","custom3"];
  const names={...phrases,...Object.fromEntries(slots.map((slot,i)=>[slot,"your saved task "+(i+1)]))};
  function parse(command,query){
    if(Object.hasOwn(phrases,command))return {kind:command};
    if(slots.includes(command)&&typeof query==="string"&&query.length<=160){
      const task=intent?.(query);
      if(task)return task;
    }
    throw Error("Choose a supported local task.");
  }
  let cached=null,bank=[],onTap=false;
  function read(){
    const raw=store().getItem(key);
    if(raw===cached)return bank;
    const item=JSON.parse(raw||'{"rows":[]}');
    if(!Array.isArray(item?.rows)||item.rows.length>Object.keys(names).length)throw Error("Invalid saved voice patterns.");
    const checked=[];
    for(const p of item.rows){
      if(!p||typeof p.command!=="string"||!Object.hasOwn(names,p.command)||checked.some(a=>a.command===p.command))throw Error("Check saved voice shortcuts.");
      parse(p.command,p.query);
      const row=Echo.train(p.command,p.samples,checked,true,names);
      if(slots.includes(p.command))row.query=p.query;
      checked.push(row);
    }
    cached=raw;bank=checked;onTap=bank.length>0&&item.onTap===true;
    return bank;
  }
  function save(rows,tap){
    if(cached!==store().getItem(key))throw Error("Voice settings changed in another window. Try again.");
    const raw=JSON.stringify({onTap:tap,rows});
    store().setItem(key,raw);cached=raw;bank=rows;onTap=!!(tap&&rows.length);
  }
  function enroll(command,samples,tap,query){
    parse(command,query);
    const rows=read().filter(p=>p.command!==command);
    const fresh=Echo.train(command,samples,rows,true,names);
    if(slots.includes(command))fresh.query=query;
    save(rows.concat(fresh),tap);
  }
  function match(row){
    const patterns=read(),kind=Acoustic.identify(row,patterns);
    if(!kind||!Object.hasOwn(names,kind))return null;
    // At least two individual recordings must also match independently.
    const pattern=patterns.find(p=>p.command===kind);
    const near=pattern.samples.filter(s=>Acoustic.distance(row,s,true)<=Math.min(.4,Math.max(.18,pattern.variation*1.35+.045)));
    return near.length>=2?kind:null;
  }
  return {read,enroll,match,key,slots,auto:()=>!!(read().length&&onTap),
    resolve(command){
      const row=read().find(p=>p.command===command);
      if(!row)throw Error("Please teach that phrase first.");
      return {task:parse(command,row.query),query:row.query||phrases[command]};
    },
    setTap:enabled=>save(read(),enabled),forget:kind=>save(read().filter(p=>p.command!==kind),onTap),
    clear(){store().removeItem(key);bank=[];onTap=false;cached=null}};
}

/* One bounded utterance. Manual cancellation, permission races, backgrounding
   and natural speech completion all use the same release path. */
function captureOrbPhrase({device,context,segment,visible,ready,level,done,fail}){
  let active=true,stream,input,node,cut,timer;
  const stop=()=>{
    active=false;clearTimeout(timer);
    if(node){node.onaudioprocess=null;node.disconnect();node=null;}
    input?.disconnect();input=null;cut?.reset();cut=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;
  };
  const error=e=>{if(active){stop();fail(e);}};
  timer=setTimeout(()=>error(Error("Microphone request timed out. Tap the mic to try again.")),30000);
  Promise.resolve().then(async()=>{
    if(!active)return;
    const mic=await device.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true},video:false});
    if(!active||!visible()){mic.getTracks().forEach(t=>t.stop());stop();return;}
    stream=mic;
    stream.getAudioTracks()[0]?.addEventListener("ended",()=>error(Error("Microphone disconnected.")),{once:true});
    input=context.createMediaStreamSource(stream);node=context.createScriptProcessor(1024,1,1);
    cut=segment(context.sampleRate,row=>{
      if(!active)return;
      stop();
      if(visible())done(row);
    });
    let count=0;
    node.onaudioprocess=e=>{
      if(!active||!visible()){stop();return;}
      try{
        const frame=e.inputBuffer.getChannelData(0);
        if(++count%3===0){
          let total=0;for(let i=0;i<frame.length;i++)total+=frame[i]*frame[i];
          level(Math.min(1,Math.sqrt(total/frame.length)*10));
        }
        cut.push(frame);
      }catch(e){error(e);}
    };
    input.connect(node);node.connect(context.destination);
    clearTimeout(timer);
    timer=setTimeout(()=>error(Error("I didn’t hear a clear phrase. Try again.")),9000);
    ready();
  }).catch(e=>error(Error(e.name==="NotAllowedError"?
    "Microphone access is off. Allow it in your device settings, or type below.":"Microphone unavailable. You can still type below.")));
  return stop;
}
