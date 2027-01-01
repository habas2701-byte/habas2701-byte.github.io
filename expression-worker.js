/* This worker runs Kokoro locally with word-level control of its duration
   predictor and fundamental frequency. The profiles are public voice vectors.
   They share a timbre. The second half of a vector affects speaking style. */
const actingStyles={
  // speech tempo, onset/landing in semitones, accent, colour, prosody mix
  neutral:{tempo:1.04,lead:.65,land:-.5,stress:1.75,bright:.04,mix:[.43,.44,.13]},
  gentle:{tempo:.985,lead:.8,land:-1.45,stress:2.75,bright:-.065,mix:[.36,.40,.24]},
  firm:{tempo:1.07,lead:1.9,land:-.85,stress:3.05,bright:.12,mix:[.39,.54,.07]},
  proud:{tempo:1.02,lead:1.8,land:.10,stress:3.45,bright:.08,mix:[.32,.60,.08]}
};

async function stagePhones(line,dialect="en-gb"){
  // Preserve the model's punctuation, including trailing punctuation, while
  // sending whole clauses to the local phonemizer for dictionary context.
  let s="";
  for(const part of line.replace(/\bDr\./gi,"Doctor").replace(/\bMr\./gi,"Mister")
                        .split(/([,?!;:]+ *|\.+(?: |$))/).filter(Boolean)){
    const clause=part.trim();
    if(/^[,.?!;:]+$/.test(clause))s+=clause[0]+" ";
    else if(clause)s+=(await phonemize(clause,dialect)).join(" ");
  }
  // Kokoro British English uses dedicated symbols for diphthongs and affricates.
  return s.trim().replace(/aɪ/g,"I").replace(/aʊ/g,"W").replace(/ɔɪ/g,"Y")
    .replace(/eɪ/g,"A").replace(/[əo]ʊ/g,"Q").replace(/eə/g,"ɛː")
    .replace(/tʃ/g,"ʧ").replace(/dʒ/g,"ʤ").replace(/ɐ/g,"ə").replace(/r/g,"ɹ")
    .replace(/ʲ/g,"j").replace(/[xç]/g,"k").replace(/ɬ/g,"l")
    .replace(/ɚ/g,"əɹ").replace(/ɾ/g,"T").replace(/ʔ/g,"t")
    .replace(/ iːz /g," ɪz ").replace(/\s+/g," ");
}

function actingFocus(words,mood){
  // Contrast, negation, achievement and comfort can move the accent away
  // from a mechanical stress on the last word of each sentence.
  const emphasis={
    proud:/^(proud|did|done|earned|made|won|brilliant|achieved|first|worked|succeeded|right|congratulations|excellent|paid|sold)$/,
    gentle:/^(yourself|alone|tired|safe|alright|okay|here|matters|anything|time|rest|breathe|together|afraid|enough|mean|you|everyone|failed)$/,
    firm:/^(never|wait|stop|cannot|can't|don't|risk|wrong|check|before|problem|actually|must|dangerous|not|only|nothing|terrible)$/,
    neutral:/^(only|first|exactly|difference|today|tomorrow|need|important)$/
  };
  const last=words.length-1;
  let index=-1,best=0;
  for(let i=0;i<words.length;i++){
    const word=words[i];
    let score=0;
    if(/^(not|never|wrong|anything|yourself|earned|proud|problem|alone|enough|done|know)$/.test(word))score=3;
    if(emphasis[mood].test(word))score+=word==="you"&&i!==last?1:4;
    if(/^(but|instead|actually|just|really)$/.test(words[i-1]))score+=2;
    if(/^\d/.test(word))score=3;
    if(word.length>4&&i<last)score+=.6;
    if(score>best){best=score;index=i;}
  }
  return index;
}

function actingPlan(phones,line,mood,pace){
  if(!Object.hasOwn(actingStyles,mood))mood="neutral";
  const style=actingStyles[mood],speech=phones.split(" ");
  const words=line.toLowerCase().replace(/[’‘]/g,"'").match(/[a-z0-9']+/g)||[];
  const emphasis=actingFocus(words,mood);
  const focus=emphasis<0?-1:Math.round(emphasis*(speech.length-1)/Math.max(words.length-1,1));
  const rising=/\?$/.test(line)&&!/^(what|who|where|why|when|how)\b/i.test(line);
  const ids=[0],speed=[1],accent=[1],volume=[1];
  const base=style.tempo*Math.max(.78,Math.min(1.25,pace||1));
  const push=(id,tempo,st,gain)=>{
    ids.push(id);speed.push(Math.max(.68,Math.min(1.44,tempo)));
    accent.push(2**(Math.max(-3,Math.min(5,st))/12));volume.push(gain);
  };
  for(let i=0;i<speech.length;i++){
    const syllables=speech[i],final=i===speech.length-1;
    const stress=syllables.indexOf("ˈ");
    const centre=stress<0?syllables.length*.5:stress+1;
    const hit=i===focus;
    const secondary=i>0&&/[,;:]$/.test(speech[i-1]);
    const t=i/Math.max(1,speech.length-1);
    // Reset at clauses, settle over the whole phrase, and shape the accent
    // around the vowel. Unstressed sounds keep flowing through the beat.
    const slope=style.lead*(1-t)+style.land*t;
    if(i>0)push(stageSymbols[" "],base*(hit ? .83:1),slope,1);
    for(let j=0;j<syllables.length;j++){
      const c=syllables[j],id=stageSymbols[c];
      if(!id)continue;
      if(/[,;:.?!]/.test(c)){
        push(id,final?1:base*(mood==="gentle" ? .85:.96),slope,.92);continue;
      }
      const pulse=Math.exp(-.5*((j-centre)/1.42)**2);
      const fraction=j/Math.max(1,syllables.length-1);
      const pivot=mood==="gentle"&&final&&hit&&line.endsWith("?");
      const pitch=slope+(secondary ? .9:0)+(hit?style.stress*pulse:.32*pulse)
        +(final?(rising?2.45:pivot?1.95:-.7)*fraction:0);
      const tempo=base*(hit?1-.23*pulse:1)*(final&&mood!=="proud" ? .98:1);
      push(id,tempo,pitch,hit?1+.25*pulse:1);
    }
  }
  if(ids.length<2||ids.length>=240)throw Error("Check expressive phrase");
  push(0,1,1,.9);
  return {style,ids,speed,accent,volume};
}
function stageAudio(raw,durations,plan){
  // Each tick in this model is 25 ms at 24 kHz. Leave consonants intact.
  let lo=0,hi=raw.length;
  while(lo<hi&&Math.abs(raw[lo])<.006)lo++;
  while(hi>lo&&Math.abs(raw[hi-1])<.006)hi--;
  if(hi===lo||durations.length!==plan.ids.length)throw Error("Missing speech");
  const grouped=plan.style.level!==undefined;
  lo=Math.max(0,lo-(grouped?2880:1680));hi=Math.min(raw.length,hi+(grouped?5760:2280));
  const out=new Float32Array(hi-lo);
  let edge=Number(durations[0])*600,token=0,weight=1;
  let floor=0,low=0,peak=.08,sum=0;
  for(let i=0;i<out.length;i++){
    const pos=i+lo;
    while(pos>=edge&&token+1<plan.ids.length)edge+=Number(durations[++token])*600;
    weight+=.0023*(plan.volume[token]-weight);
    floor+=.013*(raw[pos]-floor);
    const x=raw[pos]-floor;
    low+=.12*(x-low);
    const fade=Math.min(1,i/96,(out.length-i-1)/192);
    const taper=1-.12*Math.max(0,1-(out.length-i)/7700);
    const v=(x*(1+plan.style.bright)+low*(.10-plan.style.bright))*weight*fade*taper;
    out[i]=v;peak=Math.max(peak,Math.abs(v));sum+=v*v;
  }
  const rms=Math.sqrt(sum/out.length);
  if(!Number.isFinite(rms)||rms<.0004)throw Error("Empty speech");
  const level=plan.style.level??(plan.style===actingStyles.gentle ? .092:plan.style===actingStyles.firm ? .125:.112);
  const gain=Math.min(level/rms,1.35/peak,3.8);
  for(let i=0;i<out.length;i++)out[i]=Math.tanh(out[i]*gain);
  return grouped?humanPauses(out,durations,lo,plan.gaps):out;
}
async function expressiveVoice(model,styles,text,pace,mood){
  if(!text||text.length>160)throw Error("Check utterance length");
  const plan=actingPlan(await stagePhones(text),text,mood,pace);
  return stageRender(model,styles,plan,actingStyles.neutral.mix);
}
async function stageRender(model,styles,plan,timbre){
  const n=plan.ids.length;
  const vector=new Float32Array(256);
  for(let j=0;j<256;j++){
    const mix=j<128?timbre:plan.style.mix;
    for(let k=0;k<mix.length;k++)vector[j]+=mix[k]*styles[((k*240+n-2)*256)+j];
  }
  const feed={
    input_ids:new ort.Tensor("int64",BigInt64Array.from(plan.ids,BigInt),[1,n]),
    style:new ort.Tensor("float32",vector,[1,256]),
    speed:new ort.Tensor("float32",Float32Array.from(plan.speed),[n]),
    accent:new ort.Tensor("float32",Float32Array.from(plan.accent),[1,n])
  };
  const result=await model.run(feed);
  try{return stageAudio(result.waveform.data,result["/encoder/Gather_output_0"].data,plan);}
  finally{for(const t of Object.values(result))t.dispose?.();}
}
