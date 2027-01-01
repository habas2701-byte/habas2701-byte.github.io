/* A bounded, local iPhone action engine. Only the two write intents can
   reach the native adapter. Calendar fields and learned phrases are data. */
const PhoneActions=(()=>{
  "use strict";
  const minute=60000,dayName=["sunday","monday","tuesday","wednesday","thursday","friday","saturday"];
  const nlDays=["zondag","maandag","dinsdag","woensdag","donderdag","vrijdag","zaterdag"];
  const reads=["school","agenda","tasks","brief","leave","changes","gap"];
  // Optional Apple Shortcuts branches compare *exactly* to these prompts.
  // Never run arbitrary shortcut names, titles or text supplied by a caller.
  const bridges=[
    [/^(?:start (?:a )?(?:25|twenty five|twenty-five)[ -]minute timer|focus timer|start (?:een )?timer van 25 minuten)$/,"Start a 25-minute timer?"],
    [/^(?:pause (?:my )?music|pause playback|pauzeer (?:mijn )?muziek)$/,"Pause playback?"],
    [/^(?:resume (?:my )?music|resume playback|hervat (?:mijn )?muziek)$/,"Resume playback?"],
    [/^(?:weather here|local weather|what(?:'s| is) the weather|het weer)$/,"Check local weather?"]
  ];
  const tidy=s=>String(s||"").replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g," ").replace(/\s+/g," ").trim();
  const norm=s=>tidy(s).toLowerCase().replace(/’/g,"'").replace(/[.!?]+$/,"")
    .replace(/^(?:(?:hey|hi|hé|ok|okay) )?(?:auron|aaron|orion)[, ]+/,"")
    .replace(/^(?:(?:please|can you|could you|would you|kun je|kan je|wil je|uh|um)[ ,]+)+/,"")
    .replace(/,? (?:please|for me|voor mij|alsjeblieft|alstublieft)$/,"");
  const lang=q=>/\b(?:mijn|ik|het|hoe|wat|les|lessen|rooster|schoolrooster|morgen|vandaag|moet|herinner|herinneringen|minuten|vertrekken|overmorgen|dagstart|planning|veranderd|wanneer|studietijd)\b/.test(q)||nlDays.some(x=>q.includes(x));
  const pad=n=>String(n).padStart(2,"0");
  const stamp=t=>{const d=new Date(t);return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join("-");};
  const clock=t=>{const d=new Date(t);return pad(d.getHours())+":"+pad(d.getMinutes());};
  const at=(d,h,m=0)=>+new Date(d.getFullYear(),d.getMonth(),d.getDate(),h,m);
  const numberWords={five:5,ten:10,fifteen:15,twenty:20,"twenty five":25,thirty:30,forty:40,"forty five":45,sixty:60,ninety:90,
    vijf:5,tien:10,vijftien:15,twintig:20,vijfentwintig:25,dertig:30,vijfenveertig:45,zestig:60};
  const amount=s=>Number(numberWords[s.replace(/-/g," ")])||(/^\d{1,3}$/.test(s)?+s:0);
  const safePhrase=q=>/^[a-zÀ-ž][a-zÀ-ž ']{3,54}$/i.test(q)&&!/\b(?:approve|save|create|add|book|set|cancel|forget|delete|send|run|call|buy|pay|remind|herinner|verwijder|maak|stuur|betaal|plan|block|and|then|en|not|never|niet|geen|don't|stop|today|tomorrow|vandaag|morgen)\b/.test(q);
  const signature=q=>q.replace(/^(?:show me|tell me|give me|what is|what's|read|toon|geef me|wat is) /,"")
    .replace(/^(?:the |my |mijn |de |het )/,"").replace(/\s+/g," ");
  function parse(raw,now=new Date(),state={},useSkills=true){
    if(typeof raw!=="string"||raw.length>320)return null;
    let q=norm(raw);
    q=q.replace(/^(remind me) (today|tomorrow) at ((?:[01]?\d|2[0-3])(?::[0-5]\d)?(?: ?[ap]m)?) to (.+)$/,"$1 to $4 at $3 $2")
      .replace(/^(remind me to .+) (today|tomorrow) at (.+)$/,"$1 at $3 $2")
      .replace(/^(?:read out |read me |show |check |give me )(?=(?:my |the |mijn )?(?:reminders|calendar|agenda|school|tasks|rooster|schedule))/,"")
      .replace(/^what(?:'s| is) on my calendar/,"calendar")
      .replace(/^what(?:'s| is) on my schedule/,"schedule")
      .replace(/^when do (?:my classes|my lessons) start/,"first class")
      .replace(/^what time do i (?:start school|have to be at school)/,"first class")
      .replace(/^what time does my first class start/,"first class")
      .replace(/^(?:what is|what's) my (?:school )?rooster/,"school timetable")
      .replace(/^hoe laat moet ik (?:op|naar) school/,"eerste les")
      .replace(/^what(?:'s| is) my first class/,"first class")
      .replace(/^hoe laat begint mijn eerste les/,"eerste les")
      .replace(/^wat staat (?:er )?op mijn (?:school)?rooster/,"schoolrooster")
      .replace(/^hoe laat moet ik vertrekken/,"wanneer moet ik vertrekken")
      .replace(/^what(?:'s| is) on my (?:school )?timetable/,"timetable")
      .replace(/^give me a reminder /,"remind me ")
      .replace(/^wat is mijn school rooster/,"schoolrooster");
    if(!q||/\b(?:don't|do not|not|never|niet|geen|stop|cancel|annuleer)\b/.test(q))return null;
    for(const [pattern,prompt] of bridges)if(pattern.test(q))return {kind:"bridge",prompt};
    let s=q,nl=lang(q),offset=0;
    const suffix=s.match(/(?:^| )(today|tomorrow|day after tomorrow|overmorgen|vandaag|morgen|sunday|monday|tuesday|wednesday|thursday|friday|saturday|zondag|maandag|dinsdag|woensdag|donderdag|vrijdag|zaterdag)$/);
    if(suffix){
      const name=suffix[1],idx=Math.max(dayName.indexOf(name),nlDays.indexOf(name));
      offset=idx>=0?(idx-now.getDay()+7)%7:/^(?:morgen|tomorrow)$/.test(name)?1:/^(?:overmorgen|day after tomorrow)$/.test(name)?2:0;
      s=s.slice(0,-suffix[0].length);
    }
    const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+offset);
    const cmd=(kind,extra={})=>({kind,nl,day:stamp(date),from:+date,to:at(date,24),single:/\b(first|next|volgende|eerste)\b/.test(s),...extra});
    const last=state.last;
    if(suffix&&/^(?:what about|and|how about|en|hoe zit het met)?$/.test(s)&&last&&reads.includes(last.kind)&&+now>=last.time&&+now-last.time<15*minute)
      return cmd(last.kind,{minutes:last.minutes,single:last.single});
    const core=signature(s).replace(/^(?:when is|when's|when do i have|what time is|what are|what's on|what is on|wanneer heb ik|hoe laat is|hoe laat heb ik|wat staat er in) (?:my |mijn |de )?/,"");
    if(/^(?:(?:first |next |eerste |volgende )?(?:classes|class|lesson|lessons|school|les|lessen)|school (?:timetable|schedule|rooster|calendar)|schoolrooster|rooster|timetable|what time does school start|when does school start|hoe laat begint school|wanneer begint school)$/.test(core))return cmd("school");
    if(/^(?:calendar|schedule|agenda|planning|next event|next appointment|appointments|afspraken|what do i have on|what's next)$/.test(core))return cmd("agenda");
    if(/^(?:reminders|tasks|deadlines|what is due|what's due|what do i need to do|herinneringen|taken|wat moet ik doen)$/.test(core)||/^(?:what is|what's) due$/.test(s))return cmd("tasks");
    if(/^(?:briefing|brief me|morning brief(?:ing)?|day plan|plan my day|dagstart|plan mijn dag|school briefing)$/.test(core))return cmd("brief");
    if(/^(?:what changed(?: in (?:my )?(?:timetable|schedule))?|schedule changes|wat is er veranderd|roosterwijzigingen)$/.test(s))return cmd("changes");
    if(/^(?:when (?:should|must|do) i leave(?: for school)?|what time should i leave|when to leave|wanneer moet ik vertrekken|hoe laat moet ik weg)$/.test(core))return cmd("leave");
    if(/^(?:departure alert|alert me when (?:it's time|i need) to leave|remind me when to leave|vertrekmelding|waarschuw me als ik moet vertrekken)$/.test(s))return cmd("alert");
    let m=s.match(/^(find|plan|book|block|zoek|reserveer) (?:me )?(?:a )?([a-z0-9 -]{1,14}?)[ -]?(?:minutes?|minuten)(?: (?:of |for |to )?(?:focus|study|study time|free time|focus block|studietijd|studeren))?$/);
    if(m&&amount(m[2])>=5&&amount(m[2])<=180)return cmd(/^(?:book|block|reserveer)$/.test(m[1])?"block":"gap",{minutes:amount(m[2])});
    m=s.match(/^(?:remind me|herinner me|herinner mij) ([a-z0-9 -]{1,14}) (?:minutes?|minuten) (?:before|voor)(?: (?:my |the |mijn |de )?(?:first class|next class|school|class|it|that|les|eerste les|die les))?$/);
    if(m&&amount(m[1])&&amount(m[1])<=180){
      const reference=/(?:it|that|die les|before|voor)$/.test(s);
      return suffix&&reference?null:cmd("before",{minutes:amount(m[1]),reference});
    }
    m=s.match(/^(?:remind me (?:to )?|herinner (?:me|mij) (?:om )?)(.{1,78}?) (?:at|om) ([01]?\d|2[0-3])(?::([0-5]\d))? *(am|pm|uur)?$/);
    if(m&&!/\b(?:and then|then|tomorrow|today|morgen|vandaag)\b/.test(m[1])){
      let h=+m[2],min=+(m[3]||0);
      if(m[4]==="am"||m[4]==="pm"){
        if(h<1||h>12)return null;
        h=h%12+(m[4]==="pm"?12:0);
      }else if(!m[3]&&!m[4]&&h>=1&&h<=12)return null;
      const due=at(date,h,min);
      if(clock(due)!==pad(h)+":"+pad(min))return null;
      return cmd("remind",{title:m[1],due});
    }
    if(useSkills&&safePhrase(s)){
      const matches=(state.skills||[]).filter(a=>reads.includes(a.kind)&&a.kind!=="gap"&&safePhrase(a.phrase)&&signature(a.phrase)===signature(s));
      if(matches.length===1)return cmd(matches[0].kind,{learned:true});
    }
    return null;
  }
  // Learn only read-only paraphrases. Replay the previous vocabulary, then
  // withhold variants with a different lead-in and a different day.
  function teach(state,text,kind,now=new Date()){
    const phrase=norm(text),old=state.skills||[];
    if(!safePhrase(phrase)||!reads.includes(kind)||kind==="gap"||old.length>=24||!signature(phrase)||parse(phrase,now,state))return false;
    const draft={...state,skills:[...old,{phrase,kind}]};
    for(const entry of draft.skills){
      for(const form of [entry.phrase,"please show me "+signature(entry.phrase),"tell me my "+signature(entry.phrase)+" tomorrow"]){
        const result=parse(form,now,draft);
        if(result?.kind!==entry.kind||!result.learned)return false;
      }
    }
    state.skills=draft.skills;return true;
  }
  function windowFor(from,minutes,events,now){
    const d=new Date(from),end=at(d,21);
    let cursor=Math.max(at(d,8),Math.ceil(+now/(5*minute))*5*minute);
    const busy=events.filter(e=>e.availability!=="free"&&e.end>cursor&&e.start<end).sort((a,b)=>a.start-b.start);
    for(const e of busy){
      if(cursor+minutes*minute<=e.start)break;
      cursor=Math.max(cursor,e.end);
    }
    return cursor+minutes*minute<=end?{start:cursor,end:cursor+minutes*minute}:null;
  }
  const compact=events=>events.map(e=>[e.id,e.start,e.end,e.location||"",e.title]);
  function mark(row){
    let n=0;for(const c of JSON.stringify(row))n=(Math.imul(n,31)+c.charCodeAt(0))>>>0;return n;
  }
  const identity=e=>[e.id,e.start,e.end,mark([e.location||"",e.title])];
  function schoolDelta(previous,current,nl){
    if(!previous)return nl?"Eerste controle voor deze dag.":"First check for this day.";
    const counts=new Map();
    for(const row of previous)counts.set(JSON.stringify(row),(counts.get(JSON.stringify(row))||0)+1);
    let added=0;
    for(const row of current){
      const k=JSON.stringify(row);
      if(counts.get(k))counts.set(k,counts.get(k)-1);else added++;
    }
    const removed=[...counts.values()].reduce((a,b)=>a+b,0);
    if(!added&&!removed)return nl?"Geen roosterwijzigingen.":"No timetable changes.";
    return nl?"Rooster gewijzigd. Controleer de nieuwe tijden.":"Timetable changed. Check the latest times.";
  }
  const defaultState=()=>({version:1,skills:[],snapshots:{},counts:{},history:[],attempts:[],last:null});
  const say=(nl,en,dutch)=>nl?dutch:en;
  async function run(raw,state,io){
    const now=io.now(),q=parse(raw,now,state),prefs=state.prefs;
    if(!q)return say(lang(norm(raw)),"Try “next class”, “my reminders” or “find thirty minutes”. No action taken.","Probeer “mijn rooster”, “mijn taken” of “zoek dertig minuten”. Niets uitgevoerd.");
    if(q.kind==="bridge")return q.prompt;
    if(!prefs)return "Run Auron Actions in Scriptable once to choose your permissions.";
    const {kind,nl,day,from,to}=q,word=(a,b)=>say(nl,a,b);
    const events=async school=>{
      if(school&&!prefs.school)throw Error("school");
      if(!school&&!prefs.agenda)throw Error("agenda");
      return (await io.events(from,to,school?prefs.school:null)).filter(e=>e.end>from&&e.start<to).sort((a,b)=>a.start-b.start);
    };
    const tasks=async()=>{
      if(!prefs.list)throw Error("list");
      return (await io.reminders(prefs.list)).filter(r=>r.due&&r.due<to&&(r.due>=from||stamp(now)===day)).sort((a,b)=>a.due-b.due);
    };
    const speakTitle=(e,fallback)=>prefs.details?tidy(e.title).slice(0,55)||fallback:fallback;
    function remember(e){
      state.last={kind,time:+now,day,from,to,minutes:q.minutes,single:q.single,ref:e&&identity(e)};
    }
    const summary=(r)=>{
      if(!r.length)return word("Nothing due on this list.","Geen openstaande taken voor deze dag.");
      const late=r.filter(x=>x.timed?x.due<+now:stamp(x.due)<stamp(now)).length;
      return word(r.length+" due, "+late+" overdue. ",r.length+" taken, "+late+" te laat. ")+
        (prefs.details?word("First, ","Eerst, ")+speakTitle(r[0],"")+". ":"")+
        (r[0].timed?clock(r[0].due)+".":"");
    };
    if(kind==="tasks"){const r=await tasks();remember();return summary(r);}
    if(kind==="gap"||kind==="block"){
      const a=await events(false),w=windowFor(from,q.minutes,a,now);
      if(!w)return word("No clear slot between 8 and 21.","Geen vrije ruimte tussen 8 en 21 uur.");
      if(kind==="gap"){
        remember();return word("Free from ","Vrij van ")+clock(w.start)+word(" to "," tot ")+clock(w.end)+".";
      }
      return write({type:"block",title:word("Focus time","Focustijd"),...w},async()=>{
        const slot=windowFor(from,q.minutes,await events(false),io.now());
        return slot?.start===w.start;
      });
    }
    if(kind==="remind")return write({type:"reminder",title:q.title,start:q.due});
    let target=q;
    if(kind==="before"&&q.reference){
      const prior=state.last;
      if(!prior?.ref||!["school","brief","leave","agenda","changes"].includes(prior.kind)||+now<prior.time||+now-prior.time>15*minute)
        return word("Ask for your next class or appointment first.","Vraag eerst naar je volgende les of afspraak.");
      target=prior;
    }
    const school=target.kind!=="agenda"&&(target.kind!=="brief"||!!prefs.school);
    const load=()=>io.events(target.from,target.to,school?prefs.school:null);
    if(school&&!prefs.school)throw Error("school");
    if(!school&&!prefs.agenda)throw Error("agenda");
    const schedule=(await load()).filter(e=>e.start>=target.from&&e.start<target.to&&!e.allDay).sort((a,b)=>a.start-b.start);
    const upcoming=schedule.filter(e=>e.start>+now);
    const first=upcoming[0],ambiguous=first&&upcoming[1]?.start===first.start;
    if(kind==="before"||kind==="alert"){
      if(kind==="alert"&&prefs.travel==null)return word("Set travel time in Scriptable.","Stel je reistijd in.");
      if(!first||ambiguous||target!==q&&JSON.stringify(target.ref)!==JSON.stringify(identity(first)))
        return word("The event changed or is unclear. Ask for the schedule again.","De afspraak is gewijzigd of onduidelijk. Vraag opnieuw naar het rooster.");
      return write(kind==="alert"?{type:"alert",title:word("Time to leave","Tijd om te vertrekken"),start:first.start-prefs.travel*minute}:
        {type:"reminder",title:word("Get ready for ","Klaarmaken voor ")+tidy(first.title).slice(0,60),
        start:first.start-q.minutes*minute},async()=>{
          const next=(await load()).filter(e=>!e.allDay&&e.start>+io.now()&&e.start<target.to).sort((a,b)=>a.start-b.start);
          return next[1]?.start!==first.start&&JSON.stringify(compact([first]))===JSON.stringify(compact(next.slice(0,1)));
        });
    }
    remember(ambiguous?null:first);
    const parts=[];
    if(school){
      const record=compact(schedule);
      // Keep short local fingerprints instead of titles and locations.
      const marks=record.map(mark);
      const delta=schoolDelta(state.snapshots[day],marks,nl);
      if(/changed|gewijzigd/.test(delta)||kind==="changes")parts.push(delta);
      state.snapshots[day]=marks;
      for(const d of Object.keys(state.snapshots))if(d<stamp(now))delete state.snapshots[d];
    }
    if(!first)parts.push(word("No more timed events starting that day.","Geen nieuwe afspraken met een begintijd die dag."));
    else{
      if(ambiguous)parts.push(word("Two events start together.","Twee afspraken beginnen tegelijk."));
      const fallback=school?word("Class","Les"):word("Event","Afspraak");
      const longList=!q.single&&(kind==="school"||kind==="agenda");
      for(const e of upcoming.slice(0,longList?3:1)){
        parts.push(speakTitle(e,fallback)+word(" at "," om ")+clock(e.start)+(prefs.details&&e.location?", "+tidy(e.location).slice(0,45):"")+".");
      }
      if(upcoming.length>3&&longList)parts.push(word((upcoming.length-3)+" more.",(upcoming.length-3)+" andere."));
      if(school&&prefs.travel!=null){
        const depart=first.start-prefs.travel*minute;
        parts.push(depart<=+now?word("Leave now. You may be late.","Vertrek nu. Je bent mogelijk te laat."):
          word("Leave at ","Vertrek om ")+(stamp(depart)!==day?stamp(depart)+" ":"")+clock(depart)+".");
      }else if(kind==="leave")parts.push(word("Set travel time in Scriptable.","Stel je reistijd in."));
      if(upcoming.slice(1).some((e,i)=>e.start<upcoming[i].end))parts.push(word("Some events overlap.","Afspraken overlappen."));
    }
    if(kind==="brief"&&prefs.list){
      try{parts.push(summary(await tasks()));}catch{parts.push(word("Reminders unavailable.","Taken niet beschikbaar."));}
    }
    return parts.join(" ");
    async function write(plan,stillValid=async()=>true){
      if(!prefs.writes)return word("Changes are off. Enable them in Auron Actions.","Wijzigingen staan uit.");
      const list=plan.type==="alert"?"Scriptable":plan.type==="block"?prefs.writeCalendar:prefs.list;
      if(!list)throw Error(plan.type==="block"?"agenda":"list");
      const tooSoon=()=>plan.start<=+io.now();
      if(tooSoon())return word("That time has passed. Nothing saved.","Dat tijdstip is voorbij. Niets opgeslagen.");
      const key=JSON.stringify([plan.type,list,plan.title,plan.start,plan.end]);
      if(plan.type==="block"&&state.attempts.some(r=>r.repeat===day+"-"+q.minutes&&r.time>+now-120000))
        return word("Recently submitted. Check Calendar first.","Al aangevraagd. Controleer je agenda.");
      if(state.attempts.some(r=>r.key===key&&r.time>+now-86400000))
        return word("Already submitted. Check the app before retrying.","Al aangevraagd. Controleer de app.");
      const proposal={...plan,list};
      if(await io.exists(proposal))return word("Already on your list or calendar.","Staat al in je lijst of agenda.");
      if(!await io.confirm(proposal))return word("Cancelled. Nothing saved.","Geannuleerd. Niets opgeslagen.");
      if(+io.now()-now>120000||tooSoon()||!await stillValid()||await io.exists(proposal))
        return word("The plan changed or expired. Nothing saved.","Het plan is gewijzigd of verlopen. Niets opgeslagen.");
      const receipt=await io.createOnce(key,proposal,plan.type==="block"?day+"-"+q.minutes:null);
      if(!receipt)return word("I couldn’t verify the save. Check the app before trying again.","Opslaan niet bevestigd. Controleer de app.");
      if(plan.type==="alert")return word("Departure alert scheduled for ","Vertrekmelding gepland om ")+clock(plan.start)+word(". Check again if your timetable changes.",". Controleer opnieuw als je rooster verandert.");
      return word("Verified in ","Bevestigd in ")+(plan.type==="block"?"Calendar":"Reminders")+word(" for "," om ")+clock(plan.start)+".";
    }
  }
  return {parse,teach,windowFor,run,defaultState,reads,stamp,clock,norm,tidy};
})();
