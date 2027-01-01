(() => {
  function retry(){
    const elem=document.getElementById("load-state");
    if(!elem)return;
    const link=document.createElement("a");
    link.href="/?retry="+Date.now();
    link.textContent="Try again";
    elem.replaceChildren("Auron is still loading. Check your connection.",link);
  }
  window.addEventListener("error",event=>{
    if(event.target instanceof HTMLScriptElement)retry();
  },true);
  setTimeout(retry,45000);
})();
