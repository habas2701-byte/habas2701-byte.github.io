/* iOS Vocal Shortcuts starts the app. A URL may request one normal voice turn
   only in the browser that opted in. It cannot provide a question or command. */
function makeWakeLinks(host){
  const key="auron.voice.launch.v1";
  const valid=s=>typeof s==="string"&&/^[a-f0-9]{32}$/.test(s);
  function current(){
    try{
      const code=host.localStorage.getItem(key);
      if(valid(code))return code;
    }catch{}
    return null;
  }
  function link(){
    let code=current();
    if(!code){
      code=Array.from(host.crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
      host.localStorage.setItem(key,code);
      if(code!==current())throw Error("Enable website storage in Safari, then try again.");
    }
    return host.location.origin+"/#listen="+code;
  }
  function revoke(){host.localStorage.removeItem(key);}
  function consume(){
    const hash=host.location.hash;
    if(hash!=="#hey-auron"&&hash!=="#voice"&&!hash.startsWith("#listen="))return null;
    // Remove fragments even on a failed launch. A reload or a transition
    // back to the foreground must never restart the microphone on its own.
    try{
      host.history.replaceState(host.history.state,"",host.location.pathname+host.location.search);
    }catch{return null;}
    if(host.document.hidden||host.document.prerendering)return null;
    if(hash==="#hey-auron")return "setup";
    if(hash==="#voice")return "voice";
    const code=hash.slice(8);
    return valid(code)&&code===current()?"listen":"inactive";
  }
  return {current,link,revoke,consume};
}
function wakeRoute(request,{ready,visible,available,english,setup,listen,blocked}){
  if(!request||!visible())return;
  if(!available()){blocked();return;}
  if(request==="setup"){setup();return;}
  if(request==="voice"){setup("voice");return;}
  if(request==="listen"&&english()&&ready()){listen();return;}
  setup("inactive");
}
function readShortcut(bytes){return new TextDecoder().decode(Uint8Array.from(atob(bytes),c=>c.charCodeAt(0)));}
