import {fit,examples} from "../core/model.mjs";
import {create,respond,day} from "../core/agent.mjs";
import {seed,digest,tick} from "../core/desk.mjs";
import {writeFileSync} from "node:fs";
const holdout={
  Pricing:["Can you show pricing for a group?","What's the charge per seat?","How much for a year?","Tell me the monthly cost"],
  Compare:["Can you compare with Monday?","We're currently using Asana","Why switch from ClickUp?","Is Jira better?"],
  Hesitant:["I need my boss to approve","I'm not sure if we're ready","Let us think this over","We are undecided for now"],
  Discount:["Is a price reduction possible?","Could you give 20 percent off?","Any discunt for students?","Can you match this offer?"],
  Budget:["That's pricey for a startup","Way over budget for us","It seems expensive","This plan costs too much"],
  Human:["I need a real agent","Can a specialist assist?","Let me speak with sales","I'd prefer a person"],
  Booking:["Arrange my meeting tomorrow","Can we book a product demo?","Call me Friday","I want a walkthrough please"],
  Trial:["Can I test without paying?","Do you offer a trial?","Let me try before buying","Is there a trial period for teams?"],
  Returning:["I'm back for details","Continue our previous discussion","What was recommended last time?","Can we resume the conversation?"],
  Migration:["How difficult is migration?","Training could be painful","Can we move our boards easily?","Setup is hard for us"],
  Discovery:["Hello can you help?","Hey there team","Recommend a suitable plan","Help choose a tier"]
};
const data=Object.entries(holdout).flatMap(([intent,phrases])=>phrases.map(q=>({intent,q})));
function score(hybrid){
 const model=fit(examples,hybrid);
 const misses=[];
 for(const {intent,q} of data){
   const top=model(q)[0], predicted=top.score>=.27?top.label:"Clarify";
   if(predicted!==intent)misses.push({q,intent,predicted});
 }
 const durations=[];
 for(let i=0;i<20;i++)for(const {q} of data){
   const t=performance.now();model(q);durations.push(performance.now()-t);
 }
 durations.sort((a,b)=>a-b);
 return {correct:data.length-misses.length,total:data.length,p95ms:+durations[Math.ceil(.95*durations.length)-1].toFixed(3),misses};
}
const probes=[
 ["3 people manage tasks","Free","$0"],["10 users track simple tasks","Free","$0"],["11 people with simple boards","Standard","$660/year"],
 ["5 users with custom fields","Standard","$300/year"],["15 users need unlimited boards","Standard","$900/year"],
 ["6 seats with reporting","Premium","$720/year"],["8 people need timeline views","Premium","$960/year"],
 ["we have 13 users and need a calendar","Premium","$1,560/year"],["45 users need SSO","Enterprise","$17.5"],
 ["20 users need organization-wide permissions","Enterprise","$17.5"],["we have 7 users",null],["we need custom fields",null],
 ["we have 9 or 17 people and need reporting",null],["5 people with 15 boards","Standard","$300/year"],
 ["team of 4 with unlimited automation","Premium","$480/year"]
];
const results=probes.map(([q,expected,price])=>{
 const l=create("Uma","Studio","Off",0);respond(l,q,0);
 const reply=l.messages.at(-1).text;
 return {q,expected,actual:l.plan,price,priceMatch:price?reply.includes(price):null};
});
const out={runtime:process.version,word:score(false),hybrid:score(true),probes:results};
writeFileSync("docs/benchmark.json",JSON.stringify(out,null,2)+"\n");
console.log(out.word,out.hybrid,results.filter(x=>x.actual!==x.expected||x.priceMatch===false));
const now=Date.parse("2026-12-14T06:00Z"),d=seed(now);tick(d,now+day);
writeFileSync("docs/sample-report.txt",digest(d.reports[0])+"\n");
