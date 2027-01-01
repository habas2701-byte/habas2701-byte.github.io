/* British speech. No network imports. The host supplies verified local files
   and one short utterance at a time. No microphone or workspace access. */
(()=>{
  let model,weights,styles,classic=false;
  const post=payload=>self.postMessage(payload);
  function openWeights(bytes){
    const src=new DataView(bytes);
    const length=src.getUint32(0,true),count=src.getUint32(4,true);
    classic=length===63221984;
    if((!classic&&length!==stewardBytes)||count>512)throw Error("Invalid speech pack");
    const out=new Uint8Array(length),target=new DataView(out.buffer);
    let at=8,offset=0;
    for(let i=0;i<count;i++){
      const gap=src.getUint32(at,true),blocks=src.getUint32(at+4,true);at+=8;
      out.set(new Uint8Array(bytes,at,gap),offset);at+=gap;offset+=gap;
      const scales=at;at+=blocks*4;
      for(let j=0;j<blocks;j++){
        const s=src.getFloat32(scales+j*4,true);
        for(let k=0;k<256;k++,offset+=4)target.setFloat32(offset,src.getInt8(at++)*s,true);
      }
    }
    if(length-offset!==src.byteLength-at)throw Error("Speech pack is incomplete");
    out.set(new Uint8Array(bytes,at),offset);
    return out;
  }
  async function mount({name,size,data}){
    const stream=new Blob(data).stream().pipeThrough(new DecompressionStream("gzip"));
    const bytes=await new Response(stream).arrayBuffer();
    if(bytes.byteLength!==size)throw Error("Invalid asset");
    if(name==="runtime")ort.env.wasm.wasmBinary=new Uint8Array(bytes);
    else if(name==="weights")weights=openWeights(bytes);
    else if(name==="expression")weights=new Uint8Array(bytes);
    else if(name==="styles"&&size===3*240*256*4)styles=new Float32Array(bytes);
    else if(name==="human"&&size===2*240*256*4&&styles?.length===3*240*256){
      const all=new Float32Array(5*240*256);
      all.set(styles);all.set(new Float32Array(bytes),styles.length);
      styles=all;
    }
    else throw Error("Unknown asset");
  }
  const int=t=>new ort.Tensor("int64",BigInt64Array.from(t,BigInt),[1,t.length]);
  // The models were trained with English vowel clusters as single symbols.
  // In particular a + ɪ are not equivalent to the symbol for the vowel in time.
  function appendPhones(seq,symbols){
    const text=symbols.normalize("NFD");
    for(let i=0;i<text.length;i++){
      const pair=i+1<text.length&&britishSymbols[text.slice(i,i+2)];
      const phones=pair||britishSymbols[text[i]];
      if(phones)seq.push(...phones,0);
      if(pair)i++;
    }
  }
  function trimRoom(data){
    // The source recordings leave a varying amount of room tone at either
    // edge. Keep a little headroom for quiet consonants before timing pauses.
    let first=0,last=data.length;
    while(first<last&&Math.abs(data[first])<.009)first++;
    while(last>first&&Math.abs(data[last-1])<.009)last--;
    if(first===last)throw Error("No speech");
    return data.subarray(Math.max(0,first-1323),Math.min(data.length,last+1544));
  }
  function contour(data,text,delivery="neutral"){
    // Keep the speaker's natural melody. Ease into the first stressed word,
    // hold final statements a little longer, lift short questions instead.
    const question=text.endsWith("?"),open=question&&/^(?:what|when|where|why|how|who)\b/i.test(text);
    const lift=question&&!open||/[,;:]$/.test(text);
    const gentle=delivery==="gentle",firm=delivery==="firm",proud=delivery==="proud";
    const rise=firm ? .067:proud ? .077:gentle ? .018:0;
    const finish=gentle ? -.036:proud ? .014:0;
    const end=Math.min(data.length*.34,22050*.46);
    const at=new Float32Array(Math.ceil(data.length*1.21));
    const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
    let dc=0,warm=0,body=0,presence=0,envelope=0,n=0;
    let seed=38142,grain=0,ripple=0,drift=0;
    function noise(){seed=(Math.imul(seed,1664525)+1013904223)|0;return seed/2147483648;}
    for(let pos=0;pos<data.length-1;){
      const index=Math.floor(pos),frac=pos-index;
      const sample=data[index]*(1-frac)+data[index+1]*frac;
      const ending=smooth(1-(data.length-pos)/end);
      const entry=Math.sin(Math.PI*Math.min(1,pos/Math.min(22050*.78,data.length*.68)));
      // Remove low rumble and soften room hiss in gaps without cutting
      // consonants. Add some chest resonance and round very loud peaks.
      dc+=.018*(sample-dc);
      const high=sample-dc;
      warm+=.108*(high-warm);
      body+=.037*(high-body);
      presence+=.52*(high-presence);
      const magnitude=Math.abs(high);
      envelope+=(magnitude>envelope ? .12 : .0014)*(magnitude-envelope);
      const gate=.17+.83*smooth(envelope/.011);
      const colour=high+.34*(warm-body)+.13*(presence-warm)-.12*(high-presence);
      // Small fluctuations in the voiced portions only. No added audio bed.
      grain+=.031*(noise()-grain);
      ripple+=.009*(grain-ripple);
      drift+=.013*(noise()-drift);
      const strength=smooth((envelope-.008)/.08);
      const pressure=1+strength*Math.max(-.21,Math.min(.21,grain*.54+ripple*.90));
      const stress=firm ? .16*entry:proud ? .12*entry:gentle ? -.16*ending:0;
      at[n++]=Math.tanh(colour*pressure*1.55)*gate*(1-.12*ending)*(1+stress);
      pos+=.989+(.027+rise)*entry+((lift ? .064 : -.056)+finish)*ending+strength*Math.max(-.042,Math.min(.042,drift*.29));
    }
    return at.subarray(0,n);
  }
  async function generate(text,pace,delivery){
    if(!text||text.length>160)throw Error("Check utterance length");
    const seq=[1,0];
    for(const part of text.split(/([,.?!:;]+(?: |$))/).filter(Boolean)){
      const symbols=/^[,.?!:;]/.test(part)?part:(await phonemize(part,"en-gb-x-rp")).join(" ");
      appendPhones(seq,symbols);
    }
    if(seq.length<4||seq.length>430)throw Error("Check utterance length");
    seq.push(2);
    // Speed changes phoneme durations inside the model, not playback pitch.
    const speed=Number.isFinite(pace)?Math.max(.8,Math.min(1.24,pace)):1;
    const inflection=delivery==="gentle"?1.07:delivery==="firm" ? .98:delivery==="proud"?1.02:1;
    const length=classic?1.22:inflection*(text.length<=18?1.09:text.length<=46?1.06:1.04);
    const result=await model.run({
      input:int(seq),
      input_lengths:new ort.Tensor("int64",BigInt64Array.of(BigInt(seq.length)),[1]),
      scales:new ort.Tensor("float32",Float32Array.of(classic ? .48 : .50,length/speed,classic ? .25 : .37),[3])
    });
    const data=classic?result.output.data:contour(trimRoom(result.output.data),text,delivery);
    let peak=.12;
    for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
    if(!Number.isFinite(peak)||!data.length)throw Error("Empty speech");
    const gain=Math.min(2.4,(!classic&&delivery==="gentle" ? .81:.91)/peak);
    const audio=new Float32Array(data.length);
    for(let i=0;i<audio.length;i++)audio[i]=data[i]*gain*Math.min(1,i/96,(data.length-1-i)/192);
    result.output.dispose?.();
    return audio;
  }
  // Only the active worker holds recent audio. Replaying a reply does not
  // repeat the larger model's computation or persist any private text.
  const recent=new Map();
  self.onmessage=async({data:msg})=>{
    try{
      if(msg.type==="mount"){await mount(msg);post({type:"mounted"});}
      if(msg.type==="build"){
        ort.env.wasm.numThreads=1;ort.env.wasm.proxy=false;
        model=await ort.InferenceSession.create(weights,{executionProviders:["wasm"],enableCpuMemArena:false,enableMemPattern:false,graphOptimizationLevel:"basic"});
        weights=null;ort.env.wasm.wasmBinary=undefined;
        post({type:"ready"});
      }
      if(msg.type==="render"){
        const key=styles&&JSON.stringify([msg.text,msg.pace,msg.delivery]);
        let audio=recent.get(key)?.slice();
        if(!audio){
          audio=styles?.length===5*240*256?await humanVoice(model,styles,msg.text,msg.pace,msg.delivery)
            :styles?await expressiveVoice(model,styles,msg.text,msg.pace,msg.delivery)
            :await generate(msg.text,msg.pace,msg.delivery);
          if(styles){
            if(recent.size>=5)recent.delete(recent.keys().next().value);
            recent.set(key,audio.slice());
          }
        }
        self.postMessage({type:"final",audio,id:msg.id},[audio.buffer]);
      }
    }catch{post({type:"fault",id:msg.id});}
  };
})();
