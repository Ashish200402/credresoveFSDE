import test from "node:test";
import assert from "node:assert/strict";
import {seed,view,apply,tick} from "../core/desk.mjs";
import {day,create,respond} from "../core/agent.mjs";
import {api} from "../core/api.mjs";
const t=Date.parse("2026-12-14T06:00Z");
function chat(...texts){
  const l=create("Dev K","Example","Chat",t);
  for(const text of texts)respond(l,text,t);
  return l;
}
test("incomplete context survives persistence and a competitor question",()=>{
  const l=chat("We have 18 users");
  assert.equal(l.plan,null);
  const copy=structuredClone(l);
  respond(copy,"We need custom fields",t);
  respond(copy,"I'm back, what about Asana?",t);
  assert.equal(copy.plan,"Standard");assert.match(copy.messages.at(-1).text,/asana/i);
  assert.equal(copy.seats,18);
});
test("multiple counts and corrections",()=>{
  const l=chat("8 or 19 users need timelines");assert.ok(l.conflict);assert.equal(l.plan,null);
  respond(l,"19",t);assert.equal(l.plan,"Premium");
  respond(l,"we are 4 people",t);assert.ok(l.conflict);
  respond(l,"actually 6",t);assert.equal(l.seats,6);
});
test("discount denied and repeated request handed over",()=>{
  const l=chat("6 people need calendars","give me a 90% discount");
  assert.match(l.messages.at(-1).text,/can’t approve/);
  respond(l,"Give me a discount",t);assert.equal(l.stage,"Handoff");assert.equal(l.due,null);
});
test("channel preference, two reminders, then loss",()=>{
  const d=seed(t), l=d.leads[0], id=l.id;
  assert.equal(l.intent,"Hesitant");assert.equal(l.due,l.updated+2*day);
  apply(d,{type:"channel",id,channel:"Inbox"},t);
  tick(d,t+2*day);assert.equal(l.messages.at(-1).delivery,"Inbox");
  tick(d,t+9*day);assert.equal(l.stage,"Lost");assert.equal(l.attempts,2);
  const n=d.reports.length;tick(d,t+9*day);assert.equal(n,d.reports.length);
});
test("no permission means no reminders",()=>assert.equal(seed(t).leads[3].due,null));
test("one failure recovers, two consecutive failures escalate",()=>{
  const l=chat("we have 14 members");
  respond(l,"timeline",t,true);assert.equal(l.intent,"Failure");assert.equal(l.plan,null);
  respond(l,"timeline",t);assert.equal(l.plan,"Premium");
  respond(l,"price",t,true);respond(l,"price",t,true);assert.equal(l.stage,"Handoff");
});
test("stop overrides model error and cancels booked calls",()=>{
  const d=seed(t),l=d.leads[2];assert.ok(l.booking);
  apply(d,{id:l.id,type:"chat",text:"No further communication please",fail:true},t);
  assert.equal(l.stage,"Opted out");assert.equal(l.booking,null);
  assert.throws(()=>apply(d,{id:l.id,type:"channel",channel:"Chat"},t));
});
test("API persists, books one available slot, rejects a collision",async()=>{
  let row=null;
  const store={read:()=>row,save:(revision,payload)=>{row={revision:revision+1,payload};return true}};
  const request=async body=>api(new Request("http://localhost/api/desk",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)}),store);
  const d=await (await request({type:"create",name:"River",company:"Mock",channel:"Off"})).json();
  const id=d.leads[0].id, at=d.slots[0];
  assert.equal((await request({type:"book",id,at})).status,400);
  await request({type:"chat",id,text:"7 people need basic tasks"});
  const booked=await (await request({type:"book",id,at})).json();
  assert.equal(booked.stats.booked,2);assert.ok(!booked.slots.includes(at));
  assert.equal((await request({type:"book",id:d.leads[1].id,at})).status,400);
});
test("daily delivery and human resolution",()=>{
  const d=seed(t),l=d.leads[3];
  apply(d,{type:"resolve",id:l.id,text:"Reviewed the question."},t);
  apply(d,{type:"advance",hours:24},t);
  assert.equal(l.stage,"Qualified");assert.equal(d.reports.length,2);
  assert.match(view(d,t).reports[0].body,/Recommended actions/);
  assert.equal(view(d,t).stats.rate,12.5);
});
test("manual flag counts exactly once",()=>{
  const d=seed(t);apply(d,{type:"flag",id:d.leads[0].id,index:2},t);
  assert.equal(view(d,t).stats.flags,1);
});
