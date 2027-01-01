const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm"),{webcrypto}=require("node:crypto");
const read=p=>fs.readFileSync(p,"utf8");
const app=read("dist/core/"+fs.readdirSync("dist/core").find(p=>p.startsWith("auron-")));
const helper=read("dist/Auron.js");
const lib=vm.runInNewContext(read("wake.js")+"\n({makeWakeLinks,wakeRoute,readShortcut})",{atob,TextDecoder});
function browser(){
  const data=new Map(),location={origin:"https://site.invalid",pathname:"/",hash:"",search:""};
  return {location,crypto:webcrypto,document:{hidden:false},history:{state:null,replaceState(a,b,url){assert.equal(url,"/");location.hash="";}},
    localStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}};
}
test("A voice link is opt-in, per browser, reversible, and never accepts a request as data",()=>{
  const host=browser(),mine=lib.makeWakeLinks(host),other=browser(),second=lib.makeWakeLinks(other);
  const visit=hash=>{host.location.hash=hash;return mine.consume();};
  assert.equal(visit("#hey-auron"),"setup");assert.equal(visit("#voice"),"voice");
  assert.equal(mine.current(),null);assert.equal(visit("#listen="),"inactive");
  const url=mine.link(),hash=new URL(url).hash;
  assert.match(url,/^https:\/\/site\.invalid\/#listen=[a-f0-9]{32}$/);
  other.location.hash=hash;assert.equal(second.consume(),"inactive");
  assert.equal(visit(hash+"&send=money"),"inactive");
  assert.equal(visit(hash),"listen");assert.equal(mine.consume(),null);
  host.document.hidden=true;assert.equal(visit(hash),null);
  host.document.hidden=false;assert.equal(mine.consume(),null);
  mine.revoke();assert.equal(visit(hash),"inactive");assert.notEqual(mine.link(),url);
  host.history.replaceState=()=>{throw Error("unavailable");};assert.equal(visit(new URL(mine.link()).hash),null);
});
test("A closed, hidden, busy or unconfigured microphone never starts from a shortcut",()=>{
  const events=[];
  const opts={ready:()=>true,visible:()=>true,available:()=>true,english:()=>true,
    setup:r=>events.push(r||"setup"),listen:()=>events.push("listen"),blocked:()=>events.push("busy")};
  for(const key of ["ready","visible","available","english"])lib.wakeRoute("listen",{...opts,[key]:()=>false});
  for(const r of ["inactive","voice","setup",null,"listen"])lib.wakeRoute(r,opts);
  assert.deepEqual(events,["inactive","busy","inactive","inactive","voice","setup","listen"]);
  assert.ok(app.includes(read("wake.js")));assert.ok(app.includes('window.addEventListener("hashchange",handleWake)'));
});
function ask(shortcutParameter){
  let reply,done=0;
  vm.runInNewContext(helper,{
    args:{shortcutParameter},Script:{setShortcutOutput(value){reply=value;},complete(){done++;}},
    Device:{batteryLevel(){return .53;}}
  },{codeGeneration:{strings:false,wasm:false},timeout:500});
  assert.equal(typeof reply,"string");assert.equal(done,1);
  return reply;
}
test("The exact script copied from the orb reads only its argument, time and battery",()=>{
  const encoded=app.match(/const shortcutBytes="([a-zA-Z0-9+/=]+)";/)[1];
  assert.equal(lib.readShortcut(encoded),helper);
  assert.doesNotMatch(helper,/\b(fetch|Request|Safari|FileManager|Keychain|eval|WebView|require|importModule|localStorage|Notification|URLScheme|Calendar|Reminder)\b|https?:\/\//);
  assert.match(ask(null),/53 percent/);
  assert.match(ask("Hey Auron, what time is it?"),/\d+:\d\d/);
  assert.match(ask("What’s fifteen percent of eighty?"),/^12$/);
  assert.match(ask("What's the difference between revenue and profit?"),/Revenue.*Profit/);
  assert.match(ask("Plan my next twenty-five minutes"),/3 minutes.*18 minutes.*4 minutes/);
  assert.match(ask("Study for twenty minutes"),/Practice from memory/);
  assert.match(ask("Start a business selling climbing gear"),/Day 1.*climbing gear.*Day 3/);
  assert.match(ask("What if I sell ten mugs for twenty euros each and they cost eight euros each"),/profit is €120/);
  assert.match(ask("sell 10 at €5 cost €6 fixed €40"),/loss is €50/);
  assert.match(ask("sell 10 at €5 cost $6"),/one currency/);
});
test("No private answers or side effects from locked phone requests",()=>{
  for(const q of ["What is my profit?","Read my reminders","What is on my schedule?","Run the war room","What did we discuss?"]){
    assert.match(ask(q),/Unlock your iPhone/,q);
  }
  for(const q of ["Send him a text","Approve that order","Call Sam","Transfer one thousand euros","Plan my day and then buy shoes","remind me tomorrow"]){
    assert.match(ask(q),/haven’t taken any action/,q);
  }
  assert.match(ask({attack:"yes"}),/short question/);
  assert.match(ask("a".repeat(900)),/short question/);
});
