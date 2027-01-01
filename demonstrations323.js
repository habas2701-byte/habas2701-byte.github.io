/* Original supervised examples. Letters identify roles, never operations.
   First 5 answers for induction, final 3 for verification. A separate
   test corpus is kept outside the app. */
const Demonstrations323=[
  {
    name:"Savings",cue:"save|saving|savings|saved|sparen|spaar|gespaard",unit:"weeks",
    fields:["goal","saved","weekly"],aliases:["target|sparen|until|reach|towards|want","have|already|gespaard","per week|each week|a week|spaar"],
    samples:[
      ["I want to save A, have B and save C a week. How many weeks?",[500,140,30],12],
      ["I have B saved. How long to reach A saving C each week?",[400,75,25],13],
      ["My savings goal is A, I already have B and save C weekly",[950,150,60],14],
      ["Saving C per week with B saved, when will I have A?",[1200,80,85],14],
      ["How many weeks to save A if I have B and put away C weekly?",[150,32,12],10],
      ["I saved B towards A and can set aside C per week",[100,20,7],12],
      ["I have B and save C a week. How long until A?",[680,120,40],14],
      ["Ik wil A sparen en heb B gespaard. Ik spaar C per week",[630,45,32],19]
    ]
  },
  {
    name:"Reading plan",cue:"page|chapter|pagina",unit:"days",
    fields:["pages","read","daily"],aliases:["book|novel|total|paginas","done|finished|already read|gelezen|completed","per day|a day|each day|dag"],
    samples:[
      ["My book has A pages, I've read B and read C a day. How many days?",[300,60,30],8],
      ["I have read B of A pages and can read C pages per day",[220,45,20],9],
      ["A pages total, B done, C daily. When will I finish?",[140,70,12],6],
      ["If I read C pages a day and already read B of A pages how long?",[80,15,7],10],
      ["How many days for a A page book if I finished B and read C each day?",[440,100,21],17],
      ["I finished B pages of a A page book. At C a day how long?",[360,90,25],11],
      ["A pages, B read, C pages per day",[180,120,12],5],
      ["Mijn boek heeft A paginas, B gelezen en C per dag",[130,23,11],10]
    ]
  },
  {
    name:"Capacity",cue:"capacity|trip|van|bus|box|car|seat|rit|doos",unit:"loads",
    fields:["total","capacity"],aliases:["items|people|passengers|boxes|students|dozen","holds|fits|seats|per trip|per box|per bus|per car|rit"],
    samples:[
      ["How many trips for A boxes if the van holds B?",[53,7],8],
      ["The bus seats B and there are A students. How many buses?",[87,20],5],
      ["A people, B seats per car, how many cars?",[17,4],5],
      ["I have A items and each box holds B. How many boxes?",[35,5],7],
      ["My van can carry B boxes per trip. I have A boxes to move",[98,9],11],
      ["How many trips for A people at B per trip?",[61,10],7],
      ["With B seats per bus how many buses for A people?",[120,40],3],
      ["Hoeveel ritten voor A dozen met B per rit?",[88,12],8]
    ]
  },
  {
    name:"Ad return",cue:"roas|ad return|return ad spend",unit:"×",
    fields:["revenue","spend"],aliases:["sales|generated|made|earned|omzet","spent|cost|ad spend|ads|advertising|uitgaven"],
    samples:[
      ["I spent B on ads and made A in sales. What's my ROAS?",[800,200],4],
      ["Revenue A and ad spend B, calculate ROAS",[340,80],4.25],
      ["My ads cost B and generated A. What is the return on ad spend?",[90,120],0.75],
      ["ROAS for A revenue from B spent",[520,130],4],
      ["Sales A from B on advertising, what's my ROAS?",[2400,500],4.8],
      ["Ad spend B revenue A ROAS",[1150,400],2.875],
      ["ROAS if I earned A and spent B",[150,40],3.75],
      ["Wat is mijn ROAS bij A omzet en B uitgaven?",[4000,800],5]
    ]
  },
  {
    name:"Conversion",cue:"conversion|convert|conversie",unit:"%",
    fields:["orders","visitors"],aliases:["sales|purchases|buyers|customers|bestellingen","visits|sessions|clicks|traffic|bezoekers"],
    samples:[
      ["B visitors and A orders. What is my conversion rate?",[15,300],5],
      ["A sales from B visits, conversion?",[18,800],2.25],
      ["Conversion rate for B sessions with A purchases",[54,900],6],
      ["I got A orders from B clicks. How well did I convert?",[21,120],17.5],
      ["B visitors became A customers. What's the conversion rate?",[132,2400],5.5],
      ["A buyers out of B visitors, what is my conversion?",[33,300],11],
      ["How high is conversion with A orders and B visitors?",[12,320],3.75],
      ["Mijn conversie bij B bezoekers en A bestellingen",[85,500],17]
    ]
  },
  ...["margin","markup"].map((kind,i)=>({
    name:i?"Markup":"Gross margin",cue:kind,unit:"%",
    fields:["price","cost"],aliases:["sell|selling price|charge|sold|sale price","pay|costs|paid|buy|unit cost"],
    samples:[
      ["I sell for A and it costs B. What's my "+kind+"?",[100,80],[20,25][i]],
      ["I pay B and charge A what is my "+kind+"?",[60,30],[50,100][i]],
      ["Calculate "+kind+" with price A cost B",[90,72],[20,25][i]],
      ["Unit cost B selling price A what is the "+kind+"?",[20,25],[-25,-20][i]],
      ["My "+kind+" if I buy at B and sell at A",[150,120],[20,25][i]],
      ["Sale price A and unit cost B. Work out my "+kind,[125,100],[20,25][i]],
      ["I paid B and sold for A what's the "+kind+"?",[40,50],[-25,-20][i]],
      ["What is the "+kind+" for a cost of B and a price of A?",[50,25],[50,100][i]]
    ]
  })),
  {
    name:"Cash runway",cue:"runway|cash last|cash run out|money last",unit:"months",
    fields:["cash","expenses","income"],aliases:["reserve|bank|savings","spend|outgoings|costs|spending","revenue|earn|sales|make"],
    samples:[
      ["Cash A expenses B income C what is our runway?",[6000,1800,800],6],
      ["With A in the bank I spend B and earn C per month. How long will my cash last?",[9000,2000,500],6],
      ["Monthly revenue C expenses B reserve A. Calculate runway",[4000,1500,1000],8],
      ["How many months of runway with A cash B costs and C sales?",[15000,6000,2000],3.75],
      ["I have A cash and make C but spend B monthly. When will cash run out?",[1250,800,300],2.5],
      ["Runway if I spend B earn C and have A in the bank",[16000,2200,200],8],
      ["Cash runway with income C expenses B and cash A",[5200,1100,300],6.5],
      ["How long will A in cash last with B spending and C income each month?",[450,180,80],4.5]
    ]
  }
];
