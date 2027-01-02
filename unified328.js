/* One local decision path. Method proposals see fitting rows only. A review
   can reject a candidate but cannot switch it to another method. */
const Unified328=(()=>{
  "use strict";
  const fmt=x=>String(+x.toPrecision(10));
  const numeric=x=>typeof x==="string"&&/^[+-]?\d+(\.\d+)?$/.test(x)&&Math.abs(+x)<=1e10;
  // Three views of an unknown cutoff. A median prevents a single prior
  // from placing the estimate beyond the other two. Preserve the full gap.
  function propose(B,E,training){
    const base=B.fit(training,"central");
    if(!base.ok)return base;
    const integrated=E.propose(B,training,"conservative");
    const views=base.model.pool.map((g,i)=>g.field==null?null:
      [(g.lo+g.hi)/2,base.centers[i],integrated.centers[i]]);
    const centers=views.map(v=>v?v.slice().sort((a,b)=>a-b)[1]:null);
    return {...base,method:"consensus",centers,views};
  }
  function decision(table,draft){
    const {fields,target,rows}=table,used=draft.used,held=rows.length-used;
    const predict=x=>{
      const p=Boundary43.predict(draft,x);
      if(!p.estimated)return p;
      const i=draft.model.pool.findIndex(g=>g.field===p.field&&g.lo===p.range[0]&&g.hi===p.range[1]);
      if(i<0)return p;
      const g=draft.model.pool[i],votes=draft.views[i].map(c=>+x[p.field]<=c?g.left:g.right);
      const support=votes.filter(v=>v===p.value).length;
      const z=+x[p.field],a=(g.lo+z)/2,b=(z+g.hi)/2;
      const witness=a>g.lo&&a<z&&b>z&&b<g.hi?
        " For example, a cutoff of "+fmt(a)+" gives "+g.right+" here, while "+fmt(b)+" gives "+g.left+". Both fit the training rows.":"";
      return {...p,support,witness,why:p.why+" "+support+" of 3 estimates agree. This count doesn’t measure certainty."};
    };
    const pool=draft.model.pool;
    const rule=pool.map(g=>g.field===undefined?"Group by "+fields[g.category]:
      (g.gate?"Exception for "+fields[g.gate.i]+" = "+g.gate.v+". ":"")+fields[g.field]+" changes between "+fmt(g.lo)+" and "+fmt(g.hi)).join(". ");
    const m={fields,target,used,held,extra:0,kind:"policy",source:"Cutoff comparison"};
    const missed=rows.slice(used).filter(r=>predict(r.slice(0,-1)).value!==r.at(-1)).length;
    if(missed)return {...m,ok:false,reason:"I missed "+missed+" of "+held+" reserved checks. I blocked this estimate."};
    return {...m,ok:true,rule,predict};
  }
  const mark="AURON-DECISION/1\n",math="AURON-CALC/1\n";
  function pack(skill,text){
    if(skill.report)return Independent326.mark+text;
    if(["policy","combined"].includes(skill.kind))return mark+text;
    if(skill.kind==="program")return math+JSON.stringify({rule:skill.rule,methods:skill.methods??[]})+"\n"+text;
    return text;
  }
  // A new decision never sees stored tasks, practice rows, parent rules
  // or feedback. Only the arithmetic vocabulary crosses this boundary.
  function policy(table){
    const used=Math.floor(table.rows.length*.75);
    const train=table.rows.slice(0,used);
    const draft=propose(Boundary43,Estimate326,{...table,rows:train});
    if(draft.ok)return decision(table,draft);
    if(used>=12)return Strategy325.policy(table,train,table.rows.slice(used),Cognition327.features);
    return {ok:false,used,held:table.rows.length-used,fields:table.fields,target:table.target,reason:draft.reason};
  }
  function learn(table,context={}){
    Independent40.validate(table);
    const {rows}=table,n=Math.min(rows.length,48),train=rows.slice(0,Math.floor(n*.75));
    const numbers=train.every(r=>r.every(numeric))&&new Set(train.map(r=>r.at(-1))).size>3;
    if(!numbers&&rows.length<=48)return policy(table);
    if(!numbers)return Independent326.replay(table);
    // Acquire evidence only from the same input partition. Neural fallback
    // is allowed only if no exact proposal fits, never after a review veto.
    return Cognition317.discover(table,context.parents||[],context.history||[],Strategy325,null,context.search);
  }
  function activate(strategies,cognition,discovery){
    const first=Cognition327.transfer(Strategy325.extend(Cognition317.symbolic,strategies),cognition);
    return typeof Discovery331==="undefined"?first:Discovery331.extend(first,discovery);
  }
  function unpack(record){
    if(record.startsWith(math)){
      const end=record.indexOf("\n",math.length);
      if(end<0||end-math.length>3000)throw Error("Invalid stored method.");
      return {mode:"math",snapshot:JSON.parse(record.slice(math.length,end)),text:record.slice(end+1)};
    }
    if(record.startsWith(mark))return {mode:"decision",text:record.slice(mark.length)};
    if(record.startsWith(Independent326.mark))return {mode:"archive",text:record.slice(Independent326.mark.length)};
    return {mode:"legacy",text:record};
  }
  function saved(record,parents=[],history=[]){
    const {mode,text,snapshot}=unpack(record),table=Independent40.parse(text);
    if(mode==="decision")return learn(table);
    if(mode==="math"){
      const empty={open:()=>({programs:new Map()})},search=activate(empty,empty);
      if(!snapshot?.methods)throw Error("Missing method set.");
      const m=Cognition317.learn(table,[],false,(X,Y,f)=>search(X,Y,f,snapshot.methods));
      if(!m.ok||m.kind!=="program"||m.rule!==snapshot.rule)throw Error("The stored calculation no longer agrees.");
      return m;
    }
    // No silent re-estimation of an approved older rule.
    return Cognition317.discover(table,parents,history,Strategy325,mode==="archive"?Independent326:null);
  }
  function recall(records,subject,values,transfer){
    if(!Array.isArray(records)||records.length>6)throw Error("Invalid history.");
    const matches=records.filter(r=>{
      if(typeof r!=="string"||r.length>100000)throw Error("Invalid history.");
      const {mode,text}=unpack(r);
      return mode!=="legacy"&&Independent40.parse(text).target.toLowerCase()===subject.toLowerCase();
    });
    if(!matches.length)return {answer:"I don’t have a saved history for that outcome."};
    if(matches.length>1)return {answer:"Several histories match. Choose one in Independent learning."};
    const m=saved(matches[0]);
    if(!m.ok)return {answer:m.reason};
    // A checked local calculation can supply one input. No expression
    // evaluation or command dispatch. Refuse out-of-range intermediates.
    const steps=[];
    const spoken=values.match(/^(?:using )?([\p{L}][\p{L}\d _.-]{0,30}?) with ([\d., +\-and]+)$/iu);
    if(spoken)values=spoken[1]+"("+spoken[2].replace(/\s+and\s+/ig,",")+")";
    const expanded=values.replace(/(^|,\s*|\s+and\s+)([\p{L}][\p{L}\d _.-]{0,30})\(([^()]*)\)(?=\s*(?:,|and\b|$))/giu,(_,separator,name,raw)=>{
      const args=raw.split(",").map(s=>s.trim());
      const skill=transfer.open().skills.find(s=>s.name===name.trim().toLowerCase());
      if(!skill||skill.fields.length!==args.length||!args.every(numeric))throw Error("Unverified skill.");
      const x=args.map(Number),v=skill.predict(x);
      if(!Number.isFinite(v)||skill.outside(x))throw Error("Unverified intermediate.");
      steps.push(skill.name+" = "+fmt(v));
      return separator+String(v);
    });
    const xs=expanded.split(/\s*,\s*|\s+and\s+/i);
    if(xs.length!==m.fields.length)return {answer:"Give these inputs in order · "+m.fields.join(", ")+". "};
    const p=m.predict(xs);
    const label=(steps.length?steps.join(", ")+" → ":"")+m.target+" · ";
    return {answer:p.value===null?p.why:(p.estimated?"Estimate · ":"")+label+p.value+". "+p.why,
      method:[...steps,m.rule,"Passed "+m.held+" reserved checks."].join(" · ")+(p.witness||""),privateTurn:true};
  }
  // Common read-only resolver for speech and text. Device permissions,
  // network requests and all writes stay outside this layer.
  function create({dialogue,tutor,transfer,procedures,search,methods,study,clock=Date.now}){
    let active=null;
    function prediction(request,read){
      const previous=active&&clock()>=active.time&&clock()-active.time<300000?active:null;
      active=null;
      const next=previous&&request.match(/^(?:what about|and|how about)\s+([+\-]?\d.*)$/i);
      const why=previous&&/^(?:why|explain that|how did you decide|show the math)[?.!]*$/i.test(request);
      const explicit=request.match(/^predict (.{1,36}?) (?:for|with) (.{1,420})$/i);
      if(!explicit&&!next&&!why&&!/^predict\b/i.test(request))return null;
      if(!explicit&&!next&&!why)return {answer:"Try “Predict delivery for 18.4” with a saved table.",privateTurn:true};
      try{
        const subject=explicit?explicit[1]:previous.subject;
        const values=(explicit?explicit[2]:next?next[1]:previous.values).replace(/[?!]$/,"");
        const result=recall(read(),subject,values,transfer);
        if(result.method)active={subject,values,time:clock()};
        return {...result,answer:why&&result.method?result.method:result.answer,privateTurn:true};
      }catch{return {answer:"I couldn’t verify the saved rule or its inputs. Check the names and use values within the calculation’s observed range.",privateTurn:true};}
    }
    function local(request,normalized){
      const support=/^use lesson\b/i.test(request)?null:dialogue.turn(request);
      if(support){tutor.reset();return support;}
      let calculation;
      try{calculation=transfer.question(normalized);}
      catch{calculation={answer:"I couldn’t verify the stored calculation. Check Transfer lab.",privateTurn:true};}
      if(calculation){tutor.reset();return {subject:"Transfer lab",...calculation,privateTurn:true};}
      return tutor.turn(request);
    }
    function reason(q,state,conversation,today){
      const readers=[
        ()=>Quantities.solve(q,conversation),()=>SoulXVI.respond(state,q,conversation.ctx23,today),
        ()=>Soul.respond(q,state,conversation,today),()=>Dialogue.respond(q,state,conversation,today),
        ()=>ReasonIV.solve(q,conversation),()=>ReasonIII.solve(q,conversation)
      ];
      let unknown;
      for(const read of readers){
        const result=read();
        if(result?.unknown){unknown??=result;continue;}
        if(result?.answer||result?.recap)return result;
      }
      const last=Sage.ask(state,q,today);
      return last?.answer&&last.type!=="unknown"?{...last,label:"Your sources"}:unknown;
    }
    return {
      local,reason,saved,unpack,pack,prediction,reset:()=>{active=null;},
      learn:(table,context)=>learn(table,{...context,search}),
      recall:(records,target,input)=>recall(records,target,input,transfer),
      procedure:(...args)=>procedures.resolve(...args),
      answers:(q,answers)=>SkillLab.fromAnswers(q,answers),
      method:q=>MethodAnswers.answer(q,methods().get,methods().operation),
      proof:q=>study().ask(q,methods().get),
      review:sale=>Ultimate324.review(sale,tutor),
      interpret:(q,state,context)=>OrbAssistant.interpret(q,state,context)
    };
  }
  return {create,activate,learn,propose,mark,saved,recall};
})();
