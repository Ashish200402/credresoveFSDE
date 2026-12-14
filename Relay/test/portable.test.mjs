import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const html=readFileSync(new URL("../Relay Portable.html",import.meta.url),"utf8");

// Execute the shipped bundle without a network client or any server files.
// Supply the small DOM surface needed for first render and the download link.
async function open(source, storage=new Map()){
  const elements={
    relay:{addEventListener(){}},
    program:{textContent:source.match(/<script id="program">([\s\S]*?)<\/script>/)[1]},
    snapshot:{textContent:source.match(/<script id="snapshot" type="application\/json">([\s\S]*?)<\/script>/)[1]}
  };
  let blob;
  const document={
    head:{outerHTML:source.match(/<head>[\s\S]*?<\/head>/)[0]},
    body:{appendChild(){}},
    getElementById:id=>elements[id],querySelector:sel=>elements[sel.slice(1)],
    createElement:()=>({click(){},close(){},remove(){}}),addEventListener(){}
  };
  const env={document,location:{pathname:"/Relay Portable.html"},
    localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},
    crypto,performance,Request,Response,Blob,URL:{createObjectURL(b){blob=b;return "blob:test"}},
    setInterval(){},setTimeout(){}};
  runInNewContext(elements.program.textContent,env);
  await new Promise(r=>setImmediate(r));
  assert.match(elements.relay.innerHTML,/Maya Patel/);
  assert.match(elements.relay.innerHTML,/Save copy/);
  assert.doesNotMatch(elements.relay.innerHTML,/src="\//);
  const portable=env.relayPortable;
  return {
    async run(a){
      const r=await portable.request(a);
      assert.equal(r.status,200);
      return r.json();
    },
    save(){portable.download();return blob.text()},
    persistent:portable.persistent
  };
}

test("a clean HTML file runs offline and preserves state after reload",async()=>{
  const storage=new Map();
  const app=await open(html,storage);
  assert.equal(app.persistent,true);
  assert.equal((await app.run()).leads.length,8);
  await app.run({type:"create",name:"Alex Demo",company:"Pilot",channel:"Chat"});
  const reloaded=await open(html,storage);
  assert.equal((await reloaded.run()).leads[0].name,"Alex Demo");
});

test("download a working copy, including bookings and reports, with storage disabled",async()=>{
  const first=await open(html,null);
  assert.equal(first.persistent,false);
  const name="Demo </script><script>alert(1)</script>";
  const {leads:[{id}]}=await first.run({type:"create",name,company:"Demo",channel:"Inbox"});
  const qualified=await first.run({type:"chat",id,text:"12 people need timeline views"});
  assert.equal(qualified.leads[0].plan,"Premium");
  const at=qualified.slots[0];
  await first.run({type:"book",id,at});
  const advanced=await first.run({type:"advance",hours:48});
  const copy=await first.save();
  assert.ok(!copy.includes(name));
  assert.equal(copy.match(/<\/script>/g).length,2);
  const second=await open(copy);
  const state=await second.run();
  assert.equal(state.leads[0].name,name);
  assert.equal(state.leads[0].booking,at);
  assert.equal(state.stats.booked,2);
  assert.deepEqual(state.reports,advanced.reports);
  assert.equal(state.offset,advanced.offset);
  const third=await open(await second.save());
  assert.equal((await third.run()).leads[0].id,id);
  assert.equal((await (await open(html)).run()).leads.length,8);
});
