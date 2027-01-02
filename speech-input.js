/* One bounded turn. A pause ends the whole thought; decoder-internal word
   boundaries never submit commands. Frames are transferred, never saved. */
function makeSpeechGate(rate,followUp,wakeOnly=false,direct=false){
  let stable=0,previousRms=0,room=0,modulated=0;
  let frames=0,voiced=0,silence=0,peak=.02,floor=.0015,started=false,sinceStart=0;
  return function measure(samples){
    const t=samples.length/rate;
    frames+=t;
    let power=0;
    for(const n of samples)power+=n*n;
    const rms=Math.sqrt(power/samples.length);
    peak=Math.max(rms,peak*.974);
    // A fan or hiss should not hold the mic open indefinitely. Estimate
    // steady background only from low-variation, non-constant frames.
    let low=Infinity,high=0;
    for(let i=0;i<samples.length;i+=256){
      let e=0;const end=Math.min(samples.length,i+256);
      for(let j=i;j<end;j++)e+=samples[j]*samples[j];
      const energy=Math.sqrt(e/(end-i));
      low=Math.min(low,energy);high=Math.max(high,energy);
    }
    const uniform=high>low&&high<low*1.5&&rms>.0005;
    stable=uniform&&Math.abs(rms-previousRms)<.12*rms?stable+t:0;
    previousRms=rms;
    if(stable>=.24)room=Math.min(.028,rms);
    else if(rms<room)room=Math.max(rms,room*.72);
    const background=uniform&&(!started||stable>=.24)&&rms<.04;
    const loud=!background&&rms>Math.max(.0024,Math.min(.025,floor*2.45),peak*.052,room*1.38);
    if(loud){
      silence=0;voiced+=t;
      if(high>low*1.75&&high>.003)modulated+=t;
      if(voiced>=.115)started=true;
    }else{
      floor=floor*.88+Math.min(.012,rms,room||.002)*.12;
      silence+=t;
      if(!started&&silence>.25){voiced=0;modulated=0;}
    }
    const quiet=!direct&&!started&&frames>(followUp?8:11);
    if(started)sinceStart+=t;
    const complete=started&&silence>=(wakeOnly ? .57 : 1.05);
    return {speechLike:voiced>=.32&&modulated>=.16,level:Math.min(1,rms*12),quiet,complete,started,limit:wakeOnly?sinceStart>=3.5:direct?sinceStart>=24:frames>=24};
  };
}

function matchesAuronWake(words){
  if(!Array.isArray(words)||words.length<2||words.length>3)return false;
  return words[0].conf>=.82&&words.every(w=>Number.isFinite(w.conf)&&w.conf>=.36)&&
    /^hey (?:aaron|or on|our own|erin|ron|are on)$/.test(words.map(w=>w.word).join(" "));
}
function captureEnglish({device,context,engine,visible,followUp,ready,level,partial,thinking,done,fail,quiet,woke,direct=false}){
  let stream,input,processor,turn,timer,closed=false,ending=false,heard=false;
  direct=direct&&!woke;
  let waiting=!!woke,gate=makeSpeechGate(context.sampleRate,followUp,waiting,direct);
  function release(){
    clearTimeout(timer);
    if(processor){processor.onaudioprocess=null;processor.disconnect();processor=null;}
    input?.disconnect();input=null;
    stream?.getTracks().forEach(t=>t.stop());stream=null;
  }
  function cancel(){
    if(closed)return;
    closed=true;release();turn?.cancel();
  }
  function error(e){
    if(closed)return;
    cancel();if(visible())fail(e);
  }
  function silent(){
    if(closed)return;
    cancel();if(visible())quiet();
  }
  function finish(){
    if(closed||ending)return;
    if(waiting||!heard){silent();return;}
    ending=true;release();
    if(!visible()){cancel();return;}
    thinking();
    timer=setTimeout(()=>error(Error("Recognition took too long. Try a shorter question.")),18000);
    turn.end();
  }
  timer=setTimeout(()=>error(Error("Microphone request timed out. Tap the mic to retry.")),30000);
  Promise.resolve().then(async()=>{
    if(closed||!visible()){cancel();return;}
    const source=await device.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true},video:false});
    if(closed||!visible()){source.getTracks().forEach(t=>t.stop());cancel();return;}
    stream=source;
    const track=stream.getAudioTracks()[0];
    const disconnect=()=>{if(!ending)error(Error("Microphone interrupted. Tap the mic to try again."));};
    track?.addEventListener("ended",disconnect,{once:true});
    track?.addEventListener("mute",disconnect,{once:true});
    if(context.state!=="running"){
      // iOS may leave resume() pending for a launch that had no screen tap.
      // Release the microphone promptly, even if Safari never settles it.
      clearTimeout(timer);
      timer=setTimeout(()=>error(Error("Safari paused audio. Tap the mic to start talking.")),3500);
      await context.resume();
      if(!closed&&context.state!=="running"){error(Error("Tap the mic to allow audio in Safari."));return;}
    }
    if(closed||!visible()){cancel();return;}
    input=context.createMediaStreamSource(stream);
    // Output is silence, never microphone monitoring.
    processor=context.createScriptProcessor(4096,1,1);
    let prelude=[],checking=false,beats=0,speechLike=false,hadPartial=false;
    function watchdog(){
      clearTimeout(timer);
      timer=setTimeout(()=>error(Error("No microphone signal. Tap Resume to try again.")),5000);
    }
    function armWake(){
      // Only a separate, subsequent recording can go through the task router.
      // Never retain, display, or reuse pre-wake words as a request.
      turn=engine.begin(context.sampleRate,{wakeOnly:true,partial(){},fail:error,done:words=>{
        if(closed||!visible()){cancel();return;}
        try{
          checking=false;turn=null;heard=false;prelude=[];
          waiting=!matchesAuronWake(words);
          gate=makeSpeechGate(context.sampleRate,false,waiting);
          if(waiting){armWake();return;}
          clearTimeout(timer);
          timer=setTimeout(silent,26000);
          woke();
        }catch(e){error(e);}
      }});
    }
    function startDecoder(){
      turn=engine.begin(context.sampleRate,{
        partial:text=>{if(!closed&&!ending&&visible()){if(text.trim())hadPartial=true;partial(text);}},
        done:words=>{
          if(closed||!ending)return;
          cancel();
          if(visible())done(words,{speechLike:speechLike||hadPartial});
        },fail:error
      });
      for(const frame of prelude)turn.pcm(frame);
      prelude=[];
    }
    processor.onaudioprocess=event=>{
      if(closed||ending||checking)return;
      if(!visible()){cancel();return;}
      try{
        if(direct&&++beats%12===0)watchdog();
        const frame=event.inputBuffer.getChannelData(0).slice();
        const reading=gate(frame);
        if(!waiting)speechLike=reading.speechLike;
        level(reading.level);
        if(!heard){
          prelude.push(frame);
          if(prelude.length>Math.ceil(context.sampleRate*.82/frame.length))prelude.shift();
          if(reading.started){
            heard=true;
            if(waiting||direct){for(const sample of prelude)turn.pcm(sample);prelude=[];}
            else startDecoder();
          }
        }else turn.pcm(frame);
        if(waiting){
          if(heard&&(reading.limit||reading.complete)){checking=true;turn.end();}
        }else if(reading.quiet)silent();
        else if(reading.limit)error(Error("I stopped after 24 seconds. Ask one question at a time."));
        else if(reading.complete)finish();
      }catch(e){error(e);}
    };
    input.connect(processor);processor.connect(context.destination);
    clearTimeout(timer);
    if(waiting)armWake();
    // Keep the worker alive through silence. No idle frames reach the decoder.
    if(direct){startDecoder();watchdog();}
    else timer=waiting?setTimeout(silent,300000):setTimeout(()=>error(Error("Listening stopped. Tap the mic to try again.")),26000);
    ready();
  }).catch(e=>error(Error(e.name==="NotAllowedError"?
    "Microphone access is off. Allow the microphone for this site in Settings, then tap the mic.":
    "I couldn’t start the microphone. Tap it to retry, or type below.")));
  return {cancel,finish};
}
