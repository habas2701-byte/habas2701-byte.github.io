// Separate evaluation prompts. No test cases are shipped in the app.
const fs=require("node:fs"),vm=require("node:vm"),assert=require("node:assert/strict");
const {app}=require("./speech-fixture.cjs");
const src=["demonstrations323.js","example-engine323.js","example-dialogue323.js","spoken-request.js"]
  .map(f=>fs.readFileSync(f,"utf8")).map(code=>{assert(app.includes(code));return code;}).join("\n");
const a=vm.runInThisContext("(()=>{"+src+"\nreturn exampleTutor323(()=>null,SpokenRequest.clean)})()");
const trials=[
  ["How long until I have 760 if I save 38 a week and have saved 113?",18],
  ["Starting with 95 saved I can save 15 per week towards 410",21],
  ["I've saved 145. My savings target is 820. At 45 a week how long?",15],
  ["If I save 19 weekly and I have 53 how long until 700?",35],
  ["How many days to read 380 pages at 18 per day if I finished 57?",18],
  ["86 pages done in a 421 page novel with 23 pages a day",15],
  ["A book of 275 pages with 50 read and 18 pages each day",13],
  ["If I read 12 pages daily how long for a 154 page book with 35 already read?",10],
  ["We need transport for 89 people with 13 seats per bus",7],
  ["How many trips do I need to carry 63 parcels if the car fits 8?",8],
  ["A van fits 17 chairs. How many trips to deliver 97 chairs?",6],
  ["We need to pack 303 items, each box holds 30",11],
  ["Ad spend was 245 and revenue was 980, can you check my ROAS?",4],
  ["What is the ROAS when I generate 1200 in sales spending 300?",4],
  ["What was my return on ad spend if 125 spent brought 500 revenue?",4],
  ["ROAS please, 56 in sales from ads costing 70",0.8],
  ["What is conversion if 36 out of 450 visitors made a purchase?",8],
  ["I had 900 visitors but only 27 orders. Find the conversion rate",3],
  ["Work out conversion for 75 purchases across 1250 visits",6],
  ["Out of 180 clicks I got 9 sales, how was conversion?",5],
  ["What's the gross margin on a product sold for 64 that cost 40?",37.5],
  ["Buying at 18 and selling for 45, what's my margin?",60],
  ["The cost is 60 but the selling price is 48. Margin?",-25],
  ["Figure out the margin if I charge 144 and pay 36",75],
  ["Can you give me markup if the cost was 32 and I charged 80?",150],
  ["Markup if it sells for 61 and I paid 50",22],
  ["I buy for 30 but only sell for 21, calculate my markup",-30],
  ["Find markup for a price of 81 versus a cost of 54",50],
  ["Monthly expenses 2700 cash 7700 income 1600. What is my runway?",7],
  ["I earn 300 monthly, spend 900 and hold 3000 in cash. Runway?",5],
  ["How long will my money last with 8400 cash if I earn 1600 and spend 2400 monthly?",10.5],
  ["Calculate runway on a reserve of 3600 with monthly costs 1800 and revenue 900",4]
];
const fresh=[
  ["I want 960 and have 190 saved. How long if I set aside 35 each week?",22],
  ["At 26 a week how long until 580 if I saved 112 already?",18],
  ["My book is 258 pages long, 72 done. When can I finish at 16 a day?",12],
  ["How many days for 199 pages if I read 13 daily and have finished 43?",12],
  ["We need buses for 256 students. Each bus seats 38.",7],
  ["How many trips will the van make if it fits 24 parcels and I have 249 parcels?",11],
  ["From an ad spend of 180 we made 540. What's our ROAS?",3],
  ["Can you calculate our return on ad spend if revenue was 390 with spend of 120?",3.25],
  ["Conversion for a site with 1440 visitors that got 36 orders",2.5],
  ["I made 84 sales after 700 clicks, what conversion rate is that?",12],
  ["My selling price is 56 but unit cost is 42. Check my margin",25],
  ["What margin will I get paying 28 and charging 80?",65],
  ["What markup did I get if I paid 55 and sold for 66?",20],
  ["Tell me the markup if my price is 160 against a cost of 64",150],
  ["Cash in the bank 4800, expenses 2300, revenue 1700. Runway?",8],
  ["We make 480 but spend 960 monthly and have 2400 cash. What is our runway?",5]
];
const result={correct:0,wrong:0,unanswered:0};
for(const [q,y] of process.argv.includes("--fresh")?fresh:trials){
  a.reset();
  const r=a.turn(q),v=r?.value;
  const verdict=v===undefined?"unanswered":Math.abs(v-y)<1e-6?"correct":"wrong";
  result[verdict]++;
  console.log(JSON.stringify({q,y,answer:r?.answer,verdict}));
}
console.log(JSON.stringify(result));
