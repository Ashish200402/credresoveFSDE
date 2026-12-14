const app=document.querySelector('#relay');
const portable=globalThis.relayPortable;
const icons={
  Conversations:'M21 11a9 9 0 0 1-12 8.5L3 21l1.4-5.8A9 9 0 1 1 21 11Z M8 9h8M8 13h5',
  'Follow-ups':'M4 5h16v16H4zM8 2v6m8-6v6M4 11h16m-12 5 2 2 5-5',
  Insights:'M4 20V9m7 11V4m7 16v-7',
  Quality:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
  clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0m-2 6 5 5',
  plus:'M12 4v16M4 12h16',close:'M6 6l12 12M18 6 6 18',
  send:'m3 3 18 9-18 9 3-9Zm3 9h15',
  flag:'M5 22V3m0 1c6-5 8 5 15 0v10c-7 5-9-5-15 0',
  person:'M17 8a5 5 0 1 1-10 0 5 5 0 1 1 10 0M3 21a9 7 0 0 1 18 0',
  report:'M5 3h10l4 4v14H5ZM9 12h6m-6 4h4M14 3v5h5',
  menu:'M4 6h16M4 12h16M4 18h16',spark:'M11 3c1 7 2 8 9 9-7 1-8 2-9 9-1-7-2-8-9-9 7-1 8-2 9-9Zm8-2v5m-2-2h5'
};
const icon=k=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[k]}"/></svg>`;
const esc=x=>String(x??'').replace(/[&<>"']/g,s=>`&#${s.charCodeAt(0)};`);
const button=(label,action,cls='',title='')=>`<button type="button" class="${cls}" data-act="${action}" ${title?`title="${title}" aria-label="${title}"`:''}>${label}</button>`;
const date=(at,opts={month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})=>new Date(at).toLocaleString('en-IN',{...opts,timeZone:'Asia/Kolkata'});
const age=at=>{const m=Math.max(0,Math.floor((data.now-at)/60000));return m<1?'Now':m<60?m+'m':m<1440?Math.floor(m/60)+'h':Math.floor(m/1440)+'d'};
const avatar=l=>`<span class="avatar a${l.name.charCodeAt(0)%6}">${esc(l.name.split(/\s+/).slice(0,2).map(s=>s[0]).join('').toUpperCase())}</span>`;
const tag=s=>`<span class="tag ${s.split(" ")[0]}">${esc(s)}</span>`;
const row=(k,v)=>`<div class="row"><span>${k}</span><strong>${v}</strong></div>`;
const channels=c=>`<select name="channel" aria-label="Follow-up permission">${['Off','Chat','Inbox'].map(x=>`<option ${c===x?'selected':''} value="${x}">${x==='Off'?'No reminders':x==='Chat'?'Chat reminders':'Demo inbox'}</option>`).join('')}</select>`;
const tabs=['Conversations','Follow-ups','Insights','Quality'];
let data,selected,page=tabs[0],filter='',busy=false,fail=false,mobile='',drafts={};
const lead=()=>data.leads.find(l=>l.id===selected);
const modal=document.createElement('dialog');
document.body.appendChild(modal);
function dialog(title,html){
  modal.innerHTML=`<div class="between"><h2>${title}</h2>${button(icon('close'),'close','plain','Close')}</div>${html}`;
  if(!modal.open)modal.showModal();
}
function toast(s){
  const b=document.createElement('div');b.className='toast';b.textContent=s;b.role='alert';document.body.appendChild(b);setTimeout(()=>b.remove(),4000);
}
async function request(a=null,silent=false){
  if(busy)return;
  busy=true;
  try{
    const r=portable ? await portable.request(a) : await fetch('/api/desk',a?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(a)}:{cache:'no-store'});
    const x=await r.json();
    if(!r.ok)throw Error(x.error);
    const changed=!data||x.stats.turns!==data.stats.turns||x.n!==data.n||x.reports[0].at!==data.reports[0].at||x.leads.some((l,i)=>l.updated!==data.leads[i]?.updated||l.stage!==data.leads[i]?.stage||l.channel!==data.leads[i]?.channel);
    data=x;
    if(silent&&!changed)return;
    if(a?.type==='create'){selected=x.leads[0].id;page=tabs[0];filter='';mobile='chat'}
    if(a?.type==='chat'){fail=false;delete drafts[selected]}
    if(!lead())selected=x.leads[0].id;
    if(!silent)modal.close();
    render();
    if(a?.type==='chat')document.querySelector('textarea')?.focus();
    if(a?.type==='advance')toast('Advanced '+a.hours+' hours · Reports updated');
  }catch(e){if(!data)app.innerHTML='<div class="pad">Could not load sales desk. '+button('Retry','reload')+'</div>';toast(e.message)}
  finally{busy=false}
}
function list(){
  return data.leads.filter(l=>[l.name,l.company,l.stage,l.plan].join(" ").toLowerCase().includes(filter.toLowerCase())).map(l=>`<button class="lead ${l.id===selected?'active':''}" data-act="lead:${l.id}">${avatar(l)}<div class="flex"><div class="between"><b>${esc(l.name)}</b><small>${age(l.updated)}</small></div><div class="between"><span>${esc(l.company)}</span>${tag(l.stage)}</div></div></button>`).join('')||'<p class="pad">No matching leads.</p>';
}
function chat(l){
 const book=l.stage==='Qualified';
 const locked=l.stage==='Opted out';
 return `<main class="desk ${mobile}">
 <aside class="leads"><div class="pad"><div class="between"><h2>Leads <small>${data.leads.length}</small></h2>${button(icon('plus')+' New lead','new','primary')}</div><label class="search">${icon('search')}<input id="filter" name="filter" value="${esc(filter)}" placeholder="Search leads" aria-label="Search leads"></label></div><section id="list">${list()}</section></aside>
 <section class="thread"><div class="threadhead">${button(icon('menu'),'list','plain compact','Show leads')}${avatar(l)}<div class="flex"><h2>${esc(l.name)}</h2><span>${esc(l.company)} · Web chat</span></div>${tag(l.stage)}${button(icon('person'),'details','compact','Lead details')}</div>
 <article id="log" aria-live="polite"><div class="divider">Conversation started · ${date(l.created,{month:'short',day:'numeric'})}</div>
 ${l.messages.map((m,i)=>`<section class="msg ${m.role==='Customer'?'customer':''}">${m.role==='Customer'?avatar(l):m.role==='Relay'?'<img src="/favicon.svg" width="30" height="30" alt="">':icon('person')}<div><div class="stamp">${m.role==='Customer'?esc(l.name.split(' ')[0]):m.role==='Relay'?'Relay AI':'Specialist'} ${m.delivery?` · ${m.delivery} reminder`:''}<small>${date(m.at,{hour:'numeric',minute:'2-digit'})}</small>${m.ms!=null?button(icon('flag'),'flag:'+i,'flag '+(m.bad?'bad':''),m.bad?'Unflag response':'Flag for review'):''}</div><p>${esc(m.text)}</p></div></section>`).join('')}</article>
 <footer><div class="tools">${book?button(icon('Follow-ups')+' Book call','book','soft'):''}${l.stage==="Handoff"?button('Specialist reply','resolve','soft'):''}${!locked?button('Test scenarios','cases'):''}${button('Plan guide','plans')}</div>
 ${locked?'<p>Contact suppressed. No further communication.</p>':`<form id="chat"><textarea rows="2" maxlength="600" required placeholder="Type as ${esc(l.name.split(' ')[0])}…" aria-label="Customer message">${esc(drafts[l.id])}</textarea><div class="between"><small>${fail?'Model failure armed for this turn':'Customer simulator · Synthetic data only'}</small><button class="primary" aria-label="Send message">${icon('send')} Send</button></div></form>`}</footer></section>
 ${details(l)}</main>`;
}
function details(l){
 const p=data.catalog.find(x=>x.name===l.plan);
 return `<aside class="details"><div class="between"><h2>Lead insights</h2>${button(icon('close'),'back','plain compact','Back to chat')}</div>
 <div class="summary"><div class="label">${icon('spark')} Recommended plan</div><h1>${p?'Trello '+p.name:'Discovering needs'}</h1>
 ${p?`<b>$${p.annual}</b> / user / month <small>· annual billing</small><hr>${p.name==='Enterprise'?'Volume pricing needs review':`$${(p.annual*l.seats*12).toLocaleString('en-US')} per year for ${l.seats} seats`}`:'Waiting for team size and workflow.'}</div>
 <h3>Qualification</h3>${row('Team size',l.conflict?'Conflicting':l.seats?l.seats+' people':'Unknown')}${row('Needs',l.needs.join(', ')||'Unknown')}${row('Intent',l.intent)}${row('Objections',l.objections.join(', ')||'None')}
 <hr><h3>Next step</h3><p class="next">${icon('clock')}${esc(l.next)}</p>
 ${l.stage!=='Opted out'?`<label class="pref">Follow-up permission${channels(l.channel)}</label><small>Only change with customer consent. Both channels stay in this demo.</small>`:''}
 <hr>${button(icon('report')+' Interaction summary','summary','wide')}</aside>`;
}
function chart(title,counts){
 const max=Math.max(...Object.values(counts),1);
 return `<div class="box"><h3>${title}</h3>${Object.entries(counts).map(([k,n])=>`${row(esc(k),n)}<div class="track"><i style="width:${n/max*100}%"></i></div>`).join('')||'<p>No records yet.</p>'}</div>`;
}
function metrics(values){
 return `<section class="metrics">${Object.entries(values).map(([k,n])=>`<div class="box"><span>${k}</span><h1>${n}</h1></div>`).join('')}</section>`;
}
function leadRow(l,label){
 return `<button class="entry" data-act="lead:${l.id}">${avatar(l)}<b>${esc(l.name)}</b><span class="flex">${esc(label)}</span>${tag(l.stage)}</button>`;
}
function overview(){
 const r=data.stats,ls=data.leads;
 const title=t=>`<div class="between"><h1>${page}</h1>${t}</div>`;
 if(page==='Insights')return title(button(icon('report')+' Management reports','reports','primary'))+
 metrics({'Total leads':r.n,'Ever qualified':r.qualified,'Calls booked':r.booked,'Booking rate':r.rate+'%'})+
 `<div class="grid">${chart('Sales funnel',{Leads:r.n,Engaged:r.engaged,Qualified:r.qualified,Booked:r.booked})}${chart('Recommended plans',r.plans)}${chart('Objections',r.objections)}${chart('Reasons for loss',r.losses)}</div><div class="box"><h3>Recommended actions</h3>${r.actions.map(a=>`<p>${esc(a)}</p>`).join('')}</div><div class="box"><h3>All leads</h3>${ls.map(l=>leadRow(l,(l.plan||'No plan')+' · '+l.intent+' · '+l.next)).join('')}</div>`;
 if(page==='Quality'){
 const issues=ls.flatMap(l=>l.messages.flatMap((m,i)=>m.bad||m.failed||m.uncertain?[leadRow(l,(m.bad?'Flagged':m.failed?'Failure':'Uncertain')+' · '+l.messages[i-1]?.text)]:[]));
 return title(button('Test scenarios','cases'))+metrics({'Agent replies':r.turns,'Model failures':r.failures,'p95 processing':r.p95+' ms','Inference fees':'$0'})+
 `<div class="box"><h3>Review queue · ${r.flags}</h3>${issues.join('')||'<p>No flagged responses. Use the flag beside a reply to send it here.</p>'}</div><div class="box"><h3>How to read these metrics</h3><p>Time covers in-process classification and response assembly. Hosted timer resolution may round to zero. Local models make no paid API requests. Infrastructure and human time are separate.</p><p>Each low-confidence reply, simulated failure or manual flag is listed once. Select a case to inspect the conversation.</p></div>`;
 }
 const group=(title,arr,fn)=>`<div class="box"><h3>${title} · ${arr.length}</h3>${arr.map(l=>leadRow(l,fn)).join('')||'<p>Nothing here yet.</p>'}</div>`;
 const delivered=ls.flatMap(l=>l.messages.filter(m=>m.delivery).map(m=>({...l,delivery:m}))).sort((a,b)=>b.delivery.at-a.delivery.at);
 return title(button(icon('clock')+' Demo clock','clock'))+group('Scheduled reminders',ls.filter(l=>l.due).sort((a,b)=>a.due-b.due),l=>l.next)+group('Human review',ls.filter(l=>l.stage==='Handoff'),l=>l.reason)+group('Discovery calls',ls.filter(l=>l.booking),l=>date(l.booking)+' IST · '+l.plan)+group('Delivery log · chat and demo inbox',delivered,l=>l.delivery.delivery+' · '+date(l.delivery.at)+' · '+l.delivery.text);
}
function render(){
 const status=portable ? (portable.persistent?'Offline':'Session only') : 'Agent online';
 const save=portable ? button('Save copy','portable','save-copy','Save copy') : '';
 app.innerHTML=`<header><div class="brand"><img src="/favicon.svg" width="34" height="34" alt="">Relay</div><nav>${tabs.map(t=>button(icon(t)+t,'nav:'+t,t===page?'on':'')).join('')}</nav><span class="online"><i></i>${status}</span>${save}${button(icon('clock')+'<span>Demo clock</span>','clock','timer','Demo clock')}</header>${page===tabs[0]?chat(lead()):`<main class="overview">${overview()}</main>`}`;
 const log=document.querySelector('#log');if(log)log.scrollTop=log.scrollHeight;
}
const cases=['I need more time to decide.','How does this compare to Asana?','Can I get a 40% discount?','I’m back. What did you recommend?','We have 8 or 18 users.','I need to talk to a human.','Please stop contacting me.'];
document.addEventListener('click',e=>{
  const action=e.target.closest('[data-act]')?.dataset.act;if(!action||busy)return;
  const [k,v]=action.split(':'),l=lead(),id=l?.id;
  switch(k){
    case 'reload':return request();
    case 'portable':
      return dialog('Save a portable copy',`<p>${portable.persistent?'Changes are saved in this browser for this file.':'Storage is unavailable. Download a copy before closing this tab.'}</p><p>Download one HTML file with your leads, messages, bookings and reports. Open it on another computer to continue offline. Unsent drafts stay here.</p><p>Reminders and reports catch up when you reopen the file. The hosted workspace stays separate.</p>${button('Download HTML','download','primary wide')}`);
    case 'download':
      try{portable.download();modal.close()}catch(err){toast(err.message)}
      return;
    case 'nav':page=v;mobile='';break;
    case 'list':mobile='list';break;
    case 'details':mobile='info';break;
    case 'back':mobile='chat';break;
    case 'lead':selected=v;page=tabs[0];mobile='chat';fail=false;break;
    case 'new':return dialog('New lead',`<form id="create"><p>Use a fictional person and company.</p><label>Name<input name="name" maxlength="45" placeholder="Alex Singh" required autofocus></label><label>Company<input name="company" maxlength="55" placeholder="Acme Studio" required></label><label>Customer permission${channels('Off')}</label><p>Reminders stay inside the simulation.</p><button class="primary wide">Create conversation</button></form>`);
    case 'close':return modal.close();
    case 'clock':return dialog('Demo clock',`<h3>${date(data.now,{year:'numeric',month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})} IST</h3><p>Advance all leads permanently in this demo. Due reminders and daily reports run in order. No messages leave the app.</p><div class="tools">${[24,48,72].map(n=>button('+'+n+' hours','advance:'+n)).join('')}</div>`);
    case 'advance':return request({type:k,hours:+v});
    case 'flag':return request({type:k,id,index:+v});
    case 'summary':return dialog('Interaction summary',`<p>${esc(l.name)} at ${esc(l.company)} · ${l.turns||0} inbound turns</p><p>${l.seats||'Unknown'} seats · ${esc(l.needs.join(', ')||'Needs unknown')} · ${esc(l.plan||'No recommendation')}</p><p>${esc(l.stage)} · ${esc(l.intent)} · ${esc(l.next)}</p><h3>Latest model evidence</h3><p>${l.match?esc(l.match.label+' · “'+l.match.sample+'” · similarity '+l.match.score):'No match yet'}</p><small>The nearest training example informs intent. Consent, feature and booking rules take precedence.</small>`);
    case 'plans':return dialog('Trello plan guide',data.catalog.map(p=>`<h3>${p.name} · $${p.annual} per user/month</h3><p>${esc(p.features)}.</p>`).join('')+'<p>USD, annual billing. Enterprise is indicative.</p><a href="https://trello.com/pricing" target="_blank" rel="noreferrer">Official Trello pricing</a>');
    case 'book':return dialog('Book a discovery call',`<p>Reserve 20 minutes for ${esc(l.name)} in the demo calendar. Select a time in IST.</p><form id="book">${data.slots.map(at=>`<label class="slot"><input type="radio" name="at" value="${at}" required>${date(at)}</label>`).join('')}<button class="primary wide">Confirm booking</button></form>`);
    case 'resolve':return dialog('Specialist reply','<form id="resolve"><p>Record a human response and return this lead to the agent.</p><textarea name="text" maxlength="600" required rows="4"></textarea><button class="primary wide">Reply and resolve</button></form>');
    case 'cases':return dialog('Test scenarios',`<p>Choose a draft, then edit or send it in the conversation.</p>${cases.map((x,i)=>button(x,'draft:'+i,'option')).join('')}${button(fail?'Disarm model failure':'Fail next model call','fail','soft wide')}`);
    case 'draft':drafts[id]=cases[v];page=tabs[0];mobile='chat';break;
    case 'fail':fail=!fail;page=tabs[0];mobile='chat';break;
    case 'reports':return dialog('Management inbox',`<p>Daily at 09:00 IST · Initial snapshot on first run</p>${data.reports.map((r,i)=>button(icon('report')+date(r.at)+' IST','report:'+i,'option')).join('')}`);
    case 'report':return dialog('Management brief',`<pre>${esc(data.reports[v].body)}</pre><a download="relay-brief-${v}.txt" href="data:text/plain;charset=utf-8,${encodeURIComponent(data.reports[v].body)}">Download brief</a>`);
  }
  modal.close();render();
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  const type=e.target.id,values=Object.fromEntries(new FormData(e.target)),id=selected;
  if(type==='chat')return request({type,id,text:e.target.querySelector('textarea').value,fail});
  if(type==='book')return request({type,id,at:Number(values.at)});
  request({type,id,...values});
});
app.addEventListener('change',e=>{if(e.target.name==='channel')request({type:'channel',id:selected,channel:e.target.value})});
app.addEventListener('input',e=>{
  if(e.target.id==='filter'){filter=e.target.value;document.querySelector('#list').innerHTML=list()}
  if(e.target.tagName==='TEXTAREA')drafts[selected]=e.target.value;
});
app.addEventListener('keydown',e=>{
  if(e.target.tagName==='TEXTAREA'&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();e.target.form.requestSubmit()}
});
request();
setInterval(()=>{if(!document.hidden&&!modal.open&&!document.activeElement.matches('textarea,input,select'))request(null,true)},15000);
