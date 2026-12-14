import {create, respond, slots, next, hour, day, schedule, nudge, post, format, dateKey} from "./agent.mjs";
import {catalog} from "./model.mjs";

function counts(arr){
  const total={};
  for(const s of arr.filter(Boolean))total[s]=(total[s]||0)+1;
  return Object.fromEntries(Object.entries(total).sort((a,b)=>b[1]-a[1]));
}
export function report(d,at){
  const leads=d.leads, n=leads.length, messages=leads.flatMap(l=>l.messages);
  const replies=messages.filter(m=>m.ms!=null);
  const times=replies.map(m=>m.ms).sort((a,b)=>a-b);
  const stages=counts(leads.map(l=>l.stage));
  const booked=leads.filter(l=>l.booking).length;
  const engaged=leads.filter(l=>l.turns).length;
  const qualified=leads.filter(l=>l.qualifiedAt).length;
  const plans=counts(leads.map(l=>l.plan));
  const objections=counts(leads.flatMap(l=>l.objections));
  const losses=counts(leads.filter(l=>["Lost","Opted out"].includes(l.stage)).map(l=>l.reason));
  const recent=messages.filter(m=>m.at>at-day&&m.at<=at);
  const flags=replies.filter(m=>m.failed||m.uncertain||m.bad).length;
  const actions=[];
  if(stages.Handoff)actions.push("Review "+stages.Handoff+" specialist case(s) before any new outreach.");
  const [block,count]=Object.entries(objections)[0]||[];
  if(count)actions.push(block+" came up with "+count+" lead(s). "+({
    Budget:"Show annual savings and confirm which features are essential.",Compare:"Offer a side-by-side workflow pilot.",Discount:"Check eligibility before discussing concessions.",Migration:"Offer a single-board pilot.",Hesitant:"Prepare a short trial checklist for decision makers."
  }[block]));
  const waiting=leads.filter(l=>l.plan&&!l.booking&&l.stage==="Qualified").length;
  if(waiting)actions.push(waiting+" qualified lead(s) have no booking. Test a shorter call invitation on the next inbound turn.");
  if(flags)actions.push("Audit "+flags+" flagged turn(s) in Quality and add missed phrases to the regression set.");
  if(!actions.length)actions.push("Collect more discovery conversations before adjusting the pitch.");
  return {at,n,engaged,qualified,booked,rate:n?+(booked/n*100).toFixed(1):0,stages,plans,objections,losses,
    pending:leads.filter(l=>l.due&&l.attempts<2).length,turns:replies.length,flags,
    failures:replies.filter(m=>m.failed).length,p95:+(times[Math.ceil(times.length*.95)-1]||0).toFixed(2),
    traffic:recent.filter(m=>m.role==="Customer").length,sent:recent.filter(m=>m.delivery).length,
    newBookings:recent.filter(m=>m.reservation).length,actions,
    summaries:leads.map(l=>({name:l.name,plan:l.plan,stage:l.stage,intent:l.intent,next:next(l)}))};
}
export function digest(r){
  return ["RELAY   /   MANAGEMENT BRIEF    ·    "+format(r.at)+"    ·    Synthetic data","",
    "Last 24 hours",""+r.traffic+" inbound messages, "+r.sent+" reminders delivered, "+r.newBookings+" reservations created.","",
    "Pipeline at close",r.n+" leads, "+r.engaged+" engaged, "+r.qualified+" ever qualified, "+r.booked+" bookings on file ("+r.rate+"%).",
    ...["plans","objections","losses"].map(k=>k.toUpperCase()+"   "+(Object.entries(r[k]).map(([s,n])=>s+" "+n).join("  /  ")||"None")),
    "", "Agent performance",r.turns+" responses, "+r.failures+" inference failures, "+r.flags+" review flags, p95 "+r.p95+" ms (in-process).",
    "Local inference API spend $0. Hosting and operator time excluded.","","Recommended actions",...r.actions.map(a=>"- "+a),"","Lead details",
    ...r.summaries.map(l=>[l.name,l.plan||"Open",l.intent,l.stage,l.next].join("  |  "))].join("\n");
}
function reserve(d,l,at,now){
  if(!l.plan||l.stage!=="Qualified"||l.booking||!slots(d.leads,now).includes(at))throw Error("Booking unavailable. Refresh and pick a qualified lead and an open slot.");
  Object.assign(l,{booking:at,stage:"Booked",due:null,intent:"Booking"});
  post(l,"Relay","Confirmed for "+format(at)+". We’ll review "+l.plan+" for "+l.seats+" people during the 20-minute discovery call. This is a simulation.",now,{reservation:true});
}
export function seed(now){
  const d={leads:[],reports:[],offset:0,lastReport:now};
  const add=(name,company,channel,minutes,...turns)=>{
    const at=now-minutes*60000;
    const l=create(name,company,channel,at);
    turns.forEach((t,i)=>respond(l,t,at+(i+1)*30000));
    d.leads.push(l);return l;
  };
  add("Maya Patel","Forma Studio","Chat",6,"We’re 14 designers. We need a timeline for client projects.","I’m interested but need time to think.");
  add("Ethan Cole","Arc Labs","Inbox",23,"We have 18 users and need custom fields.","How does this compare with Asana?");
  const b=add("Priya Nair","Bloom Works","Off",47,"8 people need dashboard reporting","Book a demo");
  reserve(d,b,slots(d.leads,now)[0],now-44*60000);
  add("Noah Kim","Orbit Systems","Off",85,"We have 60 seats and need SSO.","Can I speak to a human?");
  add("Leah Morgan","Field Notes","Chat",145,"For 5 people, just simple tasks.","What is the monthly price?");
  add("Sam Rivera","Northline","Inbox",190,"25 users need unlimited boards.","Give me 30% off");
  add("Ira Das","Kite Media","Off",290,"We need timelines for 40 people.","It's too expensive","No thanks");
  add("Zoe Chen","Parcel","Off",340,"We’re considering Trello");
  d.reports.push(report(d,now));
  return d;
}
export function tick(d,now){
  // Drain due work in time order. A long outage retains the most recent month.
  let at=Date.parse(dateKey(now))+3.5*hour;
  if(at>now)at-=day;
  let changed=false;
  const drain=t=>{
    for(const l of d.leads)while(l.due&&l.due<=t){
      nudge(l,l.due);changed=true;
    }
  };
  for(let t=at-29*day;t<=at;t+=day)if(t>d.lastReport){
    drain(t);d.reports.unshift(report(d,t));d.lastReport=t;changed=true;
    d.reports=d.reports.slice(0,30);
  }
  drain(now);
  return changed;
}
function clean(value,len){
  if(typeof value!=="string"||!value.trim()||value.length>len)throw Error("Check the text and length.");
  return value.trim();
}
export function apply(d,a,real){
  const now=real+d.offset;
  tick(d,now);
  const l=d.leads.find(x=>x.id===a.id);
  if(a.type==="advance"){
    if(![24,48,72].includes(a.hours))throw Error("Invalid time step");
    d.offset+=a.hours*hour;tick(d,real+d.offset);return;
  }
  if(a.type==="create"){
    if(!["Off","Chat","Inbox"].includes(a.channel))throw Error("Choose a channel");
    d.leads.unshift(create(clean(a.name,45),clean(a.company,55),a.channel,now));return;
  }
  if(!l)throw Error("Lead not found");
  if(a.type==="flag"){
    const m=l.messages[a.index];if(m?.ms==null)throw Error("Select a reply");
    m.bad=!m.bad;return;
  }
  if(l.stage==="Opted out")throw Error("This lead has opted out");
  switch(a.type){
    case "chat":respond(l,clean(a.text,600),now,a.fail===true);break;
    case "channel":
      if(!["Off","Chat","Inbox"].includes(a.channel))throw Error("Unknown channel");
      l.channel=a.channel;schedule(l,now);break;
    case "book":reserve(d,l,a.at,now);break;
    case "resolve":
      if(l.stage!=="Handoff")throw Error("No handoff pending");
      post(l,"Specialist",clean(a.text,600),now);
      l.stage=l.booking?"Booked":l.plan?"Qualified":"Engaged";l.reason=null;l.errors=0;l.unknown=0;break;
    default:throw Error("Unknown action");
  }
}
export function view(d,real){
  const now=real+d.offset;
  return {...d,now,catalog,slots:slots(d.leads,now),stats:report(d,now),
    leads:d.leads.map(l=>({...l,next:l.attempts>=2&&l.due?"Close if no response · "+format(l.due):next(l)})),
    reports:d.reports.map(r=>({at:r.at,body:digest(r)}))};
}
