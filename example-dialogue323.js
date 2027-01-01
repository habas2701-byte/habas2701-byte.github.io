/* Session context only. Built-in questions are never stored. A personal
   lesson requires a separate save decision and a reserved command prefix. */
function exampleTutor323(storage,normalize,clock=Date.now){
  const E=ExampleEngine323,key="auron.worked.323";
  let model,last;
  function get(){return model??=E.build(Demonstrations323);}
  function reset(){last=null;}
  function clear(){reset();storage()?.removeItem(key);}
  function raw(){
    const text=storage()?.getItem(key)||"";
    if(text.length>6000)throw Error("Check your saved lesson.");
    return text;
  }
  function save(text,token){
    E.lesson(text);
    const db=storage();
    if(!db||raw()!==token)throw Error("Storage unavailable or lesson changed. Reopen Examples.");
    db.setItem(key,text);reset();
  }
  const help=(answer)=>E.reply(answer);
  function clarify(t,reason="I need a clearer match."){
    return help(reason+" Give me "+t.fields.join(", ")+" in that order. For example, “"+t.name+" "+t.fields.map((k,i)=>k+" "+t.samples[0][1][i]).join(", ")+"”.");
  }
  function result(t,x,code){
    const [a,b,c]=x;
    if(!x.every(n=>n>=0&&n<=1e8))return clarify(t,"Use smaller nonnegative values.");
    if((t.name==="Capacity"||t.name==="Reading plan"||t.name==="Conversion")&&!x.every(Number.isInteger))
      return clarify(t,"Use whole counts.");
    const readout=x.map((v,i)=>t.fields[i]+" "+v).join(", ");
    const units=t.unit==="%"||t.unit==="×"?t.unit:" "+t.unit;
    const finish=(answer,extra={})=>{
      last={t,x,code,time:clock()};
      return E.reply(answer,{subject:t.name,...extra});
    };
    if(t.name==="Cash runway"&&b<=c)return finish("Cash isn’t declining at those monthly rates. "+readout+".");
    if(t.name==="Reading plan"&&b>a)return clarify(t,"Pages finished exceed the book length. Check the two values.");
    if((t.name==="Savings"||t.name==="Reading plan")&&b>=a)
      return finish("The target is already covered. "+readout+".",{value:0});
    const v=t.formula.predict(x);
    if(v===null)return clarify(t,"The calculation is undefined or competing rules disagree.");
    const unit=v===1?units.replace(/s$/,""):units;
    const mention=t.name==="Cash runway"?" Assuming monthly amounts.":t.name==="Savings"?" Assuming no interest.":"";
    const method=t.formula.show(x)+" = "+E.fmt(v)+". "+t.formula.show(t.fields)+". Learned from five worked questions and checked on three others.";
    return finish(E.fmt(v)+unit+". I used "+readout+"."+mention,{value:v,inputs:x,method});
  }
  function turn(rawText){
    const prev=last;reset();
    const text=E.clean(rawText);
    if(/^use lesson\b/.test(text)){
      try{
        const data=raw();
        if(!data)return help("Teach a lesson first. Ask for Examples.");
        const q=text.slice(10).trim(),l=E.lesson(data);
        return l.try(q)||l.try(normalize(q))||help("Use the wording from your lesson with new numbers. Open Examples to review it.");
      }catch{return help("I couldn’t verify the saved lesson. Open Examples to review it.");}
    }
    if(!text||text.length>500||/^(?:use skill|apply procedure|remember|remind|schedule|message|email|call|research|look up|search|open|send|run |log |add |delete|pay |transfer |teach |forget|note |compare )/.test(text))return null;
    const s=normalize(text.replace(/([a-z])[.?!]\s+/g,"$1 ")).replace(/\breturn on ad spend\b/g,"roas").replace(/\bad spend\b/g,"spend"),x=E.values(s),code=s.match(/[€£$]/)?.[0]||"";
    if(prev&&clock()>=prev.time&&clock()-prev.time<300000){
      const {t,x:old}=prev;
      if(/^(?:why|explain|show the math|how did you (?:get|calculate|work out) that)$/.test(s)){
        const r=result(t,old,prev.code);
        return E.reply(r.method||r.answer);
      }
      if(/^(?:and |what about |how about )?(?:gross )?(margin|markup)$/.test(s)&&/^(Gross margin|Markup)$/.test(t.name)){
        const other=get().tasks.find(v=>v.name.toLowerCase().endsWith(s.endsWith("markup")?"markup":"margin"));
        if(other?.verified)return result(other,old,prev.code);
      }
      if(x.length===1){
        const field=s.replace(/^(?:(?:what|how) (?:about|if)|change|make|and|now) /,"")
          .replace(/[€£$]?\d+(?:\.\d+)?/,"").replace(/\b(?:the|is|was|were|becomes|to|instead|now|of|my|a)\b/g,"").trim().replace(/\s+/g," ");
        const label=field.replace(/^(?:i )?(?:save|saving) (?:per )?week$/,"weekly").replace(/^week$/,"weekly");
        const hits=t.fields.map((k,i)=>[k,...t.aliases[i].split("|")].includes(label)?i:-1).filter(i=>i>=0);
        if(hits.length===1){
          if(!E.safe(text)||!E.safe(s)||code&&prev.code&&code!==prev.code)return help("Keep the same currency and use a plain nonnegative value.");
          const changed=old.slice();changed[hits[0]]=x[0];return result(t,changed,code||prev.code);
        }
        if(/^(?:what (?:if|about)|and|how about) [€£$]?\d+(?:\.\d+)?$/.test(s)){
          last=prev;return help("Which value should change? Choose "+t.fields.join(", ")+".");
        }
      }
    }
    if(x.length<2)return null;
    const words=E.tokens(s);
    const rank=E.rank(get(),words).filter(({t})=>{
      if(t.name==="Capacity")return /\b(capacity|hold|fit|carry|seat|trip|rit|per|each)\b/.test(words.join(" "))&&
        !/\b(price|pay|cost|broken|lost|damage|sell|bought|money)\b/.test(words.join(" "))&&!code;
      if(t.name==="Reading plan")return !code&&/\b(read|page|pages|book|boek|paginas)\b/.test(s)&&/\b(day|days|daily|dag|finish)\b/.test(s);
      if(t.name==="Savings")return /\b(weeks?|weekly|months?|monthly|saving|savings|saved|sparen|goal)\b/.test(s);
      return true;
    });
    if(!rank.length)return null;
    const {t,score}=rank[0];
    if(!t.verified)return help("This lesson didn’t pass its checks.");
    if(rank.length>1)return help("I see more than one task. Ask for "+rank.map(r=>r.t.name).join(" or ")+" separately.");
    if(!E.safe(text)||!E.safe(s)||/\b(not|without|minus|except|instead|double|quarter|half|less|more than|extra|twice|plus|negative|increase|decrease|dropped|fewer|million|billion|either|or)\b/.test(s))
      return clarify(t,"Use one currency, plain numbers and one scenario.");
    if(t.name==="Cash runway"&&/\b(daily|week|weekly|yearly|annually|day|year)\b/.test(s)||
       t.name==="Savings"&&(!/\b(week|weekly)\b/.test(s)||/\b(daily|monthly|month|day|year)\b/.test(s))||
       t.name==="Reading plan"&&(!/\b(day|daily|dag)\b/.test(s)||/\b(week|weekly|month|monthly)\b/.test(s)))
      return clarify(t,"Check the time units.");
    if((t.name==="Gross margin"||t.name==="Markup")&&/\b(net|tax|fees|operating|profit after|leverage|loan|broker)\b/.test(s))return help("I can only compare the selling price with unit cost here.");
    const mapped=score>0?E.bind(t,words,x):null;
    return mapped?result(t,mapped,code):clarify(t);
  }
  return {turn,get,reset,clear,save,raw};
}
