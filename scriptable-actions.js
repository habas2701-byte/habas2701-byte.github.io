// Auron Actions · private iPhone companion. Install as a separate script.
// Run directly for setup. In Shortcuts, pass a question to Run Script.
// No network client or dynamic code. iOS controls sharing and composers.
async function auronPhone(){
  const A=PhoneActions,key="auron.iphone.actions.v1";
  const get=()=>Keychain.contains(key)?JSON.parse(Keychain.get(key)):A.defaultState();
  const state=get();
  if(state.version!==1)throw Error("version");
  let baseline=JSON.stringify(state);
  const save=()=>{
    if(JSON.stringify(get())!==baseline)throw Error("changed");
    baseline=JSON.stringify(state);
    Keychain.set(key,baseline);
  };
  const select=async(title,message,items)=>{
    const view=new Alert();view.title=title;view.message=message;
    for(const text of items)view.addAction(text);
    view.addCancelAction("Cancel");
    return await view.presentAlert();
  };
  const entry=async(title,message,initial="")=>{
    const v=new Alert();v.title=title;v.message=message;
    v.addTextField("",initial);v.addAction("Continue");v.addCancelAction("Cancel");
    return await v.presentAlert()===0?A.tidy(v.textFieldValue(0)):"";
  };
  async function choose(label,source,writing=false){
    const choices=(await source()).filter(c=>!writing||c.allowsContentModifications);
    const i=await select(label,"Choose one account or skip access.",["Skip",...choices.map(x=>x.title)]);
    if(i<0)throw Error("cancel");
    return choices[i-1]?.identifier||null;
  }
  async function setup(){
    const scope=await select("Calendar","Choose what Auron may read. You can change this later.",
      ["School calendar only","School and all calendars for planning","All calendars without school","No calendars"]);
    if(scope<0)return "Cancelled.";
    const school=scope<2?await choose("School timetable",()=>Calendar.forEvents()):null;
    const agenda=scope===1||scope===2;
    const ride=school?await entry("Travel time","Minutes to get to school including a buffer. No live traffic. Leave empty to skip."):"";
    if(ride&&(!/^\d{1,3}$/.test(ride)||+ride>240))return "Travel time must be between 0 and 240 minutes. Settings unchanged.";
    const access=await select("Reminders","Read due tasks from one list?",["No","Choose a list"]);
    if(access<0)return "Cancelled.";
    const list=access===1?await choose("Reminders",()=>Calendar.forReminders()):null;
    if(!list&&!school&&!agenda&&await select("No sources","Continue with just the pickers and composers?",["Continue"])!==0)return "Settings unchanged.";
    const detail=await select("Spoken privacy","People nearby might hear a reply, even while locked. Calendar names and titles can be sensitive.",
      ["Times and counts only","Also speak titles and locations"]);
    if(detail<0)return "Cancelled.";
    const changes=await select("Allow proposals?","Reminders, calendar blocks and local alerts need an on-screen review. A chosen calendar or list may sync through its account.",
      ["Read only","Allow proposals"]);
    if(changes<0)return "Cancelled.";
    const writes=changes===1;
    const writeCalendar=agenda&&writes?await choose("Calendar for focus blocks",()=>Calendar.forEvents(),true):null;
    const coach=await select("Local learning","Store up to five short unrecognized phrases in Keychain for review? Do not dictate secrets.",
      ["No","Keep recent misses for review"]);
    if(coach<0)return "Cancelled.";
    state.prefs={school,agenda,list,writes,writeCalendar,travel:ride?+ride:null,details:detail===1,coach:coach===1};
    state.snapshots={};state.history=[];state.last=null;delete state.pending;delete state.routes;delete state.formats;
    save();return "Ready. Run the script again and choose App learning for automatic list discovery. Changing access resets that choice.";
  }
  async function learning(){
    const i=await select("App learning","All lists includes future and shared lists available to Reminders. Smart sorting compares open tasks locally. Remember also stores up to 48 words and list labels from verified saves plus action counts by text format in Keychain. Every write needs Save.",
      ["Original list only · forget learning","All lists · use live examples only","All lists · also remember verified choices","Original list · learn picker choices only"]);
    if(i<0)return "Cancelled.";
    if(i===1||i===2)await Calendar.forReminders();
    state.prefs.allLists=i===1||i===2;state.prefs.learnLists=i===2;
    state.prefs.learnPicker=i===2||i===3;
    if(i!==2)delete state.routes;
    if(!state.prefs.learnPicker)delete state.formats;
    state.last=null;delete state.pending;save();
    if(i===3)return "Picker learning enabled. Say handle this, followed by some text.";
    return i>0?"Run discover apps. For sorting, allow proposals and say smart task followed by the task.":"Extra list access and saved sorting words cleared.";
  }
  const names=["School timetable","Calendar","Reminders","Morning briefing","Departure time","Timetable changes"];
  async function learn(){
    const history=state.history.filter(x=>Date.now()-x.time<86400000);
    const idx=await select("Teach a phrase","Only read-only requests can be learned. Previous phrases will be retested.",
      ["New phrase",...history.map(x=>x.phrase+(x.guess?" → "+names[A.reads.indexOf(x.guess)]+"?":""))]);
    if(idx<0)return "Cancelled.";
    const phrase=idx===0?await entry("Your words","Try campus rundown. Leave out dates, names and private details."):history[idx-1].phrase;
    if(!phrase)return "Cancelled.";
    const n=await select("Choose the meaning",phrase,names);
    if(n<0)return "Cancelled.";
    if(!A.teach(state,phrase,A.reads[n]))return "The phrase was ambiguous, unsafe, already known or failed a replay test. No change.";
    state.history=history.filter(x=>x.phrase!==phrase);
    save();return "Saved and checked against the earlier phrases. Try it with tomorrow.";
  }
  async function menu(){
    if(!state.prefs)return setup();
    const counts=Object.entries(state.counts).map(([k,v])=>k+" "+v).join(" · ");
    const options=["Try a command","Change access","Teach or correct a phrase","Forget a phrase","Reset local companion"];
    options.splice(4,0,"Manage departure alerts");
    options.push("App learning");
    if(state.pending&&state.pending.until>Date.now())options.unshift("Review proposed change");
    const i=await select("Auron Actions",state.skills.length+" learned phrases. "+(counts||"Ready to use."),options);
    if(i<0)return "";
    if(options[i]==="Review proposed change")return execute(state.pending.request,state.pending);
    switch(options[i]){
      case "App learning":return learning();
      case "Change access":return setup();
      case "Manage departure alerts":{
        const alerts=(await Notification.allPending()).filter(x=>x.identifier==="auron.departure."+(+x.nextTriggerDate));
        if(!alerts.length)return "No pending departure alerts.";
        const j=await select("Remove departure alert?","Select one alert to cancel.",alerts.map(x=>A.stamp(x.nextTriggerDate)+" · "+A.clock(x.nextTriggerDate)));
        if(j<0)return "Cancelled.";
        const id=alerts[j].identifier;
        await Notification.removePending([id]);
        return (await Notification.allPending()).some(x=>x.identifier===id)?"Removal not verified.":"Alert removed.";
      }
      case "Try a command":return execute(await entry("Ask Auron","Try next class, my tasks or find 25 minutes."));
      case "Teach or correct a phrase":return learn();
      case "Forget a phrase":{
        if(!state.skills.length)return "No learned phrases.";
        const j=await select("Forget a phrase","Choose the lesson to remove.",state.skills.map(a=>a.phrase));
        if(j<0)return "Cancelled.";
        state.skills.splice(j,1);save();return "Lesson removed.";
      }
      case "Reset local companion":
        if(await select("Reset Auron Actions?","Forget preferences, history, lessons and receipts. Existing events, reminders and notifications remain.",["Reset"])!==0)return "Cancelled.";
        Keychain.remove(key);return "Companion data cleared. Manage iOS permissions separately in Settings.";
    }
  }
  async function source(id,reminder=false){
    const rows=reminder?await Calendar.forReminders():await Calendar.forEvents();
    const picked=rows.find(c=>c.identifier===id);
    if(!picked)throw Error(reminder?"list":"agenda");
    return picked;
  }
  const io={
    now:()=>new Date(),
    async events(from,to,only){
      const calendars=only?[await source(only)]:await Calendar.forEvents();
      if(!calendars.length)throw Error("agenda");
      return (await CalendarEvent.between(new Date(from),new Date(to),calendars)).map(e=>({
        id:e.identifier,title:e.title,start:+e.startDate,end:+e.endDate,location:e.location,
        allDay:e.isAllDay,availability:e.availability
      }));
    },
    async reminders(list){
      const picked=await source(list,true);
      return (await Reminder.allIncomplete([picked])).map(r=>({id:r.identifier,title:r.title,due:r.dueDate?+r.dueDate:null,timed:r.dueDateIncludesTime}));
    },
    async exists(p){
      if(p.type==="alert"){
        const id="auron.departure."+p.start;
        return (await Notification.allPending()).find(n=>n.identifier===id&&+n.nextTriggerDate===p.start)?.identifier||null;
      }
      const cal=await source(p.list,p.type==="reminder");
      if(!cal.allowsContentModifications)throw Error("readonly");
      if(p.type==="reminder"){
        const rows=await Reminder.incompleteDueBetween(new Date(p.start-60000),new Date(p.start+60000),[cal]);
        return rows.find(r=>r.title===p.title&&+r.dueDate===p.start)?.identifier||null;
      }
      const rows=await CalendarEvent.between(new Date(p.start-60000),new Date(p.end+60000),[cal]);
      return rows.find(r=>r.title===p.title&&+r.startDate===p.start&&+r.endDate===p.end)?.identifier||null;
    },
    async createOnce(identity,p,repeat){
      const alarm=p.type==="alert";
      const dest=alarm?null:await source(p.list,p.type==="reminder");
      const stored=get();
      if((!alarm&&!dest.allowsContentModifications)||JSON.stringify(stored.prefs)!==JSON.stringify(state.prefs))throw Error("changed");
      if(stored.attempts.some(r=>r.key===identity&&r.time>Date.now()-86400000))return null;
      const item=alarm?new Notification():p.type==="reminder"?new Reminder():new CalendarEvent();
      if(!alarm)item.calendar=dest;
      item.title=p.title;
      if(alarm){
        item.identifier="auron.departure."+p.start;item.body="Auron";item.sound="default";
        item.setTriggerDate(new Date(p.start));
      }else if(p.type==="reminder"){item.dueDateIncludesTime=true;item.dueDate=new Date(p.start);}
      else{item.startDate=new Date(p.start);item.endDate=new Date(p.end);}
      const ticket={key:identity,repeat,time:Date.now(),nonce:UUID.string()};
      state.attempts=[ticket,...stored.attempts.filter(x=>x.time>Date.now()-86400000)].slice(0,30);
      delete state.pending;save();
      if(get().attempts[0].nonce!==ticket.nonce)return null;
      try{
        if(alarm)await item.schedule();else await item.save();
        const id=await io.exists(p);
        if(!id||item.identifier&&item.identifier!==id)return null;
        if(JSON.stringify(get())===baseline){ticket.id=id;save();}
        return id;
      }catch{return null;}
    }
  };
  /* APP_SKILLS */
  async function execute(request,pending=null){
    if(!request||typeof request!=="string"||request.length>320)return "Try next class, my reminders or morning briefing.";
    const parsed=A.parse(request,new Date(),state);
    const app=!parsed&&!pending&&AppSkills.parse(request);
    if(app){
      if(state.last){state.last=null;save();}
      return app.type==="organize"?receiveText([app.body]):useApps(app);
    }
    if(parsed?.kind==="bridge")return parsed.prompt;
    if(!state.prefs)return "Run Auron Actions in Scriptable to choose your permissions first.";
    function count(label){state.counts[label]=Math.min(99999,(state.counts[label]||0)+1);}
    if(!parsed){
      const phrase=A.norm(request);
      state.last=null;
      if(state.prefs.coach&&/^[a-zÀ-ž ]{4,46}$/i.test(phrase)&&!/\b(password|passcode|secret|pin|private|address|token|key|wachtwoord|code|stop|cancel|annuleer)\b/i.test(phrase)){
        state.history=[{phrase,time:Date.now()},...state.history.filter(x=>x.phrase!==phrase&&Date.now()-x.time<86400000)].slice(0,5);
      }
      count("unrecognized");save();
      return "No action taken. Try next class, my reminders or morning briefing.";
    }
    io.confirm=async p=>{
      if(pending&&(pending.until<Date.now()||pending.plan!==JSON.stringify(p)))throw Error("changed");
      const dest=p.type==="alert"?{title:"Scriptable · one-time notification"}:await source(p.list,p.type==="reminder");
      const line=p.title+"\n"+dest.title+"\n"+A.stamp(p.start)+" · "+A.clock(p.start)+(p.end?" – "+A.clock(p.end):"");
      let answer;
      try{
        answer=await select(p.type==="alert"?"Schedule alert?":p.type==="block"?"Add focus block?":"Add reminder?",line,["Save"]);
      }catch{
        state.pending={request,plan:JSON.stringify(p),until:Date.now()+120000};save();
        throw Error("approval");
      }
      if(pending){delete state.pending;save();}
      return answer===0;
    };
    const result=await A.run(request,state,io);
    const miss=state.history[0];
    if(miss&&!miss.guess&&Date.now()-miss.time<90000&&A.reads.slice(0,6).includes(parsed.kind)){
      // Only propose a repair after a successful rephrasing and replay.
      // Naming a capability never authorizes or installs it.
      const sandbox={skills:state.skills.slice()};
      if(A.teach(sandbox,miss.phrase,parsed.kind))miss.guess=parsed.kind;
    }
    if(!A.reads.includes(parsed.kind))state.last=null;
    count(parsed.kind);if(state.pending?.until<Date.now())delete state.pending;
    if(JSON.stringify(get())===baseline)save();
    return result;
  }
  let output;
  const shared=config.runsInActionExtension&&args.shortcutParameter==null;
  const direct=config.runsInApp&&args.shortcutParameter==null&&!shared;
  try{
    output=shared?await receiveText():direct?await menu():await execute(args.shortcutParameter);
  }catch(e){
    output=({cancel:"Cancelled. Nothing saved.",list:"Choose an available Reminders list and allow access in iOS.",
      school:"Select a school calendar in Auron Actions first.",agenda:"Enable Calendar access and select the correct calendars in Auron Actions.",
      screen:"Unlock your phone. Run Auron Actions in Scriptable and choose Try a command.",
      changed:"The proposal changed. Ask again for a new preview.",readonly:"That calendar or list is read only.",
      approval:"No change made. Run Auron Actions in Scriptable within two minutes to review the request."})[e.message]||
      "I couldn’t access that data. Check your iPhone permissions and try while unlocked.";
  }
  if((shared||direct)&&output)await select("Auron Actions",output,["Done"]);
  return output||"Cancelled.";
}
let auronResult;
try{auronResult=await auronPhone();}catch{auronResult="Auron Actions could not finish. Check your permissions and verify any pending change.";}
Script.setShortcutOutput(auronResult);
Script.complete();
