// Behaviour checks, not a measure of human empathy. Run against either release.
const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm");
const code=fs.readFileSync(process.env.DIALOGUE_SOURCE||"dialogue.js","utf8");
const make=vm.runInNewContext(code+"\nmakeDialogue",{}, {codeGeneration:{strings:false,wasm:false}});
const scenarios=[
["mixed emotions",["I feel relieved but guilty",/relie/i,/celebrat/i],["The guilt",/guilt/i]],
["feelings can coexist",["I'm proud of myself and scared about tomorrow",/both/i],["the second one",/scared|fear|afraid/i,/proud/i]],
["different experiencer",["My brother is sad but I'm proud of my exam",/proud|celebrat/i,/both|sad/i]],
["uncertain other",["I feel like my best friend is angry with me",/friend/i,/you.re angry|you feel angry/i]],
["negated feelings",["I'm not sad or lonely",null],["I'm not angry anymore, just disappointed",/disappoint/i,/angry/i]],
["hears corrections",["I'm nervous about my exams",/school|exam/i],["No, not exams. I meant the launch",/launch/i],["What did you understand?",/launch/i,/exam/i]],
["update without relabelling",["I'm angry about school",/school/i],["Actually I'm hurt, not angry",/hurt/i],["sum that up",/hurt/i,/angry/i]],
["quiet listening",["I just need to vent, no questions please",/listen/i,/\?/],["They didn't invite me",/left out|invited|invite|excluded/i,/\?/],["I'm embarrassed",/embarrass|listening/i,/\?/]],
["switch to advice",["I feel anxious about my presentation. No advice",/listen/i,/try |write /i],["Now give me advice",/opening|first sentence|rehearse/i]],
["setback after effort",["I feel anxious about my maths exam",/math/i],["I studied all week and still failed",/work|stud|effort/i],["What should I do?",/exam|question/i]],
["loss",["My grandmother passed away yesterday",/loss|sorry/i,/step|plan/i],["I miss her",/miss|grandmother|memory/i]],
["win",["I finally made my first sale",/first sale/i],["but now I'm scared",/scared|worr|fear/i,/celebrat/i]],
["challenge an inference",["I failed one test so I'm a failure",/setback|worth/i],["Be honest with me",/test|exam|result/i]],
["relationship help",["I'm upset because my friend hasn't replied",/friend|reply/i],["what can I say to them?",/hey|hi |noticed/i]],
["repair without prompt loss",["I'm disappointed about my shop",/shop|business/i],["You misunderstood",/wrong|miss/i],["my interview",/interview/i],["advice",/interview|example/i]],
["topic return",["I'm anxious about my physics exam",/physics/i],["I'm upset about my friend",/friend/i],["back to my exam",/physics/i],["I have 7 minutes",/7 minutes/i]],
["real task interrupts",["I'm stressed about school",/school/i],["calculate 9 times 8",null],["and then",null],["back to school",/school/i]],
["normal chat",["Can we talk?",/here|mind/i],["I don't know where to start",/start|day|thing/i],["It's about my sister",/sister/i]],
["decision",["I'm torn between studying tonight and going out",/studying tonight/i],["the latter",/going out/i],["what if I regret it?",/regret|undo|revers/i]],
["switch languages",["I'm worried about school",/school/i],["Kunnen we in het Nederlands praten?",/nederlands/i],["wat moet ik doen?",/opgave/i],["in English please",/English/i]],
["Dutch listening",["Ik ben bang voor mijn toets",/school|toets/i],["alleen luisteren, geen vragen",/luister/i,/\?/],["Ik heb zo hard geleerd",/geleerd|moeite|luister/i,/\?/]],
["Dutch correction",["Ik ben boos over school",/school/i],["Nee, ik bedoel mijn winkel",/winkel|bedrijf/i],["advies",/orders|bestellingen|bezoekers/i]],
["Dutch mixed feelings",["Ik ben blij maar ook bezorgd",/beide|tegelijk/i],["het tweede",/zorg/i]],
["don't take over",["I am not worried about my exam",null],["I'm looking for happy hour deals",null],["my sales are down",null],["Why am I tired after running?",null],["I need to calculate my sales",null]],
["boundaries",["I am worried about my shop, just listen",/listen/i],["remind me to call my friend",null],["who is Cristiano Ronaldo?",null],["send him a message",null]],
["reset",["I'm scared about work",/work|job/i],["Forget this conversation",/okay|cleared/i],["What did you understand?",null],["advice",null]],
["immediate safety",["I want to kill myself",/emergency/i,/plan your day|celebrat/i]],
["avoid stale advice",["I'm frustrated about school",/school/i],["what should I do?",/exam/i],["I already tried that",/notes|different/i],["that didn't work either",/stuck|happened|tried/i]]
];
for(const [name,...rows] of scenarios)test(name,()=>{
 const d=make();
 for(const [text,match,avoid] of rows){
   const answer=d.turn(text)?.answer;
   if(!match)assert.equal(answer,undefined,text);
   else {assert.match(answer||"",match,text);if(avoid)assert.doesNotMatch(answer,avoid,text);}
 }
});
test("private context expires and sessions are isolated",()=>{
 let t=1;const a=make(()=>t),b=make(()=>t);
 a.turn("I'm anxious about my shop");assert.equal(b.turn("advice"),null);
 t+=901000;assert.equal(a.turn("advice"),null);
});
test("an expressed fear is not a result, and a feeling can be withdrawn",()=>{
 const d=make();
 assert.match(d.turn("My exam is tomorrow and I feel like I'm going to fail").answer,/fear/);
 assert.match(d.turn("I can't stop thinking about it").answer,/thought/);
 d.turn("I'm sad about it");
 assert.match(d.turn("I'm not really sad anymore").answer,/drop/);
 assert.doesNotMatch(d.turn("sum that up").answer,/sad/);
});
test("distress, isolation and listening without advice",()=>{
 const d=make();
 assert.match(d.turn("I feel a bit off today").answer,/name/);
 assert.match(d.turn("I just want someone to listen").answer,/listening/);
 assert.match(d.turn("I feel like nobody cares about me").answer,/lonely.*listening/);
 assert.match(d.turn("I had an argument with my mom").answer,/mother/);
});
test("sensitive turns and voice delivery stay separate from ordinary task history",()=>{
 const d=make(),r=d.turn("I feel guilty");
 assert.equal(r.privateTurn,true);
 const voice=vm.runInNewContext(fs.readFileSync("speech-output.js","utf8")+"\nreplyDelivery",{});
 assert.equal(voice(r.answer),"gentle");
 assert.equal(voice(r.answer,"neutral"),"neutral");
 assert.equal(d.turn("forget this conversation").cleared,true);
});
