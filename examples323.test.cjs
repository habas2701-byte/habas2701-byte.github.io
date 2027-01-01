const test=require("node:test"),assert=require("node:assert/strict");
const fs=require("node:fs"),vm=require("node:vm");
const {app}=require("./speech-fixture.cjs");
const files=["demonstrations323.js","example-engine323.js","example-dialogue323.js","example-ui323.js"];
const read=f=>fs.readFileSync(f,"utf8");
const src=files.map(read).join("\n");
const {tutor,E,C}=vm.runInThisContext("(()=>{"+read("spoken-request.js")+"\n"+src+
  "\nreturn {tutor:(db,clock)=>exampleTutor323(()=>db,SpokenRequest.clean,clock),E:ExampleEngine323,C:Demonstrations323}})()");
const one=tutor(null);
function ask(q){one.reset();return one.turn(q);}
test("local training and checks are in the release and the held-out questions replay",()=>{
  assert(app.includes(src));assert(!/\b(fetch|sendBeacon|eval|XMLHttpRequest|Function|WebSocket|importScripts|innerHTML)\b/.test(src));
  const {tasks}=one.get();
  assert.equal(tasks.length,8);
  for(const t of tasks){
    assert(t.verified,t.name);
    for(const row of t.examples.slice(-3)){
      const answer=ask(row.text);
      assert.equal(answer?.value,row.y,row.text+" returned "+answer?.answer);
    }
  }
});
test("the learned calculation depends on the worked answers, not the name",()=>{
  const changed=structuredClone(C);
  const ad=changed.find(t=>t.name==="Ad return");
  for(const row of ad.samples)row[2]=row[1][0]+row[1][1];
  const m=E.build(changed).tasks.find(t=>t.name===ad.name);
  assert(m.verified);assert.equal(m.formula.predict([60,5]),65);
  ad.samples.at(-1)[2]++;
  assert.throws(()=>E.build(changed),/verify/);
});
test("wording, speech and amount order change independently",()=>{
  for(const [q,y] of [
    ["My goal is 600, I have 120 and save 40 weekly",12],
    ["I have 120 saved and want 600, saving 40 every week. How long?",12],
    ["I paid thirty and sell for seventy five. What's my margin?",60],
    ["price 75 cost 30 markup",150],
    ["ROAS for $1000 in sales on $200 in ad spend",5],
    ["What is my ROAS if ad spend was 220 and revenue was 880",4],
    ["Cash runway cash 5000 expenses 1500 income 500",5],
    ["Conversion orders 15 visitors 300",5],
    ["We have 47 guests and 6 seats per car, how many cars?",8],
    ["86 pages done in a 421 page novel with 23 pages a day",15],
    ["How many trips do I need to carry 63 parcels if the car fits 8?",8],
    ["What margin will I get paying 28 and charging 80?",65],
    ["There are 450 pages, 50 done and I manage 25 per day",16]
  ])assert.equal(ask(q)?.value,y,q);
});
test("follow-ups use a single scenario, expire and do not write personal questions",()=>{
  let now=1;const a=tutor({setItem:assert.fail},()=>now);
  assert.equal(a.turn("cost 30 price 75 gross margin").value,60);
  assert.equal(a.turn("What about markup?").value,150);
  assert.match(a.turn("What if 50?").answer,/Which value/);
  assert.equal(a.turn("What if cost was 25?").value,200);
  assert.match(a.turn("Why?").answer,/75.*25/);
  now+=310000;assert.equal(a.turn("cost 10"),null);
  a.turn("cost 30 price 75 margin");a.turn("Hello");assert.equal(a.turn("and cost 45"),null);
  a.turn("Cash runway cash 5000 expenses 500 income 800");
  assert.match(a.turn("income 900").answer,/declining/);
});
test("reject conflicting requests, zero denominators and extra costs",()=>{
  for(const q of ["Margin €70 price and $40 cost","Margin on cost 0 price 0","ROAS 400 revenue spend 0",
    "I have 86 pages and 421 pages and 23 pages. How many days?",
    "I have 50 saved, need 150 and save 10 a month","margin cost 40 price 50 tax 5","margin and markup cost 10 price 30",
    "price 75 cost -30 margin","give me the net margin if cost 20 and price 70","margin 20 and 40",
    "price 2,500 cost 300 markup","I have 42 and save 8 weekly"])assert.equal(ask(q)?.value,undefined,q);
  for(const q of ["calculate price for 12 boxes and 6 items","search ROAS revenue 30 spend 10",
    "use skill quote with 3, 5, 6","transfer demo","remind me to save 30 at 10","call Ben about 5 seats at 8"])assert.equal(ask(q),null);
});
const rows=["2 packs of 3 plus 8 spare => 14","9 packs of 4 plus 5 spare => 41","8 packs of 4 plus 3 spare => 35",
  "7 packs of 2 plus 9 spare => 23","3 packs of 7 plus 4 spare => 25","8 packs of 6 plus 1 spare => 49",
  "5 packs of 6 plus 2 spare => 32","9 packs of 3 plus 8 spare => 35"];
test("a new personal skill can be recalled, recomputed and erased without a server",()=>{
  const l=E.lesson(rows.join("\n"));
  const v="11 packs of 4 plus 3 spare";
  assert.equal(l.try(v).value,47);
  assert.equal(l.try(v.replace("plus","minus")),null);
  const m=new Map(),db={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
  assert.equal(tutor(db).turn(v),null);assert.equal(m.size,0);
  tutor(db).save(rows.join("\n"),"");
  assert.equal(tutor(db).turn("use lesson "+v).value,47);
  assert.throws(()=>tutor(db).save(rows.join("\n"),""),/changed/);
  assert(!JSON.stringify([...m]).includes(v));tutor(db).clear();assert.equal(m.size,0);
});
test("reject repeated, executable or contradictory evidence",()=>{
  for(const bad of [rows.slice(0,7),[...rows,rows[0]],[...rows,"alert(23) plus 2 of 6 => 13"],
    [...rows,"10 packs of 2 plus 1 spare => 23"]])assert.throws(()=>E.lesson(bad.join("\n")));
});
