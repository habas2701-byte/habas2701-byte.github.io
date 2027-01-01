// Public, synthetic fixtures only. No call to iOS or a network service.
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const read=p=>fs.readFileSync(p,"utf8"),script=read("dist/Auron-Actions.js");
const A=vm.runInNewContext(read("iphone-actions.js")+"\nPhoneActions",{Date});
const at=(h,m=0,d=4)=>new Date(2026,1,d,h,m);
const setup=()=>({...A.defaultState(),prefs:{school:"school",agenda:true,list:"list",writeCalendar:"work",writes:true,travel:25,coach:true,details:false}});
function device(){
  const data={state:setup(),now:+at(7),choice:0,forms:[],events:[],tasks:[],notifications:[],writes:0};
  const calendars=["school","work","list"].map(identifier=>({identifier,title:identifier,allowsContentModifications:true}));
  data.calendars=calendars;data.handoffs=[];
  class Mail{send(){data.handoffs.push(["mail",this.body,this.toRecipients]);}}
  class Message{send(){data.handoffs.push(["message",this.body,this.recipients]);}}
  const within=(a,b,c)=>r=>c.includes(r.calendar)&&r.startDate<b&&r.endDate>a;
  class CalendarEvent{
    static between(a,b,c){if(data.denied)throw Error();return data.events.filter(within(a,b,c));}
    save(){this.identifier="event"+(++data.writes);data.events.push(this);}
  }
  class Reminder{
    static allIncomplete(c){return data.tasks.filter(r=>c.includes(r.calendar)&&!(data.lost&&r.identifier));}
    static incompleteDueBetween(a,b,c){return data.lost?[]:this.allIncomplete(c).filter(r=>r.dueDate>=a&&r.dueDate<b);}
    save(){this.identifier="task"+(++data.writes);data.tasks.push(this);}
  }
  class Notification{
    setTriggerDate(t){this.nextTriggerDate=t;}
    schedule(){data.writes++;data.notifications.push(this);}
    static allPending(){return data.notifications;}
    static removePending(ids){data.notifications=data.notifications.filter(n=>!ids.includes(n.identifier));}
  }
  class Alert{
    addAction(label){(this.buttons??=[]).push(label);}addCancelAction(){}addTextField(){}textFieldValue(){return "25";}
    presentAlert(){
      data.forms.push([this.title,this.message,this.buttons]);
      if(data.locked)throw Error();
      if(data.onReview)data.onReview();
      return data.menu?.shift()??data.choice;
    }
  }
  class Clock extends Date{
    constructor(...args){super(...(args.length?args:[data.now]));}
    static now(){return data.now;}
  }
  data.event=(h,m=0,day=4,duration=60,which=0)=>{const e={title:"Physics",location:"Room 6",calendar:calendars[which],
    identifier:"class"+data.events.length,startDate:at(h,m,day),endDate:new Date(+at(h,m,day)+duration*60000)};
    data.events.push(e);return e;};
  data.ask=async q=>{
    let answer;
    await vm.runInNewContext("(async()=>{"+script+"\n})()",{args:{shortcutParameter:q,plainTexts:data.shared},config:{runsInApp:q==null,runsInActionExtension:!!data.shared},
      Mail,Message,ShareSheet:{present:items=>data.handoffs.push(["share",...items])},Photos:{fromLibrary:()=>"chosen-photo"},
      DocumentPicker:{exportString:text=>{data.handoffs.push(["export",text]);return ["chosen"];}},
      Keychain:{contains:()=>!!data.state,get:()=>JSON.stringify(data.state),set:(_,value)=>{data.state=JSON.parse(value)},remove:()=>data.state=null},
      Calendar:{forEvents:()=>calendars.slice(0,2),forReminders:()=>calendars.slice(2)},Alert,UUID:{string:()=>"test-id"},
      Date:Clock,CalendarEvent,Reminder,Notification,Script:{setShortcutOutput:s=>answer=s,complete(){}}},
      {codeGeneration:{strings:false,wasm:false}});
    return answer;
  };
  return data;
}
test("The copied iPhone script is the audited stand-alone file and has no web path",()=>{
  const {app}=require("./speech-fixture.cjs");
  assert.equal(Buffer.from(app.match(/const actionBytes="(.+?)";/)[1],"base64").toString(),script);
  assert.doesNotMatch(script,/\b(fetch|Request|Safari|FileManager|WebView|eval|Function|importModule)\b|https?:/);
});
test("30 simulated iPhone cases each repeat on five different timetables",async()=>{
  for(let i=0;i<5;i++){
    const t="0"+(8+i%2)+":0"+i,h=8+i%2;
    const cases=[
      ["Hey Auron, what’s my first class?",t],["What is my school rooster?",t],["school timetable",t],["mijn volgende les",t],
      ["wat staat er op mijn rooster morgen","10:30"],["what's on my calendar tomorrow","10:30"],["my calendar",t],
      ["my reminders","Nothing due"],["wat moet ik doen","Geen openstaande"],["morning briefing","Nothing due"],
      ["when should I leave",A.clock(+at(h,i)-25*60000)],["school friday","No more timed"],["wat is er veranderd","Eerste controle"],
      ["find thirty minutes","Free from"],["zoek dertig minuten","Vrij van"],["book 25 minutes","Verified in Calendar",1],
      ["remind me tomorrow at 9 am to review sales","Verified in Reminders",1],["herinner me om te bellen om 15:10","Bevestigd",1],
      ["remind me 15 minutes before it","first"],["remind me 15 minutes before my first class","Verified in Reminders",1],
      ["departure alert","Departure alert scheduled",1],["focus timer","Start a 25-minute timer?"],["pause music","Pause playback?"],
      ["local weather","Check local weather?"],["resume music","Resume playback?"],["don't book 25 minutes","No action"],
      ["remind me to call at 7","No action"],["book 900 minutes","No action"],["transfer 50","No action"],["book 15 minutes and then pay","No action"]
    ];
    assert.equal(cases.length,30);
    for(const [request,expected,n=0] of cases){
      const d=device();d.event(h,i);d.event(10,30,5);
      const answer=await d.ask(request);
      assert.ok(answer.includes(expected),request+" => "+answer+" expected "+expected);
      assert.equal(d.writes,n,request);assert.equal(d.forms.length,n,request);
      assert.doesNotMatch(answer,/Physics|Room 6/);
      if(n){
        assert.match(d.forms[0][1],/2026-02-0[45]/);
        await d.ask(request);assert.equal(d.writes,1,"retry: "+request);
      }
    }
  }
});
test("Direct first run selects only one school calendar, no actions by default",async()=>{
  const d=device();d.state=null;d.menu=[0,1,0,0,0,0,0,0];d.event(8);d.event(7,15,4,10,1);
  assert.match(await d.ask(null),/Ready/);assert.equal(d.state.prefs.writes,false);
  assert.match(await d.ask("school"),/08:00/);assert.match(await d.ask("my calendar"),/Enable Calendar/);
  assert.match(await d.ask("departure alert"),/off/);assert.equal(d.writes,0);
});
test("Context follows the day, respects calendar scope and expires",async()=>{
  const d=device();d.state.prefs.details=true;d.event(10);d.event(11,30,5);d.event(9,10,5,45,1);
  assert.match(await d.ask("school"),/Physics at 10:00, Room 6/);
  assert.match(await d.ask("what about tomorrow?"),/11:30/);
  assert.match(await d.ask("give me a reminder 15 minutes before it"),/11:15/);
  assert.equal(+d.tasks[0].dueDate,+at(11,15,5));assert.equal(d.tasks[0].calendar.identifier,"list");
  d.now+=16*60000;assert.match(await d.ask("remind me 5 minutes before it"),/first/);
  assert.equal(d.writes,1);
});
test("Moved, overlapping and ambiguous events, access loss and guesses fail safely",async()=>{
  const d=device();d.event(8);d.event(8,30);
  assert.match(await d.ask("school"),/overlap/);d.events[0].startDate=at(8,5);
  assert.match(await d.ask("remind me 15 minutes before it"),/changed/);
  assert.match(await d.ask("what changed"),/Timetable changed/);
  d.event(8,5);assert.match(await d.ask("departure alert"),/unclear/);
  d.denied=true;assert.match(await d.ask("book 20 minutes"),/permissions/);
  assert.equal(d.writes,0);assert.equal(d.forms.length,0);
});
test("Busy intervals include overnight events and ignore explicitly free holds",async()=>{
  const d=device();d.event(22,0,3,640);d.event(8,25,4,55,1);d.event(9,20,4,300).availability="free";
  assert.match(await d.ask("find 30 minutes"),/09:20 to 09:50/);
  d.onReview=()=>d.event(9,25);assert.match(await d.ask("book 30 minutes"),/changed/);assert.equal(d.writes,0);
});
test("No save on cancellation, hidden review, stale approval or a settings change",async()=>{
  for(const mode of ["cancel","locked","expired","changed"]){
    const d=device();d.choice=mode==="cancel"?-1:0;d.locked=mode==="locked";
    d.onReview=()=>{if(mode==="expired")d.now+=130000;if(mode==="changed")d.state.prefs.writes=false;};
    assert.match(await d.ask("remind me to shop at 16:00"),/Cancelled|No change|changed|expired/);
    assert.equal(d.writes,0);
    if(d.locked){
      assert.ok(d.state.pending);d.locked=false;d.menu=[0,0,0];
      assert.match(await d.ask(null),/Verified/);assert.equal(d.writes,1);assert.ok(!d.state.pending);
    }
  }
});
test("No false receipt or duplicate after a lost confirmation",async()=>{
  const d=device();d.lost=true;
  const q="remind me to cycle at 18:30";
  assert.match(await d.ask(q),/couldn’t verify/);assert.match(await d.ask(q),/Already submitted/);
  assert.equal(d.writes,1);
});
test("Locally reviewed phrases retain earlier skills, reject writes and transfer to new days",async()=>{
  const d=device();
  assert.ok(A.teach(d.state,"campus rundown","school"));assert.ok(A.teach(d.state,"day preview","brief"));
  for(const [s,k] of [["quick write","block"],["book school","school"],["campus rundown","agenda"],["rooster","brief"],["tomorrow","agenda"]])
    assert.equal(A.teach(d.state,s,k),false);
  d.event(12,5,5);assert.match(await d.ask("please show me campus rundown tomorrow"),/12:05/);
  await d.ask("campus check");await d.ask("my calendar");assert.equal(d.state.history[0].guess,"agenda");
  assert.equal(d.state.skills.length,2);
});
test("Orb speech renders 24-hour times, minutes and costs",()=>{
  const say=vm.runInNewContext(read("speech-output.js")+"\nspeechLines");
  assert.match(say("At 13:05 check COGS and CPA").join(" "),/1 oh 5 p.m. check cost of goods sold and cost per acquisition/);
});

test("A room change invalidates a spoken reference without retaining the room name",async()=>{
  const d=device();const event=d.event(10);d.event(12);
  assert.doesNotMatch(await d.ask("what time does my first class start"),/12:00/);
  assert.doesNotMatch(JSON.stringify(d.state),/Physics|Room 6/);
  event.location="Room 9";
  assert.match(await d.ask("remind me 5 minutes before it"),/changed/);
  assert.equal(d.writes,0);
});
test("A departure alert can be removed separately without touching unrelated notifications",async()=>{
  const d=device();d.event(10);d.notifications.push({identifier:"other",nextTriggerDate:at(9)});
  assert.match(await d.ask("departure alert"),/09:35/);
  d.menu=[4,0,0];assert.match(await d.ask(null),/Alert removed/);
  assert.deepEqual(d.notifications.map(x=>x.identifier),["other"]);
});
test("Local dates follow the civil day across spring and autumn clock changes",()=>{
  const prev=process.env.TZ;
  try{
    process.env.TZ="Europe/Amsterdam";
    const spring=A.parse("school tomorrow",new Date(2026,2,28,12));
    const fall=A.parse("school tomorrow",new Date(2026,9,24,12));
    assert.equal(spring.to-spring.from,23*3600000);
    assert.equal(fall.to-fall.from,25*3600000);
    assert.equal(A.parse("remind me to walk at 02:15 tomorrow",new Date(2026,2,28,12)),null);
  }finally{if(prev)process.env.TZ=prev;else delete process.env.TZ;}
});
function connected(){
  const d=device();d.state.prefs.allLists=true;d.state.prefs.learnLists=true;d.state.prefs.learnPicker=true;
  d.calendars[2].title="Home";
  d.addList=(identifier,title)=>d.calendars.push({identifier,title,allowsContentModifications:true});
  d.addList("shop","Groceries");d.addList("job","Projects");
  d.example=(i,title)=>d.tasks.push({title,calendar:d.calendars[i]});
  return d;
}
test("Existing configurations are scoped. Opting in discovers new lists and disabling removes learning",async()=>{
  const d=connected();delete d.state.prefs.allLists;delete d.state.prefs.learnLists;
  d.state.prefs.agenda=false;
  assert.match(await d.ask("discover apps"),/Calendars available here, 1. Reminder lists, 1/);
  assert.match(await d.ask("smart task buy apples"),/Enable all lists/);
  assert.match(await d.ask("read list projects"),/No single/);
  assert.match(await d.ask("calendar work tomorrow"),/No single/);
  d.menu=[6,2,0];assert.match(await d.ask(null),/discover apps/);
  d.addList("sport","Training");
  assert.match(await d.ask("discover apps"),/lists, 4/);
  assert.match(await d.ask("add tennis to my training list"),/Verified/);
  assert.equal(d.tasks[0].calendar.identifier,"sport");
  d.menu=[6,0,0];await d.ask(null);assert.equal(d.state.routes,undefined);
  assert.match(await d.ask("read list training"),/No single/);
});
test("Unseen lists learn from their existing contents and new words transfer after confirmed saves",async()=>{
  const d=connected();d.example(4,"Review supplier invoice");d.example(4,"Find invoice amount");
  assert.match(await d.ask("smart task, resend invoice for prototypes"),/Verified/);
  assert.match(d.forms[0][1],/Projects.*\n.*\nMatched words · invoice/);
  d.tasks=[];
  assert.match(await d.ask("smart task, test prototypes"),/Verified/);
  assert.equal(d.tasks[0].calendar.identifier,"job");assert.equal(d.forms.length,2);
  assert.match(await d.ask("smart task, test prototypes"),/already open/);assert.equal(d.writes,2);
});
test("Low evidence prompts a choice. A correction updates the prediction independently of dates or amounts",async()=>{
  const d=connected();
  d.menu=[2,0];await d.ask("smart task, order samples");assert.equal(d.forms[0][0],"Choose a list");
  d.menu=[1,0,0];await d.ask("smart task, review samples");
  assert.equal(d.tasks.at(-1).calendar.identifier,"list");d.tasks=[];
  await d.ask("smart task, collect samples");assert.match(d.forms.at(-1)[1],/Home/);
});
test("Conflicting, missing, read-only and duplicated sources do not cause writes",async()=>{
  const d=connected();d.choice=-1;d.example(3,"apples");d.example(4,"apples");
  assert.match(await d.ask("smart task buy apples"),/Cancelled/);
  d.calendars[3].allowsContentModifications=false;
  assert.match(await d.ask("add apples to groceries list"),/No single/);
  d.addList("new","Projects");
  assert.match(await d.ask("add boxes to projects list"),/No single/);
  assert.match(await d.ask("add boxes to missing list"),/No single/);
  d.state.prefs.writes=false;assert.match(await d.ask("smart task pack candles"),/off/);
  assert.equal(d.writes,0);assert.equal(d.state.routes,undefined);
});
test("No learning on cancellation, revoked access, lost receipts or expired review",async()=>{
  for(const mode of ["revoked","cancel","late","hidden","lost"]){
    const d=connected(),q="add coffee to groceries list";
    d.onReview=()=>{if(mode==="revoked")d.calendars.pop()&&d.calendars.pop();if(mode==="late")d.now+=130000;};
    d.choice=mode==="cancel"?-1:0;d.locked=mode==="hidden";d.lost=mode==="lost";
    assert.doesNotMatch(await d.ask(q),/Verified/);
    if(d.lost)assert.match(await d.ask(q),/Already submitted/);
    assert.equal(d.writes,d.lost?1:0);assert.equal(d.state.routes,undefined);
  }
});
test("Listings and briefing honor spoken privacy and detect a cross-list conflict",async()=>{
  const d=connected();d.event(9,0,4,50,1);d.tasks.push({title:"Secret",calendar:d.calendars[3],dueDate:at(9,20),dueDateIncludesTime:true});
  const result=await d.ask("smart briefing");
  assert.match(result,/09:00.*1 due.*during/);assert.doesNotMatch(result,/Secret|Physics/);
  assert.match(await d.ask("read list groceries"),/^1 open/);
  assert.match(await d.ask("calendar work today"),/09:00/);
  d.state.prefs.details=true;assert.match(await d.ask("lees lijst groceries"),/Secret/);
  assert.match(await d.ask("agenda work vandaag"),/Physics/);
});
test("Picker and composer actions have no assumed recipient and cannot report delivery",async()=>{
  for(const [q,kind,payload] of [["draft an email: Good morning","mail","Good morning"],["draft a message: Hi","message","Hi"],
    ["save a text file: My idea","export","My idea"],["share a photo","share","chosen-photo"],
    ["share with Notion: New idea","share","New idea"],["share text: approve the order","share","approve the order"]]){
    const d=device();d.choice=-1;await d.ask(q);assert.equal(d.handoffs.length,0);
    d.choice=0;assert.doesNotMatch(await d.ask(q),/delivered|sent|successfully/i);
    assert.equal(d.handoffs.length,1);assert.deepEqual(d.handoffs[0].slice(0,2),[kind,payload]);
    assert.equal(d.handoffs[0][2],undefined);assert.equal(d.writes,0);
  }
});
test("Shared text is inert even when it resembles a command. Only the format preference survives",async()=>{
  const d=connected();d.shared=["book 40 minutes"];d.menu=[1,0,0];
  await d.ask(null);assert.equal(d.writes,0);
  assert.equal(d.handoffs[0][0],"mail");assert.doesNotMatch(JSON.stringify(d.state),/40 minutes/);
  d.shared=["another short selection"];d.menu=[-1,0];await d.ask(null);
  assert.match(d.forms.at(-2)[2][0],/Email draft/);assert.equal(d.handoffs.length,1);
});
test("Live-example sorting retains no words or task body in local receipts",async()=>{
  const d=connected();d.state.prefs.learnLists=false;d.example(4,"review printer");d.example(4,"printer cartridge");
  assert.match(await d.ask("smart task buy printer toner"),/Verified/);
  assert.doesNotMatch(JSON.stringify(d.state),/printer|toner/);
});
test("Chooser preference transfers from speech to shared content without all-list access",async()=>{
  const d=device();d.menu=[6,3,0];assert.match(await d.ask(null),/Picker learning enabled/);
  d.menu=[2,0];await d.ask("handle this: Hi Sam");assert.equal(d.handoffs[0][0],"message");
  assert.equal(d.state.prefs.allLists,false);
  d.shared=["Hello Alex"];d.menu=[-1,0];await d.ask(null);
  assert.match(d.forms.at(-2)[2][0],/Message draft/);
  assert.doesNotMatch(JSON.stringify(d.state),/Alex|Sam/);
  d.shared=["unrelated"];d.menu=[-1,0];await d.ask(null);
  assert.equal(d.forms.at(-2)[2][0],"Save in Files");
});
