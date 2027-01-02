// Auron • iPhone companion 1.0 • Run with Scriptable in Apple Shortcuts.
// Input: dictated English text, or no parameter for a short device briefing.
// Output: plain text for Speak Text. No account, storage or network calls.
(()=>{
"use strict";
/* LOCAL_RULES */
const intents=makeOrbTasks({Core});
const now=new Date();
const clock=t=>t.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"});
const date=()=>now.toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric"});
function power(){
  try{
    const v=Device.batteryLevel();
    if(Number.isFinite(v)&&v>=0&&v<=1)return "Battery at "+Math.round(v*100)+" percent.";
  }catch{}
  return "";
}
const briefing=()=>("It’s "+date()+", "+clock(now)+". "+power()).trim();
const privacy="Unlock your iPhone and open Auron for private records. This shortcut can only use what you tell me now.";
const action="I haven’t taken any action. Open Auron to review that request.";
const help="Try asking me to plan 25 minutes, explain compound interest or work out 15 percent of 80.";
function focus(minutes,study){
  if(!Number.isInteger(minutes)||minutes<5||minutes>480)return "How much time do you have? Try a block between 5 minutes and 8 hours.";
  const prep=Math.max(1,Math.min(5,Math.round(minutes*.10)));
  const review=Math.max(1,Math.min(10,Math.round(minutes*.15)));
  const work=minutes-prep-review;
  const duration=n=>n+(n===1?" minute":" minutes");
  const stop=clock(new Date(+now+minutes*60000));
  const middle=work>45?" in short rounds with breaks":"";
  return (study?"Pick one question":"Choose one result")+" in "+duration(prep)+". "+
    (study?"Practice from memory for ":"Focus on it for ")+duration(work)+middle+". Use the last "+duration(review)+
    (study?" to check mistakes.":" to review progress.")+" Finish at "+stop+".";
}
function reply(raw){
  if(raw==null||raw==="")return briefing();
  if(typeof raw!=="string"||raw.length>480)return "Please ask one short question in English.";
  const q=SpokenRequest.clean(raw.replace(/(\d)\s*[×x]\s*(?=\d)/g,"$1 times ")).replace(/([€$£])\s+/g,"$1");
  if(!q||/^(hello|hi|hey|you there|are you there|good evening|good afternoon)$/.test(q))return "I’m here. "+briefing();
  if(SpokenRequest.stop(q))return "Okay. I’ll stop here.";
  if(SpokenRequest.risky(q)||/\b(remind me|set (?:a |an )?(?:timer|alarm|reminder)|add (?:to|a)|save this|text my|make a call)\b/.test(q))return action;
  if(/^(?:help|what can you do|give me an example)$/.test(q))return help;
  if(/^(?:battery|battery level|check (?:my )?battery|how much battery (?:do i have|is left)|what(?:'s| is) (?:my |the )?battery(?: (?:level|percentage))?)$/.test(q))return power()||"The battery reading is unavailable.";
  if(/^(?:date|what(?:'s| is) (?:the |today's )?date(?: today)?|what (?:day|date) is (?:it|today)(?: today)?)$/.test(q))return "Today is "+date()+".";
  if(/\b(?:my |our )(?:calendar|schedule|agenda|accounts?|notes?|records?|expenses?|balance|messages?|contacts?|appointments?)\b/.test(q))return privacy;
  const kind=Foundation329.question(q);
  if(kind==="time")return "It’s "+clock(now)+".";
  if(kind==="date")return "Today is "+date()+".";
  if(kind==="listening")return "Yes, I can hear you.";
  if(kind==="period")return "It's "+clock(now)+".";
  const plain=Foundation329.solve(q);
  if(plain)return plain.answer;
  const calc=Quantities.solve(q,{});
  if(calc)return calc.answer;
  const explanation=concept(q,{});
  if(explanation)return explanation.answer;
  const study=q.match(/^(?:help me |i want to |i need to |plan (?:a )?)?(?:study|revise) (?:.+? )?(?:for )?(\d+) (hours?|minutes?)(?: study session)?$/);
  if(study)return focus(+study[1]*(study[2][0]==="h"?60:1),true);
  const t=SpokenRequest.task(q,intents,null);
  if(!t)return "I can’t answer that from the shortcut. "+help;
  switch(t.kind){
    case "brief":return briefing();
    case "time":return "It’s "+clock(now)+".";
    case "day":return focus(t.minutes??25,false);
    case "study":return focus(t.minutes??25,true);
    case "sale":{
      const s=t.sale,amount=n=>Core.amount(n,s.code);
      const even=s.even===null?" Extra sales won’t cover fixed costs.":s.even?" Break-even is "+s.even+(s.even===1?" sale.":" sales."):"";
      return "At "+s.units+" sold, estimated "+(s.net<0?"loss":"profit")+" is "+amount(Math.abs(s.net))+
        " before tax, using only the costs you gave me."+even;
    }
    case "launch":{
      const trial=launch(t.topic||"your offer","",0,"EUR",30);
      return trial.steps.map(s=>s.label.replace(" · ",", ")).join(" ");
    }
    case "hunt":return "Pick one audience"+(t.topic?" in "+t.topic:"")+". Find three repeated complaints about a product they pay for. Test one fix with a paying customer before you invest.";
    case "research":return "I can’t search online from this shortcut. Open Auron to review a search.";
    default:return privacy;
  }
}
let answer;
try{answer=reply(args.shortcutParameter);}
catch{answer="Please try again with a shorter question. For money, use one currency and up to two decimals.";}
Script.setShortcutOutput(answer);
Script.complete();
})();
