/* This adapter runs inside auronPhone. iOS presents every share destination
   and composer. No inferred phrase, title or app can provide instructions. */
async function useApps(cmd){
  const S=AppSkills,p=state.prefs;
  const cancelled="Cancelled. Nothing submitted.";
  const noUI="This action needs an unlocked screen. Run Auron Actions in Scriptable and choose Try a command.";
  const fresh=()=>{if(JSON.stringify(get())!==baseline)throw Error("changed");};
  const consent=async(title,note,options)=>{
    let choice;
    try{choice=await select(title,note,options);}catch{throw Error("screen");}
    fresh();
    return choice;
  };
  if(cmd.type==="help")return "Include the text after your command. Try smart task, buy apples.";
  if(["mail","message","photo","share","export"].includes(cmd.type)){
    const label={mail:"Draft an email",message:"Draft a message",photo:"Choose a photo to share",share:"Share text",export:"Export a text file"}[cmd.type];
    const review=(cmd.body||"Choose a photo yourself. Check it before sharing.")+
      (cmd.app?"\nSelect "+cmd.app+" yourself if available.":"");
    if(await consent(label,review+"\n\nChoose the destination in iOS. Check it before continuing.",["Continue"])!==0)return cancelled;
    try{
      if(cmd.type==="mail"||cmd.type==="message"){
        const draft=cmd.type==="mail"?new Mail():new Message();
        draft.body=cmd.body;
        if(cmd.type==="mail")draft.isBodyHTML=false;
        // Scriptable's send method presents Apple's editable composer.
        // Leave recipients blank. Only the person in the composer can send.
        await draft.send();
        return "Composer closed. Delivery is unverified.";
      }
      if(cmd.type==="export"){
        const paths=await DocumentPicker.exportString(cmd.body,"Auron-"+Date.now()+".txt");
        return paths?.length?"The Files picker returned a destination. Check Files for the saved text.":"No export confirmed.";
      }
      const payload=cmd.type==="photo"?await Photos.fromLibrary():cmd.body;
      if(!payload)return cancelled;
      await ShareSheet.present([payload]);
      return "Share sheet closed. Check the destination for completion.";
    }catch{return "No result confirmed. Check the destination before retrying. "+noUI;}
  }
  if(!p)return "Run Auron Actions in Scriptable first.";
  const wantCal=["events","digest","discover"].includes(cmd.type);
  const wantLists=cmd.type!=="events";
  const calendars=wantCal&&(p.agenda||p.school)?(await Calendar.forEvents()).filter(x=>p.agenda||x.identifier===p.school):[];
  const lists=wantLists&&(p.allLists||p.list)?(await Calendar.forReminders()).filter(x=>p.allLists||x.identifier===p.list):[];
  const label=x=>S.clean(x.title).slice(0,55);
  const unique=(list,rows)=>rows.filter(r=>S.key(r.title)===S.key(list.title)).length===1;
  function describe(items){
    return items.length+(p.details&&items.length?" ("+items.slice(0,5).map(label).join(", ")+(items.length>5?", and more":"")+")":"");
  }
  if(cmd.type==="discover"){
    const results="Calendars available here, "+describe(calendars)+". Reminder lists, "+describe(lists)+".";
    return results+(p.allLists?"":" Choose App learning in Scriptable to include all lists.")+" Try smart briefing or share text.";
  }
  const now=new Date(),date=new Date(now.getFullYear(),now.getMonth(),now.getDate()+Number(["tomorrow","morgen"].includes(cmd.day)));
  const end=new Date(date.getFullYear(),date.getMonth(),date.getDate()+1);
  if(cmd.type==="events"){
    const found=S.match(cmd.name,calendars);
    if(!found)return "No single matching calendar in scope. Check the name and Calendar access.";
    const rows=(await io.events(+date,+end,found.identifier)).filter(x=>x.end>+now&&x.start<+end).sort((a,b)=>a.start-b.start);
    if(!rows.length)return "No remaining events on that calendar for the day.";
    return rows.length+" remaining. "+rows.slice(0,3).map(e=>(p.details?label(e)+" ":"")+(e.allDay?"all day":A.clock(e.start))).join(". ")+".";
  }
  if(cmd.type==="items"){
    const found=S.match(cmd.name,lists);
    if(!found)return "No single matching list. Check the name or use App learning in Scriptable.";
    const rows=await io.reminders(found.identifier);
    return rows.length+" open. "+(p.details?rows.slice(0,4).map(label).join(". "):"");
  }
  if(cmd.type==="digest"){
    if(!calendars.length&&!lists.length)return "No approved calendars or lists are available.";
    const rows=calendars.length?(await CalendarEvent.between(date,end,calendars)).filter(e=>!e.isAllDay&&+e.startDate>+now).sort((a,b)=>a.startDate-b.startDate):[];
    const tasks=lists.length?(await Reminder.allIncomplete(lists)).filter(r=>r.dueDate&&r.dueDate<end).sort((a,b)=>a.dueDate-b.dueDate):[];
    const out=[];
    if(calendars.length)out.push(rows.length?rows.length+" upcoming. Next"+(p.details?", "+label(rows[0]):"")+" at "+A.clock(rows[0].startDate)+".":"No upcoming timed events today.");
    if(lists.length)out.push(tasks.length+" due or overdue across "+lists.length+" lists."+(p.details&&tasks.length?" First, "+label(tasks[0])+".":""));
    if(rows.length&&tasks.some(t=>t.dueDateIncludesTime&&t.dueDate>=rows[0].startDate&&t.dueDate<rows[0].endDate))out.push("A task is due during your next event.");
    return out.join(" ");
  }
  if(cmd.type!=="file")return "Unsupported action.";
  if(!p.writes)return "Changes are off. Choose Change access before proposing a task.";
  if(!p.allLists&&!cmd.name)return "Enable all lists under App learning in Scriptable for automatic sorting.";
  if(!lists.length)return "No reminder lists are available.";
  const title=S.clean(cmd.body);
  if(!title||/\b(?:password|passcode|secret|token|wachtwoord|pin|tomorrow|today|morgen|vandaag)\b|\d:\d/i.test(title))
    return "Smart tasks are undated. Keep secrets out and use remind me for a time.";
  const writable=lists.filter(x=>x.allowsContentModifications&&unique(x,lists)&&S.key(x.title));
  if(!writable.length)return "No uniquely named writable list is available.";
  const groups=new Map(writable.map(x=>[x.identifier,[]]));
  let chosen=null,guess=null;
  if(cmd.name){
    const target=S.match(cmd.name,lists);
    chosen=writable.find(x=>x.identifier===target?.identifier);
    if(!chosen)return "No single writable list matches. Check its exact name and access.";
  }else{
    for(const task of await Reminder.allIncomplete(writable))groups.get(task.calendar?.identifier)?.push(task);
    guess=S.suggest(title,writable,groups,p.learnLists?state.routes||[]:[]);
    chosen=guess?.list;
  }
  const start=Date.now();
  function valid(){fresh();if(Date.now()-start>120000)throw Error("changed");}
  if(!chosen){
    const index=await consent("Choose a list","No clear match for this undated task.\n"+title,writable.map(label));
    if(index<0||!writable[index])return cancelled;
    chosen=writable[index];
  }
  const destination=chosen.identifier;
  const check=async()=>{
    const available=(await Calendar.forReminders()).filter(x=>p.allLists||x.identifier===p.list);
    const list=available.find(x=>x.identifier===destination);
    if(!list?.allowsContentModifications||list.title!==chosen.title||!unique(list,available))throw Error("changed");
    const previous=await Reminder.allIncomplete([list]);
    valid();
    return {list,previous};
  };
  const duplicate=rows=>rows.some(x=>S.clean(x.title).toLowerCase()===title.toLowerCase());
  if(duplicate((await check()).previous))return "That task is already open on this list.";
  const message=()=>title+"\n\nList · "+S.clean(chosen.title)+"\nThis list may sync or be shared.";
  let choice=await consent("Save undated reminder?",message()+(guess?"\nMatched words · "+guess.evidence.join(", "):""),guess?["Save","Change list"]:["Save"]);
  if(guess&&choice===1){
    const i=await consent("Choose another list",title,writable.map(label));
    if(i<0||!writable[i])return cancelled;
    chosen=writable[i];
    return useApps({...cmd,name:chosen.title});
  }
  if(choice!==0)return cancelled;
  const latest=await check();
  if(duplicate(latest.previous))return "That task is already open on this list.";
  const identity=JSON.stringify(["task",destination,S.fingerprint(title.toLowerCase())]);
  const recent=state.attempts.filter(x=>x.time>Date.now()-86400000);
  if(recent.some(x=>x.key===identity))return "Already submitted. Check Reminders before trying again.";
  const ticket={key:identity,time:Date.now(),nonce:UUID.string()};
  state.attempts=[ticket,...recent].slice(0,30);
  save();fresh();
  const task=new Reminder();task.calendar=latest.list;task.title=title;
  const unknown="Save unverified. Check Reminders before trying again.";
  try{
    await task.save();
    const rows=await Reminder.allIncomplete([latest.list]);
    const verified=rows.filter(x=>x.identifier&&x.title===title&&x.calendar?.identifier===destination&&!x.dueDate);
    if(verified.length!==1||task.identifier&&verified[0].identifier!==task.identifier)return unknown;
    fresh();ticket.id=verified[0].identifier;
    if(p.allLists&&p.learnLists)state.routes=S.learn(state.routes||[],title,chosen);
    save();
  }catch{return unknown;}
  return "Verified in Reminders"+(p.details?" on "+label(chosen):"")+".";
}

// Shared content never enters a command parser. The action is always chosen
// in the picker. Only counts per format are learned, never the source text.
async function receiveText(items=args.plainTexts||[]){
  const input=items.filter(s=>typeof s==="string"&&s.trim());
  if(input.length!==1||input[0].length>240)return "Share one selection of up to 240 characters.";
  const raw=input[0].trim(),body=AppSkills.clean(raw),format=AppSkills.format(raw);
  if(!body)return "No text selected.";
  const choices={export:"Save in Files",mail:"Email draft",message:"Message draft",share:"Choose another app"};
  if(state.prefs?.allLists&&state.prefs.writes&&body.length<=110&&format!=="link")choices.file="Sort into Reminders";
  const previous=state.prefs?.learnPicker?state.formats?.[format]||{}:{};
  const kinds=Object.keys(choices).sort((a,b)=>(previous[b]||0)-(previous[a]||0));
  const index=await select("Use shared "+format,body,kinds.map(k=>choices[k]+(previous[k]?" · chosen "+previous[k]:"")));
  const type=kinds[index];if(!type)return "Cancelled.";
  if(state.prefs?.learnPicker){
    state.formats=state.formats||{};
    state.formats[format]={...previous,[type]:Math.min(999,(previous[type]||0)+1)};
    save();
  }
  return useApps({type,body});
}
