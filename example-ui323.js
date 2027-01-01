function examplesBranch323(body,tutor,enabled,reopen,talkReply,draft=""){
  const E=ExampleEngine323;
  const btn=(p,name,fn)=>button(p,name,()=>{try{fn();}catch(e){toast(e.message);}},"flow-link");
  add(body,"h2","Learn from examples");
  add(body,"p","Ask me a question, then change one value. I’ll show which numbers I used.");
  const presets=grid(body,"flow-actions");
  const sample=q=>btn(presets,q,()=>{tutor.reset();const r=tutor.turn(q);if(r)talkReply(q,r,false);});
  sample("I paid 30 and sell for 75. What’s my margin?");
  sample("I have 120 saved and want 600, saving 40 every week. How long?");
  const details=add(body,"details","","flow-evidence");
  const tasks=tutor.get().tasks;
  add(details,"summary",tasks.filter(t=>t.verified).length+" of "+tasks.length+" lessons passed checks");
  for(const t of tasks){
    const first=t.examples[0];
    add(details,"strong",t.name);
    add(details,"p",first.text+" → "+first.y+" "+t.unit);
    add(details,"small",t.verified?t.formula.show(t.fields)+" · 3 checks passed":"Unavailable. Check failed.");
  }
  add(body,"h2","Teach a calculation");
  add(body,"small","Use 8–32 lines with two or three numbers in the same order. End each with => and the answer. I’ll check the last three separately. Use non-sensitive examples.");
  const text=add(body,"textarea","","skill-data");
  text.rows=6;text.maxLength=6000;text.spellcheck=false;text.autocomplete="off";
  text.setAttribute("aria-label","Worked questions");
  const query=add(body,"textarea","","skill-data");
  query.rows=2;query.maxLength=350;query.setAttribute("aria-label","New question");
  query.placeholder="Ask with the same wording and new numbers";
  const bar=grid(body,"flow-actions"),area=add(body,"div");
  let initial="";
  try{initial=tutor.raw();text.value=initial;}catch{add(area,"p","Cannot read this device’s lesson.");}
  area.setAttribute("role","status");
  query.oninput=text.oninput=()=>area.replaceChildren();
  function check(){
    area.replaceChildren();
    try{
      const data=text.value,l=E.lesson(data);
      const r=l.try(query.value);
      add(area,"strong",r?"Answer · "+r.answer:"Lesson checked");
      add(area,"p",r?r.method:"Try the same wording and different numbers. Some questions may fit conflicting calculations.");
      if(enabled&&initial!==data)btn(area,"Save lesson on device",()=>{
        if(text.value!==data||!confirm("Save these worked questions in this browser? This replaces your previous personal lesson."))return;
        tutor.save(data,initial);reopen();
      });
    }catch(e){add(area,"p",e.message);}
  }
  btn(bar,"Try a lesson",()=>{
    text.value=["3 trays of 5 plus 2 loose => 17","8 trays of 4 plus 7 loose => 39","2 trays of 7 plus 4 loose => 18",
      "4 trays of 9 plus 1 loose => 37","5 trays of 6 plus 3 loose => 33","7 trays of 3 plus 8 loose => 29",
      "9 trays of 2 plus 6 loose => 24","6 trays of 8 plus 5 loose => 53"].join("\n");
    query.value="12 trays of 6 plus 4 loose";check();
  });
  btn(bar,"Check lesson",check);
  if(draft){text.value=draft;check();text.scrollIntoView({block:"start"});}
  if(initial)btn(bar,"Forget lesson",()=>{if(confirm("Forget this device’s personal lesson?")){tutor.clear();reopen();}});
  add(body,"small","One personal lesson stays in this browser after you save it. Start a request with “use lesson” followed by the new question. Review answers before acting.");
}
