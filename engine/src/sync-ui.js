const installedServer=document.querySelector('meta[name="genesis-server"]')?.content;
const syncable=installedServer==="sync",syncKey="genesis.pair.v1";
let connection=null,remote=null,working=false,queued=0,displayStatus,phase="Local only";
// A phone may hold only a preference, ledger, or learned rule before pairing.
function hasData(s){
  if(s.revision>0||s.book.cash||s.book.currency!=="EUR"||s.book.offers.length||
    [s.notes,s.answers,s.teaching,s.leads].some(list=>list.length))return true;
  const empty=Lab.fresh();
  return Object.entries(s.lab).some(([k,v])=>!Object.hasOwn(empty,k)||(Array.isArray(v)?v.length>0:v!==null));
}
function syncStatus(text){
  phase=text;$("#mode").textContent=connection?text:persistent?"Local only":"Session only";
  if(displayStatus?.isConnected)displayStatus.textContent=phase;
}
function mark(rev,local){
  connection={hub:connection.hub,rev,local};
  localStorage.setItem(syncKey,JSON.stringify(connection));
}
async function requestSync(action,body={}){
  const res=await fetch("/sync/"+action,{method:"POST",cache:"no-store",redirect:"error",credentials:"same-origin",
    headers:{"Content-Type":"application/json","X-Genesis":"1"},signal:AbortSignal.timeout(12500),body:JSON.stringify(body)});
  if(!res.ok){
    if(res.status===401){connection=null;remote=null;localStorage.removeItem(syncKey);syncStatus("Pair again");throw Error("Session expired or revoked. Pair again to resume sync.");}
    if(res.status===403)throw Error("Check the pairing code, its expiry and the server address.");
    if(res.status===409)throw Error("Another device saved changes. Check for conflicts.");
    if(res.status===413)throw Error("Workspace too large. Export a backup before removing old records.");
    throw Error("The sync server is unavailable.");
  }
  return res.json();
}
function changedOnDisk(){return raw!==localStorage.getItem(key)||JSON.stringify(connection)!==localStorage.getItem(syncKey);}
function adopt(snapshot){
  const next=Core.validate(snapshot.state,Neural);
  if(changedOnDisk())throw Error("Another tab changed Genesis. Reload before continuing.");
  const json=JSON.stringify(next);
  localStorage.setItem(key,json);raw=json;state=next;network=Neural.fit(state.teaching);
  resetTalk();mark(snapshot.rev,next.revision);remote=null;syncStatus("Synced");
}
function schedule(){
  clearTimeout(queued);
  if(connection)queued=setTimeout(()=>sync(),700);
}
async function sync(manual=false){
  if(!connection||!syncable||working||document.hidden||restoreBlocked)return;
  if(!navigator.onLine){syncStatus("Offline");return;}
  if(changedOnDisk()){syncStatus("Reload");return;}
  working=true;
  const before=connection;
  try{
    const reply=await requestSync("read",{since:before.rev});
    if(connection!==before||changedOnDisk())return;
    if(reply.hub!==connection.hub)throw Error("This is a different sync server. Disconnect first.");
    const dirty=before.local!==state.revision;
    if(reply.rev!==before.rev){
      Core.validate(reply.state,Neural);
      if(dirty){
        if(remote?.rev!==reply.rev){
          remote=reply;
          if(displayStatus?.isConnected)devices();
        }
        syncStatus("Review sync");return;
      }
      if(!manual&&(!workspace.hidden||$("#query").value)){syncStatus("Update ready");return;}
      adopt(reply);
      if(manual)toast("Applied changes from your other device.");
      return;
    }
    if(dirty){
      const local=state.revision;
      const result=await requestSync("push",{hub:before.hub,base:before.rev,state});
      if(connection!==before||changedOnDisk())return;
      mark(result.rev,local);
      if(local!==state.revision){schedule();return;}
    }
    syncStatus("Synced");
  }catch(error){
    if(connection)syncStatus("Sync paused");
    if(manual||!connection)report(error);
  }finally{working=false;}
}
let offlineReady;
async function installCurrentShell(){
  // An old active worker can be "ready" while its cache still contains a previous build.
  const release=document.querySelector('meta[name="genesis-release"]')?.content;
  if(!release||!navigator.serviceWorker||!window.caches)return false;
  const name="genesis-app-"+release;
  const current=async()=>{
    const names=(await caches.keys()).filter(k=>k.startsWith("genesis-app-"));
    return names.length===1&&names[0]===name&&!!(await caches.match("/",{cacheName:name}))&&
      !!(await caches.match("/genesis-512.png",{cacheName:name}));
  };
  if(navigator.serviceWorker.controller&&await current())return true;
  const registration=await navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"});
  if(registration.active&&!registration.installing&&!registration.waiting&&!await current()){
    await registration.update();
  }
  for(let i=0;i<80;i++){
    if(navigator.serviceWorker.controller&&await current())return true;
    await new Promise(resolve=>setTimeout(resolve,125));
  }
  return false;
}
function prepareOffline(){
  offlineReady=installCurrentShell().catch(()=>false);
}
function setupSync(){
  if(!installedServer)return;
  prepareOffline();
  window.addEventListener("online",prepareOffline);
  if(!persistent||restoreBlocked)return;
  try{connection=JSON.parse(localStorage.getItem(syncKey));}catch{connection=null;}
  if(!syncable){
    if(connection){
      syncStatus("Sync paused");
      notice("This workspace is paired. Edits will sync when you restart the launcher with your private HTTPS address.");
    }
    return;
  }
  if(connection){syncStatus("Checking");sync();}
  window.addEventListener("online",schedule);
  window.addEventListener("offline",()=>{if(connection)syncStatus("Offline");});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)schedule();});
  setInterval(()=>sync(),18000);
}
function devices(){
  surface("Install & sync","Auron works offline after installation. Keep the host running for updates between devices.","Private pairing");
  const c=card();add(c,"h2","Install as an app");
  if(!installedServer){
    add(c,"p","This is the single file edition. Start the included Python launcher and open its address for installation or sync. Export this workspace before switching to another address.");
    button(c,"Open backup settings",settings);return;
  }
  const standalone=navigator.standalone||matchMedia("(display-mode: standalone)").matches;
  add(c,"p",standalone?"You’re using the installed app.":"On iPhone, open the private HTTPS address in Safari. Tap Share, then Add to Home Screen. Open the new icon before pairing. On desktop, use your browser’s Install option.");
  add(c,"small","Safari and the Home Screen app can have separate storage. Use the same icon each time.");
  const cached=add(c,"small","Preparing offline files…");
  if(navigator.serviceWorker)offlineReady.then(ok=>cached.textContent=ok?"Offline app installed in this browser · Auron 3.16.":"This version isn’t ready offline. Reload while connected and check again.");
  else cached.textContent="This browser does not support offline installation.";
  if(!syncable){add(c,"p","To share records, start the host with --sync. This server is in local mode.");return;}
  if(!persistent||restoreBlocked){add(c,"p","Resolve the local storage issue before pairing.","warn");return;}
  const panel=card();
  add(panel,"h2",connection?"Paired workspace":"Pair this device");
  add(panel,"p","Pairing shares library sources, finances, competitor records, reminders, personal limits, saved conversations, goals, decisions, notes, taught answers, business records and training examples with all paired devices and your host. Microphone patterns, search schedules and temporary conversations stay here.");
  if(!connection){
    add(panel,"p","Choose Pair in the computer launcher or run python3 run.py --pair in a second terminal. Use a fresh code for each device. Codes expire in five minutes.");
    const label=field(panel,"device","Device name","",{maxLength:40,placeholder:"My iPhone"});
    const code=field(panel,"pair-code","One-time device code","",{maxLength:30,autocorrect:"off",spellcheck:false});
    const pair=button(panel,"Pair and sync",async()=>{
      if(working||!code.value.trim()||!label.value.trim())throw Error("Enter both a name and a code.");
      if(raw!==localStorage.getItem(key)||localStorage.getItem(syncKey))throw Error("Reload first. Data changed in another tab.");
      pair.disabled=true;working=true;
      try{
        const reply=await requestSync("pair",{code:code.value.trim(),label:label.value.trim()});
        if(reply.state)Core.validate(reply.state,Neural);
        connection={hub:reply.hub};
        mark(0,hasData(state)?-1:state.revision);
        if(reply.rev&&hasData(state)){
          if(JSON.stringify(state)===JSON.stringify(reply.state))mark(reply.rev,state.revision);
          else remote=reply;
        }else if(reply.rev)adopt(reply);
        code.value="";syncStatus(remote?"Review sync":"Paired");schedule();
        if(panel.isConnected)devices();
      }finally{working=false;pair.disabled=false;}
    },"primary");
  }else{
    displayStatus=add(panel,"strong",phase,"positive");
    add(panel,"small","Changes sync after saving and while Auron is visible. If both devices edit offline, choose a copy below.");
    button(panel,"Sync now",async()=>{if(working)return;await sync(true);if(panel.isConnected)devices();},"primary");
    if(remote){
      const r=remote;
      const count=s=>s.notes.length+" notes, "+s.answers.length+" answers, "+s.book.offers.length+" offers, "+s.teaching.length+" custom phrases and "+s.leads.length+" observations, "+(s.lab?.library.length||0)+" sources, "+(s.lab?.ledger.length||0)+" ledger rows and "+((s.lab?.reminders.length||0)+(s.lab?.rivals.length||0)+(s.lab?.profile?1:0))+" other ability records, "+(s.lab?.adaptation?.skills?.length||0)+" resource rules and "+(s.lab?.adaptation?.missions?.length||0)+" projects, "+(s.lab?.auron?.skills.length||0)+" Forge skills and "+(s.lab?.auron?.journal.length||0)+" Auron entries";
      add(panel,"p","Conflicting edits. Export both copies before choosing which one to keep. This replaces a full workspace.","warn");
      add(panel,"small","Here · "+count(state));add(panel,"small","Host · "+count(r.state));
      button(panel,"Export this copy",()=>saveFile("Genesis-this-device.json",JSON.stringify(state)));
      button(panel,"Export host copy",()=>saveFile("Genesis-host.json",JSON.stringify(r.state)));
      button(panel,"Use host copy",()=>{
        if(working||r!==remote||!confirm("Replace all Genesis workspace records on this device with the host copy?"))return;
        adopt(r);devices();schedule();
      });
      button(panel,"Keep this device’s copy",()=>{
        if(working||r!==remote||!confirm("Replace the host workspace and sync this device’s records to other devices?"))return;
        if(changedOnDisk())throw Error("Reload this tab before resolving.");
        mark(r.rev,-1);remote=null;syncStatus("Pending");devices();schedule();
      },"danger");
    }
    button(panel,"Disconnect device",async()=>{
      if(working||!confirm("Disconnect sync? A local copy will remain here."))return;
      working=true;
      try{await requestSync("leave");connection=null;remote=null;localStorage.removeItem(syncKey);syncStatus("Local only");devices();}
      finally{working=false;}
    },"ghost");
  }
}
