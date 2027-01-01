/* One temporary branch of the orb. Learned values remain plain text. */
function learningBranch318(body,device,enabled,reopen,goal,draftText=""){
  const buttonAt=(el,title,run)=>button(el,title,()=>{try{run();}catch(e){toast(e.message);}},"flow-link");
  const section=(title,opened=false)=>{
    const d=add(body,"details","","flow-evidence");
    add(d,"summary",title);d.open=opened;return d;
  };
  const entry=(box,title,value="",tag="input")=>{
    const f=add(box,tag,"","skill-data");f.placeholder=title;f.setAttribute("aria-label",title);
    f.value=value;f.spellcheck=false;f.autocomplete="off";return f;
  };
  const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  let state;
  try{state=device.open();}catch{
    add(body,"p","I couldn’t validate the archive. I haven’t used its contents.");return;
  }
  const {token,data}=state;
  const last=data.recent[0];
  add(body,"h2","Learning lab");
  const count=data.practice.length+data.custom.length;
  add(body,"p",count+" saved "+(count===1?"procedure":"procedures")+" · "+data.round+" practice "+(data.round===1?"round":"rounds"));
  if(last){
    const learned=data.practice.find(e=>e.name===last.name);
    if(last.ok&&learned){
      add(body,"strong",last.name+" · 32/32 unseen examples");
      add(body,"p",learned.rule);
      add(body,"small","Four starting examples · "+(learned.used-4)+" extra probes · "+learned.initialErrors+" exceptions found.");
    }else add(body,"p",last.name+" · "+last.reason);
  }
  if(enabled){
    const bar=grid(body,"flow-actions");
    buttonAt(bar,"Learn next",()=>{device.advance(seed(),true);reopen("latest");});
    add(body,"small","Next · "+device.next(data)+". I practice on local tools and simulated controls about every six hours while visible.");
  }else add(body,"small","Practice paused. Resume independent study to continue. Saved procedures still work.");
  const practice=section("Test a saved procedure",goal==="latest");
  if(!count)add(practice,"p","Run a practice round or save a guide first.");
  else{
    const options=data.custom.slice().reverse().concat(data.practice.slice().reverse());
    const select=entry(practice,"Procedure","","select");
    for(const skill of options)add(select,"option",skill.name).value=skill.name;
    if(last?.ok&&goal==="latest")select.value=last.name;
    const hint=add(practice,"small"),input=entry(practice,"Input to transform"),output=add(practice,"p");
    const more=add(practice,"small");
    output.setAttribute("role","status");
    function refresh(){
      const item=options.find(x=>x.name===select.value);
      input.value=item.sample||"";hint.textContent=item.sample?"Try a new value using the same structure.":"Use the same pattern as your guide.";
      output.textContent="";more.textContent=item.rule;
      if(item.branches?.length)more.textContent+=". "+Practice318.replay(item).explain.join(". ");
    }
    refresh();select.onchange=refresh;input.maxLength=128;
    const controls=grid(practice,"flow-actions");
    buttonAt(controls,"Apply",()=>{
      const result=device.use(select.value,input.value);
      output.textContent=result.value??result.reason;
    });
    buttonAt(controls,"Forget procedure",()=>{
      if(confirm("Forget this procedure and its examples here?")){device.forget(select.value,token);reopen();}
    });
  }
  const guide=section("Learn from a guide",goal==="guide");
  add(guide,"small","Paste 8–64 different input → output examples. Keep one per line. Plain paragraphs are ignored. The last quarter can reject a rule but can’t teach it.");
  const name=entry(guide,"Procedure name"),text=entry(guide,"Worked examples","","textarea");
  text.rows=5;text.maxLength=24000;name.maxLength=31;
  const actions=grid(guide,"flow-actions"),area=add(guide,"div");
  const dirty=()=>area.replaceChildren();text.oninput=dirty;name.oninput=dirty;
  buttonAt(actions,"Try guide",()=>{
    dirty();name.value="label";
    text.value="Inventory naming examples\nLake-4 → LAKE/004\ngreen-32 → GREEN/032\nRuBy-501 → RUBY/501\nnorth-67 → NORTH/067\nReed-6 → REED/006\nCOast-19 → COAST/019\nblue-9 → BLUE/009\nOlive-41 → OLIVE/041";
  });
  function checkGuide(){
    dirty();
    try{
      const draft=device.candidate(Induction318.parse(text.value)),m=draft.model;
      if(!m.ok){add(area,"p",m.reason);return;}
      add(area,"p",m.rule);
      add(area,"small",m.used+" learning examples · "+m.stats.correct+"/"+m.stats.total+" reserved checks passed. Predictions are local text only.");
      const probe=entry(area,"New input"),out=add(area,"p"),row=grid(area,"flow-actions");
      buttonAt(row,"Test input",()=>{out.textContent=m.predict(probe.value)??"No reliable answer for this input.";});
      buttonAt(row,"Save procedure",()=>{
        if(confirm("Save the examples and procedure in this browser? These records are not encrypted separately.")){
          device.remember(name.value,draft);reopen("saved");
        }
      });
    }catch(e){add(area,"p",e.message);}
  }
  buttonAt(actions,"Check guide",checkGuide);
  if(draftText){text.value=draftText;checkGuide();guide.scrollIntoView({block:"start"});}
  const challenge=section("Reasoning simulator",goal==="plan");
  if(data.machine){
    const {n}=data.machine;
    const label=v=>v.toString(2).padStart(n,"0");
    add(challenge,"p","An unfamiliar machine with "+n+" switches. I learn the controls by testing one change at a time.");
    const start=entry(challenge,"Start switches",label(0)),end=entry(challenge,"Goal switches",label(2**n-1));
    const box=add(challenge,"div");
    buttonAt(challenge,"Find shortest plan",()=>{
      box.replaceChildren();
      if(![start,end].every(f=>f.value.length===n&&/^[01]+$/.test(f.value))){add(box,"p","Use "+n+" zeros or ones in each box.");return;}
      const test=device.machine(data);
      if(!test){add(box,"p","I couldn’t reproduce the earlier result.");return;}
      const steps=Reason318.plan(test.model,parseInt(start.value,2),parseInt(end.value,2));
      if(!steps){add(box,"p","No path found.");return;}
      add(box,"strong",steps.length+" steps · simulation only");
      steps.forEach((s,i)=>add(box,"p",(i+1)+". "+s.action+" → "+label(s.state)));
      add(box,"small",test.probes+" experiments · "+test.correct+"/"+test.fresh+" unseen transitions · "+test.goals+"/32 simulated goals.");
    });
  }else add(challenge,"p","Run a practice round to learn a machine.");
  const log=section("Evidence and controls",goal==="log");
  add(log,"p","Ask “Format date 2028-03-14 in Dutch” or “Format list Ana, Luis, Isabel in Spanish”. I learn the format using generated examples. Words stay in their original language.");
  add(log,"p","Date and list examples come from your device’s formatters. My learned procedures answer independently. Simulation scores are separate from the original 64 tasks.");
  for(const item of data.recent)add(log,"small",item.name+" · "+(item.ok?"passed":"blocked")+" · "+item.level+" switches · "+item.goals+"/32 goals · "+item.correct+"/"+item.fresh+" transitions");
  if(data.round||count)buttonAt(log,"Clear learning lab",()=>{
    if(confirm("Delete this lab’s practice history, saved procedures and examples? Other Auron data stays.")){
      device.clear(token);reopen();
    }
  });
  if(goal==="saved"){practice.open=true;add(practice,"small","Procedure saved. Try it above.");}
}
