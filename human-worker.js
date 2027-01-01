/* Human Voice. Keep one speaker across a thought and use one synthesis pass
   for adjacent short sentences. Timing and intensity can change mid-thought.
   Kokoro table order: George, Daniel, Lewis, Fable, Santa. */
const humanSpeaker=[.29,-.08,.22,.07,.50];
const humanColors={
  neutral:{mix:[.11,-.19,.14,.80,.14],bright:-.035,level:.104,speed:.961},
  gentle: {mix:[.10,-.18,.19,.77,.12],bright:-.075,level:.098,speed:.932},
  firm:   {mix:[.35,-.24,.03,.67,.19],bright:.015,level:.114,speed:.956},
  proud:  {mix:[.13,-.22,.13,.74,.22],bright:0,level:.110,speed:.938},
  dry:    {mix:[.35,-.24,.03,.67,.19],bright:-.045,level:.105,speed:.934}
};
function humanPlan(beats,pace){
  const ids=[],speed=[],accent=[],volume=[],gaps=[];
  const rate=Number.isFinite(pace)?Math.max(.78,Math.min(1.25,pace)):1;
  function add(c,tempo,pitch,gain){
    const id=c===null?0:stageSymbols[c];
    if(id===undefined)return;
    ids.push(id);speed.push(tempo*rate);accent.push(pitch);volume.push(gain);
  }
  // Weight the speaking style towards the emotional turn at the end.
  const style={mix:[0,0,0,0,0],level:0,bright:0};
  const total=beats.length*(beats.length+1)/2;
  add(null,.934,.96,1);
  beats.forEach(({line,phones,mood},i)=>{
    const color=humanColors[mood],weight=(i+1)/total;
    style.mix.forEach((v,j)=>style.mix[j]+=color.mix[j]*weight);
    style.bright+=color.bright*weight;style.level+=color.level*weight;
    const final=i===beats.length-1,soft=mood==="gentle",dry=mood==="dry";
    const words=phones.split(" "),last=words.length-1;
    const question=/\?$/.test(line),rising=question&&!/^(who|what|where|why|when|how)\b/i.test(line);
    const pivot=beats.length>1&&final;
    const warm=mood==="proud";
    // Let the predictor choose its accents. Only nudge duration on a
    // change of thought and let quieter endings stay quiet.
    const tempo=color.speed*(pivot&&soft ? .98:1);
    const pitch=.96+(warm ? .013:0)-(pivot&&(soft||dry) ? .012:0);
    if(i){
      const previous=beats[i-1].line;
      const short=previous.length<=24;
      const gap=soft?(short?365:280):dry?245:warm?265:210;
      gaps.push({token:ids.length,ms:(gap+(/\?$/.test(previous)?50:0))/rate});
      add(" ",tempo,pitch,1);
    }
    words.forEach((word,index)=>{
      if(index)add(" ",tempo,pitch,1);
      const landing=index===last,accented=word.includes("ˈ");
      const t=index/Math.max(1,last);
      const held=landing&&accented&&(soft||warm);
      const stress=word.indexOf("ˈ")+1;
      for(let j=0;j<word.length;j++){
        const c=word[j];
        if(/[,;:.?!]/.test(c)){
          const suspend=landing&&!final&&(dry||soft||question);
          add(c,tempo*(suspend ? .88:1),pitch,.97);continue;
        }
        const vowel=accented?Math.exp(-.4*(j-stress)**2):0;
        const tail=landing?j/Math.max(1,word.length-1):0;
        const turn=warm ? .018*vowel:soft?-.012*t:dry?-.009*t:0;
        const contour=turn+tail*(rising ? .029:question?0:-.009);
        const intensity=1+(warm ? .055*vowel:0)-(soft ? .105*t:dry ? .055*t:0);
        add(c,tempo*(held?1-.055*vowel:1),pitch+contour,intensity);
      }
    });
  });
  add(null,.934,.96,1);
  return {style,ids,speed,accent,volume,gaps};
}
// A quiet answer needs time as well as a soft voice. Use the predicted
// punctuation timing to find an existing gap. Leave voiced sound and
// natural breaths intact, even when the requested pause cannot fit.
function humanPauses(samples,durations,trim,gaps){
  if(!gaps.length)return samples;
  const cuts=[];
  for(const {token,ms} of gaps){
    let begin=-trim;
    for(let i=0;i<token-1;i++)begin+=Number(durations[i])*600;
    const end=begin+(Number(durations[token-1])+Number(durations[token]))*600;
    const want=Math.round(ms*24)-(end-begin);
    if(want<720)continue;
    // Measure at 5 ms intervals. Require 40 ms of continuous quiet within
    // the boundary before inserting silence, and fade only inside that gap.
    let count=0,best=0,center=0;
    for(let p=Math.max(240,begin-480);p+120<Math.min(end+480,samples.length-240);p+=120){
      let sum=0;
      for(let j=p;j<p+120;j++)sum+=samples[j]*samples[j];
      count=sum<120*.004**2?count+1:0;
      if(count>best){best=count;center=p+120-60*count;}
    }
    if(best>=8&&center>(cuts.at(-1)?.center||0)+480)
      cuts.push({center,extra:Math.min(want,6000)});
  }
  if(!cuts.length)return samples;
  const out=new Float32Array(samples.length+cuts.reduce((n,c)=>n+c.extra,0));
  let start=0,offset=0;
  for(const {center,extra} of cuts){
    for(let j=0;j<192;j++){
      samples[center-1-j]*=j/192;
      samples[center+j]*=j/192;
    }
    out.set(samples.subarray(start,center),start+offset);
    start=center;offset+=extra;
  }
  out.set(samples.subarray(start),start+offset);
  return out;
}
async function humanVoice(model,styles,text,pace,delivery){
  if(!text||text.length>160)throw Error("Check utterance length");
  const parts=Array.isArray(delivery)?delivery:[{size:text.length,mood:delivery}];
  if(!parts.length||parts.length>3)throw Error("Check speech grouping");
  const beats=[];
  let at=0;
  for(const {size,mood} of parts){
    if(!Number.isInteger(size)||size<=0)throw Error("Check speech boundary");
    const line=text.slice(at,at+size);
    at+=size+1;
    if(at<=text.length&&text[at-1]!==" ")throw Error("Check speech boundary");
    const phones=await stagePhones(line,"en-gb-x-rp");
    beats.push({line,phones,mood:Object.hasOwn(humanColors,mood)?mood:"neutral"});
  }
  if(at!==text.length+1)throw Error("Check speech length");
  // Expanded amounts and acronyms may need many more phones than letters.
  // Divide on a natural boundary instead of losing the end of the reply.
  async function render(group){
    const plan=humanPlan(group,pace);
    if(plan.ids.length<=240){
      if(plan.ids.length<3)throw Error("No sounds");
      return stageRender(model,styles,plan,humanSpeaker);
    }
    let left=group.slice(0,1),right=group.slice(1);
    if(!right.length){
      const beat=left[0],words=beat.phones.split(" ");
      if(words.length<2)throw Error("Long phoneme sequence");
      const mid=Math.ceil(words.length/2);
      left=[{...beat,line:"",phones:words.slice(0,mid).join(" ")}];
      right=[{...beat,phones:words.slice(mid).join(" ")}];
    }
    const a=await render(left),b=await render(right);
    const joined=new Float32Array(a.length+b.length+1440);
    joined.set(a);joined.set(b,a.length+1440);
    return joined;
  }
  return render(beats);
}
