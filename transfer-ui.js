/* One temporary branch. Automatic measurement uses generated inputs only. */
function transferBranch322(body,device,enabled,reopen,example=false,draft=""){
  const T=Transfer322;
  const btn=(p,title,fn)=>button(p,title,()=>{try{fn();}catch(e){toast(e.message);}},"flow-link");
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const status=add(body,"p");
  let snapshot;
  try{
    if(enabled)device.practice(seed());
    snapshot=device.open();
  }catch{
    status.textContent="The skill archive could not be checked.";
    btn(body,"Clear transfer skills",()=>{if(confirm("Clear transfer examples and measurements?")){device.clear();reopen();}});
    return;
  }
  const {skills,token,d}=snapshot;
  status.textContent=d.last||"No checked measurements yet.";
  add(body,"h2","Fill missing values");
  add(body,"small","Paste a numeric table with 1–4 inputs and a result. Use at least six complete rows. Put ? in one column for new cases. Nothing leaves this device.");
  const text=add(body,"textarea","","skill-data");
  text.rows=5;text.maxLength=24000;text.spellcheck=false;text.autocomplete="off";
  text.setAttribute("aria-label","Transfer examples");
  text.placeholder="width,height,price\n3,4,29\n…\n6,8,?";
  const bar=grid(body,"flow-actions"),area=add(body,"div");
  area.setAttribute("role","status");
  text.oninput=()=>area.replaceChildren();
  function solve(){
    area.replaceChildren();
    const raw=text.value;
    try{
      const r=device.solve(raw);
      const {task,m}=r;
      for(const row of r.answers){
        add(area,"p","Row "+row.line+" · "+task.target+" · "+(row.value===null?"No answer. Rules disagree or input out of range.":
          T.fmt(row.value)+(row.outside?" · outside fitting range":"")));
      }
      add(area,"strong",m.parent?"Reused "+m.parent:m.methods?"Combined a practice rule · "+m.source:
        m.source?"Combined calculations":m.symbolic?"Found by extended formula search":"Learned from this table");
      add(area,"p",r.rule);
      add(area,"small",m.used+" fitting rows · "+m.held+" reserved checks passed. Inferred values can be wrong.");
      if(enabled)btn(area,"Save skill on device",()=>{
        if(text.value!==raw||!confirm("Keep the completed examples on this device for reuse? No predictions will be saved."))return;
        device.remember(raw,r.token);reopen();
      });
    }catch(e){add(area,"p",e.message);}
  }
  const demo=()=>{
    text.value="height,quote,rate,width\n4,29,2,3\n12,95,3,5\n15,205,5,8\n24,61,1,7\n12,149,4,9\n5,185,6,12\n8,?,2,6";
    solve();
  };
  btn(bar,"Check table",solve);btn(bar,"Try a quote",demo);
  if(draft){text.value=draft;solve();}
  else if(example)demo();
  const details=add(body,"details","","flow-evidence");
  add(details,"summary",skills.length+" saved skills · "+d.round+" measurement rounds");
  add(details,"small",enabled?"I measure a new path or recheck an earlier rule every six hours while visible. Pause in Independent study.":"Automatic measurement and saving are paused.");
  if(enabled)btn(details,"Measure next",()=>{device.practice(seed(),true);reopen();});
  for(const s of skills){
    add(details,"strong",s.name+" · "+s.held+" checks");
    add(details,"p",s.rule);
    add(details,"small","Try “Calculate "+s.name+" with "+s.fields.map((f,i)=>f+" "+(i+3)).join(", ")+"”.");
    btn(details,"Forget "+s.name,()=>{
      if(confirm("Forget this skill? Automatic measurements can be learned again.")){device.forget(s.name,token);reopen();}
    });
  }
  if(skills.length)btn(details,"Clear transfer skills",()=>{
    if(confirm("Forget all transfer skills? Automatic practice can learn paths again.")){
      device.clear();area.replaceChildren();details.remove();status.textContent="Transfer skills cleared.";
    }
  });
}
