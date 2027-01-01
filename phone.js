// Device-only host. The server distributes application files, never a shared workspace.
const PhoneEdition=(()=>{
  const release=document.querySelector('meta[name="genesis-release"]').content;
  const version=document.querySelector('meta[name="auron-version"]').content;
  const sw=navigator.serviceWorker;
  const standalone=()=>!!navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const iphone=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  let current="",pending="",busy=false,last=0,applying=false,status="Preparing Auron for offline use…",output=null,timer;
  function show(text){
    status=text;
    if(output?.isConnected)output.textContent=text;
  }
  function ready(){
    return (wanted===release&&navigator.onLine?"Up to date · ":"")+"Offline ready · Auron "+version;
  }
  function apply(){
    if(!pending||applying||document.hidden)return;
    if(!document.body.classList.contains("idle")||!workspace.hidden||speech||recorder||$("#query").value){
      show("Update ready. Return to the resting orb to finish installing.");
      return;
    }
    applying=true;
    if(sw?.controller)location.reload();
    else location.replace("/?build="+pending);
  }
  function active(message){
    if(message.source!==sw?.controller||message.data?.type!=="auron-active"||!valid(message.data.release))return;
    current=message.data.release;
    if(current===release){
      pending="";
      if(!wanted||wanted===current)show(ready());
    }else{
      // During a rolling deploy the page can be newer than its controller.
      // Only switch to a version confirmed by both the origin and the worker.
      if(current===wanted){pending=current;apply();}
    }
  }
  function valid(id){return typeof id==="string"&&/^[a-f0-9]{24}$/.test(id);}
  let wanted="";
  async function check(manual=false){
    if(busy||applying||document.hidden)return;
    if(pending){apply();return;}
    if(!manual&&Date.now()-last<5000)return;
    if(!navigator.onLine){
      show(current===release?"Offline ready · Auron "+version:"Reconnect to finish installing Auron.");
      return;
    }
    last=Date.now();busy=true;
    if(manual)show("Checking for updates…");
    try{
      const meta=await fetch("/release.json",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(12000)});
      if(!meta.ok)throw Error("Release service unavailable");
      const next=await meta.json();
      if(!valid(next.release))throw Error("Missing version");
      wanted=next.release;
      if(!sw){
        show("Use a regular Safari window for offline installation.");
        if(wanted!==release&&new URL(location.href).searchParams.get("build")!==wanted){pending=wanted;apply();}
        return;
      }
      if(wanted!==release)show("Downloading the latest Auron…");
      const reg=await sw.getRegistration("/");
      if(!reg)await sw.register("/sw.js",{scope:"/",updateViaCache:"none"});
      else if(wanted!==current&&!reg.installing)await reg.update();
      sw.controller?.postMessage({type:"auron-version"});
      if(wanted===current&&wanted!==release){pending=wanted;apply();}
      if(wanted===release)show(current===release?ready():"Preparing Auron for offline use…");
      clearTimeout(timer);
      timer=setTimeout(()=>{
        if(!pending&&current!==wanted)show(current===release?"Your offline copy is safe. I’ll retry the update.":"Offline setup is still pending. Reconnect and check again.");
      },60000);
    }catch{
      if(current===release)show("Ready offline · I’ll check again when connected.");
      else show("Auron is online only for now. Reopen with a good connection to finish setup.");
      if(!sw?.controller&&valid(wanted)&&wanted!==release&&new URL(location.href).searchParams.get("build")!==wanted){
        pending=wanted;apply();
      }
    }finally{busy=false;}
  }
  function startPhone(){
    document.documentElement.classList.add("running");
    document.getElementById("load-state").remove();
    const hint=document.getElementById("phone-hint");
    if(!standalone()&&iphone()){
      hint.hidden=false;
      document.getElementById("dismiss-hint").onclick=()=>hint.hidden=true;
    }
    if(sw){
      sw.addEventListener("message",active);
      sw.addEventListener("controllerchange",()=>{
        sw.controller?.postMessage({type:"auron-version"});
        if(!busy&&wanted===release)check(true);
      });
      sw.controller?.postMessage({type:"auron-version"});
    }
    new MutationObserver(()=>{if(pending)apply()}).observe(document.body,{attributes:true,attributeFilter:["class"]});
    window.addEventListener("online",()=>check(true));
    window.addEventListener("offline",()=>{
      if(!pending)show(current===release?ready():"Reconnect to finish installing Auron.");
    });
    window.addEventListener("pageshow",()=>check());
    window.addEventListener("focus",()=>check());
    document.addEventListener("visibilitychange",()=>{if(!document.hidden){apply();check(true);}});
    setInterval(()=>check(),60000);
    check(true);
  }
  function screen(){
    surface("Auron "+version,"Your workspace stays on this device.","Installation & updates");
    const c=card();
    add(c,"h2",standalone()?"Home Screen app":"Install Auron");
    if(!standalone()){
      add(c,"p","On iPhone, open this link in Safari. Tap Share, then Add to Home Screen. Turn on Open as Web App if shown, then tap Add.");
      add(c,"p","Open the new icon before adding personal information. Safari and the installed app can have separate storage.");
    }
    output=add(c,"p",status);output.setAttribute("role","status");
    add(c,"small","Auron checks for published updates when opened or resumed online. Updates wait until you’re back at the resting orb.");
    const manual=button(c,"Check for updates",async()=>{
      manual.disabled=true;manual.textContent="Checking…";
      try{
        await check(true);
        const time=new Date().toLocaleTimeString(undefined,{hour:"2-digit",minute:"2-digit",second:"2-digit"});
        if(current===release&&wanted===release&&navigator.onLine&&status===ready()){
          checked.textContent="Last checked at "+time;
        }
      }finally{
        manual.disabled=false;manual.textContent="Check for updates";
      }
    },"primary");
    const checked=add(c,"small","");
    const privacy=card();
    add(privacy,"h2","On this device");
    add(privacy,"p","This link opens a separate local workspace on each device. It doesn’t connect to Jarvis or sync private records.");
    add(privacy,"small","Export a backup before removing the icon, clearing website data or switching devices.");
    button(privacy,"Open backup settings",settings);
  }
  return {start:startPhone,screen};
})();
function setupSync(){PhoneEdition.start();}
function devices(){PhoneEdition.screen();}
