// English example bank. Each fragment is a separate training document.
export const examples = {
  Compare: "how does this compare|versus monday asana clickup jira|we are considering notion instead|alternative to basecamp|competing product|switching from another tool|better than our current platform",
  Discount: "give me a discount|can you take percent off|special deal promo code|reduce your price|negotiate the rate|match their offer|waive the fees|cut the quote in half",
  Budget: "this is too expensive|cost is high|over our budget|cannot afford it|looking for something cheaper|that costs too much|quite pricey for us|money is tight",
  Hesitant: "still undecided|need more time to think|not sure yet|maybe later|discuss with my boss|need approval|let me sleep on it|on the fence|interested but unsure|check with my team first",
  Pricing: "how much does it cost|what is the price|how much per seat|annual subscription|monthly billing|pricing plans|what would we pay|quote for premium",
  Booking: "book a demo|set up a meeting|call me back|schedule a consultation|would like a walkthrough|arrange a callback|reserve a slot",
  Human: "speak to a human|talk to a real person|connect with sales rep|need help from a specialist|transfer me to an agent",
  Returning: "i am back|resume where we left off|our previous conversation|remind me what you recommended|last time we spoke",
  Discovery: "hello there|hi|hey|need a plan|what do you recommend|looking for trello|which tier fits my team|help us choose|we want to organize projects",
  Trial: "can we try it first|test it out|free trial|trial period|evaluate before paying",
  Migration: "switching sounds difficult|learning curve|how hard is setup|training everyone|move our data|onboard the team|migration worries|hard to adopt",
};
export const catalog = [
  {name:"Free", annual:0, monthly:0, features:"up to 10 collaborators and 10 boards per Workspace, 250 command runs a month"},
  {name:"Standard", annual:5, monthly:6, features:"unlimited boards, custom fields, advanced checklists and 1,000 command runs a month"},
  {name:"Premium", annual:10, monthly:12.5, features:"Timeline, Calendar, Dashboard and unlimited command runs"},
  {name:"Enterprise", annual:17.5, monthly:null, features:"organization-wide permissions, unlimited Workspaces and SSO via included Guard Standard"}
];
const useCases = {
  Tasks:"track tasks|simple task lists|basic kanban|to do list|organize projects|assign work|manage deadlines|due dates|personal planner board|keep track of chores|manage projects|basic boards|project management|simple workflow",
  Scale:"more boards|unlimited boards|multiple projects|custom fields|advanced checklists|card mirroring|extra fields|store client details|many boards|planner access|add metadata|custom attributes",
  Visibility:"timeline view|calendar view|dashboards|reporting|gantt style schedule|visualize project schedules|track progress across projects|see deadlines on a calendar|map view|portfolio overview|reports for management|unlimited automation|analytics",
  Governance:"single sign on|sso|saml|centralized governance|company wide permissions|organization wide controls|user provisioning|enterprise security|unlimited workspaces|restrict attachments|atlassian guard"
};
const terms = t=>t.toLowerCase().replace(/['’]/g,"").match(/[a-z]+/g)?.filter(w=>! /^(a|an|and|the|our|of|i|we|my|in|is|it|with|can|for|to|us|your|this|you|are|on|me|please|have|do|would|like|need|want|some|but|that|be|from|at|team)$/.test(w)).map(w=>w.length>4?w.replace(/s$/,""):w) || [];
function vectorize(t,hybrid) {
  const v = new Map();
  const add=(x,n)=>v.set(x,(v.get(x)||0)+n);
  const words=terms(t);
  words.forEach((w,i)=>{
    add(w,1);
    if(!hybrid)return;
    if(i) add(words[i-1]+" "+w,0.65);
    const s="^"+w+"$";
    for(let j=0;j<s.length-2;j++)add(s.slice(j,j+3)+"#",0.28);
  });
  return v;
}

// Instance-based learning. Fit inverse document frequencies, then cosine kNN.
export function fit(bank, hybrid=true){
  const df=new Map(), rows=[];
  for(const [label,docs] of Object.entries(bank))for(const sample of docs.split("|")){
    const x=vectorize(sample,hybrid);
    rows.push({label,x,sample});
    for(const k of x.keys())df.set(k,(df.get(k)||0)+1);
  }
  function normal(x){
    let sum=0;
    for(const [k,value] of x){
      const w=Math.sqrt(value)*(1+Math.log((1+rows.length)/(1+(df.get(k)||0))));
      x.set(k,w); sum+=w*w;
    }
    for(const [k,w] of x)x.set(k,w/Math.sqrt(sum));
    return x;
  }
  rows.forEach(row=>normal(row.x));
  return text=>{
    const q=normal(vectorize(text,hybrid)), best=new Map();
    for(const {x,label,sample} of rows){
      let score=0;
      for(const [key,w] of x)score+=w*(q.get(key)||0);
      const item=best.get(label)||{label,score:0,sample:"",support:0};
      if(score>item.score){item.support=item.score;item.score=score;item.sample=sample}
      else item.support=Math.max(item.support,score);
      best.set(label,item);
    }
    return [...best.values()].map(r=>({...r,score:Math.min(1,r.score+0.16*r.support)})).sort((a,b)=>b.score-a.score);
  };
}
export const classify=fit(examples);
const retrieve=fit(useCases);
export const needs=Object.keys(useCases);
export function requirements(t){
  const out=new Set();
  for(const chunk of t.split(/\s+(?:and|also|plus|but)\s+|[,.;!?]/)){
    if(/\b(?:no need|without|don't need|do not need|not interested in)\b/.test(chunk))continue;
    // A headcount alone must not retrieve "user provisioning".
    const [match]=retrieve(chunk.replace(/\b(?:users?|people|members?|seats?|team|collaborators?)\b/g,""));
    if(match.score>=0.30)out.add(match.label);
    if(/\b(tasks?|kanban|basic|simple|to-?dos?|deadlines?|due dates?|cards?|boards?|projects?)\b/.test(chunk))out.add("Tasks");
    if(/unlimited boards|custom fields?|checklists?|mirroring|\bai\b|planning tools/.test(chunk))out.add("Scale");
    if(/timeline|calendar|reporting|dashboard|analytics|unlimited (automation|commands?)|gantt|map view|table view|observers/.test(chunk))out.add("Visibility");
    if(/\bsso\b|single sign|saml|governance|provisioning|organi[sz]ation.wide|unlimited workspaces/.test(chunk))out.add("Governance");
    for(const [,n,unit] of chunk.matchAll(/(\d+)\s*(boards?|runs?|automations?|commands?)/g)){
      if(unit.startsWith("board"))out.add(+n>10?"Scale":"Tasks");
      else out.add(+n>1000?"Visibility":+n>250?"Scale":"Tasks");
    }
  }
  return [...out];
}
export function recommend(l){
  if(!l.seats||!l.needs.length||l.conflict)return null;
  return catalog[Math.max(l.seats>10?1:0,...l.needs.map(n=>needs.indexOf(n)))];
}
export const usd=n=>"$"+Number(n.toFixed(2)).toLocaleString("en-US",{maximumFractionDigits:2});
export function quote(plan,n=1){
  if(!plan.annual)return "Free costs $0.";
  if(!plan.monthly)return "Enterprise starts with a reference rate of "+usd(plan.annual)+"/user/month billed annually. Sales must confirm eligibility and volume pricing.";
  return plan.name+" is "+usd(plan.annual)+"/user/month billed annually ("+usd(12*n*plan.annual)+"/year for "+n+"), or "+usd(plan.monthly)+"/user monthly ("+usd(n*plan.monthly)+"/month).";
}
