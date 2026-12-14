import { classify, requirements, recommend, catalog, quote, usd } from "./model.mjs";

export const hour=3600000, day=24*hour;
export const dateKey=t=>new Date(t+5.5*hour).toISOString().slice(0,10);
export const format=t=>new Date(t).toLocaleString("en-IN",{timeZone:"Asia/Kolkata",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" IST";
export function slots(leads,now){
  const list=[];
  for(let i=1;list.length<4;i++){
    const d=Date.parse(dateKey(now+i*day));
    if([0,6].includes(new Date(d).getUTCDay()))continue;
    for(const h of [5.5,9.5]){
      const at=d+h*hour;
      if(!leads.some(l=>l.booking===at))list.push(at);
    }
  }
  return list.slice(0,4);
}
export function post(l,role,text,at,extra={}){
  l.messages.push({role,text,at,...extra});
  l.updated=at;
}
export function create(name,company,channel,now){
  const l={id:crypto.randomUUID(),name,company,channel,created:now,seats:null,needs:[],plan:null,
    intent:"Discovery",objections:[],stage:"New",due:null,attempts:0,messages:[],unknown:0};
  post(l,"Relay","Hi "+name.split(" ")[0]+"! I can help you pick a Trello plan. How many people will use it, and what do you need to manage?",now);
  return l;
}
export function next(l){
  if(l.stage==="Opted out")return "Suppress all outreach";
  if(l.stage==="Lost")return "Closed · "+l.reason;
  if(l.stage==="Handoff")return "Specialist review · "+l.reason;
  if(l.booking)return "Discovery call · "+format(l.booking);
  if(l.conflict)return "Confirm a single team size";
  if(l.due)return l.channel+" follow-up · "+format(l.due);
  if(!l.seats)return "Confirm team size";
  if(!l.needs.length)return "Identify a required feature";
  return l.channel==="Off"?"Await inbound reply":"Offer a discovery call";
}
function escalate(l,reason){
  Object.assign(l,{stage:"Handoff",reason,due:null});
  return "I’ve put this conversation in the specialist queue with your requirements. Automated follow-ups are paused.";
}
export function schedule(l,now){
  l.due=null;
  if(l.channel==="Off"||l.conflict||l.booking||!l.turns||["Handoff","Opted out","Lost"].includes(l.stage))return;
  if(!l.plan && !l.objections.length)return;
  if(l.attempts>=2)return;
  l.due=now+(l.attempts?72:l.intent==="Hesitant"?48:24)*hour;
}
export function nudge(l,now){
  if(!l.due||l.due>now)return;
  l.due=null;
  if(l.channel==="Off"||l.booking||l.conflict||["Opted out","Lost","Handoff"].includes(l.stage))return;
  if(l.attempts>=2){l.stage="Lost";l.reason="No reply";return}
  const focus=l.objections.at(-1);
  const question=focus==="Budget"||focus==="Discount"?"Would a monthly versus annual cost breakdown help?":
    focus==="Compare"?"Which workflow should we compare with your other option?":
    l.plan?"Would you like to walk through "+l.plan+" together?":"Can we narrow down the features you need?";
  const topic=l.plan?l.plan+" for "+l.seats+" people":"your Trello plans";
  post(l,"Relay","Hi "+l.name.split(" ")[0]+", following up on "+topic+". "+question+(l.attempts?" This is my last reminder.":" Reply STOP to opt out."),now,{delivery:l.channel});
  l.attempts++;
  l.due=now+72*hour;
}

function numbers(t){
  const words=["zero","one","two","three","four","five","six","seven","eight","nine","ten","eleven","twelve","thirteen","fourteen","fifteen","sixteen","seventeen","eighteen","nineteen","twenty"];
  t=t.replace(new RegExp("\\b("+words.join("|")+")\\b","g"),m=>words.indexOf(m));
  const nums=[];
  const corrected=t.match(/^(?:actually|correction|confirm|now|make that)[,: ]+(\d{1,5})[.! ]*$/);
  if(corrected)return [+corrected[1]];
  for(const pattern of [/\b(\d{1,5})[ -]*(?:people|employees?|staff|members?|seats?|persons?|users?|ppl|collaborators?|designers?|developers?|engineers?|agents?|of us|teammates?|team members?)\b/g,
    /(?:team (?:of|size(?: is)?)|we(?: are|'re| have)|there are|for|^)\s*[:=]?\s*(\d{1,5})\b(?!\s*(?:boards?|%|dollars?|runs?|days?|months?|projects?|commands?|automations?))/g,
    /\b(\d+)\s*(?:or|to|-)\s*\d+\s*(?:people|seats|users|members)\b/g]){
    for(const m of t.matchAll(pattern))nums.push(+m[1]);
  }
  if(/just me|only me|myself|solo|on my own/.test(t))nums.push(1);
  return [...new Set(nums)];
}
export function respond(l,input,now,fail=false){
  const start=performance.now();
  const t=input.toLowerCase().replace(/’/g,"'").trim();
  const reply=[];
  post(l,"Customer",input,now);
  l.turns=(l.turns||0)+1;
  l.due=null;
  l.attempts=0;
  function finish(message){
    if(message)reply.push(message);
    const ms=Math.max(0,performance.now()-start);
    post(l,"Relay",reply.join(" "),now,{ms,intent:l.intent,failed:l.intent==="Failure",uncertain:l.intent==="Clarify"});
  }
  // Consent and cancellation take priority even on a failed inference turn.
  if(/\b(stop|unsubscribe|opt out|opt-out|remove me|leave me alone|do not contact|don't contact|no (?:more|further) (?:messages?|contact|communications?|emails?|calls?|follow)|never (?:call|contact|message)|do not (?:email|call|message|follow)|don't (?:email|call|message|follow))\b/.test(t)){
    Object.assign(l,{stage:"Opted out",channel:"Off",reason:"Opt-out",intent:"Opt-out",booking:null});
    return finish("You’re opted out. I’ve cancelled any upcoming callback and stopped all follow-ups.");
  }
  if(l.stage==="Opted out")throw Error("Contact has opted out.");
  if(/cancel (?:the |my |our )?(?:call|demo|booking|meeting)/.test(t)){
    Object.assign(l,{booking:null,channel:"Off",stage:l.plan?"Qualified":"Engaged",intent:"Cancel"});
    return finish("There’s no active booking now. Reminders are off.");
  }
  if(/not interested|no thanks|went with|chose another|decided against|won't proceed|not proceeding/.test(t)){
    Object.assign(l,{intent:"Decline",stage:"Lost",reason:l.objections.at(-1)||"Declined",booking:null});
    return finish("Thanks for letting me know. I’ll close this enquiry and stop reminders.");
  }
  if(l.stage==="Handoff")return finish("Your message has been added to the specialist’s queue.");
  let ranked,features;
  try{
    if(fail)throw Error("Simulated outage");
    ranked=classify(t);
    features=requirements(t);
  }catch{
    l.intent="Failure";
    l.errors=(l.errors||0)+1;
    if(l.errors>=2)return finish(escalate(l,"Repeated inference failure"));
    return finish("I couldn’t interpret that message. I’ve saved it without changing your plan or booking. Please retry, or ask for a specialist.");
  }
  l.errors=0;
  const top=ranked[0];
  const intent=top.score>=0.27?top.label:"Clarify";
  l.match={...top,score:+top.score.toFixed(2)};
  const has=(label,rx)=>rx.test(t)||intent===label;
  const intents=[];
  if(has("Discount",/discount|% ?off|promo code|coupon/))intents.push("Discount");
  if(has("Compare",/\b(asana|notion|jira|clickup|monday|basecamp|competitor|vs|versus)\b/) && !/compare (?:trello |the )?(?:plans|premium|standard|free)/.test(t))intents.push("Compare");
  if(has("Budget",/expensive|cheaper|afford|too much|over budget/))intents.push("Budget");
  if(has("Hesitant",/undecided|think about|not sure|unsure|maybe later/))intents.push("Hesitant");
  if(intent==="Migration")intents.push(intent);
  const seats=numbers(t);
  if(seats.length>1 || seats.includes(0) || (seats.length && l.seats && seats[0]!==l.seats && !l.conflict && !/actually|correction|instead|now|changed|update|confirm/.test(t))){
    l.conflict=true;
  }else if(seats.length===1){
    l.seats=seats[0];l.conflict=false;
  }
  if(/instead|only need|forget|no longer need/.test(t)&&features.length)l.needs=[];
  l.needs=[...new Set([...l.needs,...features])];
  const plan=recommend(l);
  l.plan=plan?.name||null;
  if(plan)l.qualifiedAt??=now;
  l.stage=l.booking?"Booked":plan?"Qualified":"Engaged";
  const wantsCall=has("Booking",/\b(book|schedule|callback|call me|demo|walkthrough)\b/) && !/don't|do not|no call|no demo|not ready/.test(t);
  const named=catalog.filter(p=>new RegExp("\\b"+p.name.toLowerCase()+"\\b").test(t));
  const pricing=has("Pricing",/pric|cost|how much|quote|per month|billed|annual|monthly/);
  l.intent=intents[0]|| (wantsCall?"Booking":pricing?"Pricing":features.length||seats.length||named.length?"Discovery":intent);
  l.objections=[...new Set([...l.objections,...intents])];
  if(has("Human",/\b(human|specialist|sales rep|real person|sales team)\b/) || /legal|contract|compliance|hipaa|gdpr/.test(t)){
    l.intent="Human";return finish(escalate(l,"Customer request or policy review"));
  }
  if(l.conflict)return finish("I found conflicting team sizes. What is the final number of billable members? Please send one number so I can calculate the right price.");
  if(intent==="Returning"||/\b(back|last time|previously)\b/.test(t))reply.push("Welcome back, "+l.name.split(" ")[0]+"."+(l.seats?" I have "+l.seats+" people on file.":""));
  if(intents.includes("Discount")){
    reply.push("I can’t approve a custom discount. Trello lists education and nonprofit programs subject to eligibility.");
    l.discountRequests=(l.discountRequests||0)+1;
    if(l.discountRequests>1)return finish(escalate(l,"Discount exception"));
  }
  if(intents.includes("Compare")){
    const tool=t.match(/asana|notion|jira|clickup|monday|basecamp/i)?.[0]||"the alternative";
    reply.push("Try the same project in Trello and "+tool+". Compare setup time, how easily you can see blocked work and the full seat cost. I can verify only Trello’s pricing.");
  }
  if(intents.includes("Migration"))reply.push("Pilot one project on a single board with a few teammates before moving the rest. What would be hardest to move?");
  if(intents.includes("Hesitant"))reply.push("Take your time. Try a small project with your team before committing.");
  if(intent==="Trial"||/\btrial\b/.test(t))reply.push("Trello offers a Premium trial for your Workspace. Check the current terms on the pricing page.");
  if(intents.includes("Budget"))reply.push(plan?.monthly?"Annual billing saves "+usd((plan.monthly-plan.annual)*12*l.seats)+" per year versus twelve monthly payments. Which features could you drop?":"What budget are you aiming for? Free can work within the collaborator and board limits.");
  if(/compare plans|all (?:the )?(?:plans|prices)|pricing tiers/.test(t)||pricing&&!plan&&!named.length){
    reply.push(catalog.map(p=>p.name+" "+usd(p.annual)).join(", ")+" per user/month on annual billing. Enterprise is indicative.");
  }else for(const p of named){
    if(plan===p||p.name==="Free"&&/free trial/.test(t))continue;
    reply.push(quote(p,l.seats||1)+" It includes "+p.features+".");
  }
  if(l.intent==="Clarify"&&!reply.length&&!/^(hi|hello|hey|ok|yes|thanks|thank you)\b/.test(t)){
    if(++l.unknown>=2)return finish(escalate(l,"Unresolved question"));
    return finish("I’m unsure about that. Can you rephrase it as a Trello feature or pricing question, or ask for a human?");
  }
  l.unknown=0;
  if(plan){
    reply.push("For "+l.seats+" at "+l.company+", I recommend "+plan.name+" for "+plan.features+".");
    if(!intents.includes("Hesitant")||pricing)reply.push(quote(plan,l.seats));
  }
  if(l.booking)return finish("Your call is booked for "+format(l.booking)+".");
  schedule(l,now);
  if(!l.seats)return finish("How many billable members should I include?");
  if(!l.needs.length)return finish("Do you need basic tasks, unlimited boards, reporting views or company-wide controls?");
  if(intents.includes("Hesitant"))return finish(l.due?"I’ll check in via "+l.channel+" in two days. Reply STOP to opt out.":"I’ll wait for you to get back in touch.");
  if(wantsCall||!intents.length)return finish(wantsCall?"Choose an available time below and confirm it to reserve a 20-minute discovery call.":"Would you like a 20-minute discovery call to test the fit?");
  if(intents.includes("Compare"))return finish("Which feature matters most in that comparison?");
  return finish(intents.includes("Discount")?"Would you like a specialist to review eligibility?":"");
}
