import { api } from "../core/api.mjs";

// Each exported file starts a fresh storage namespace from its embedded snapshot.
const snapshot=JSON.parse(document.getElementById("snapshot").textContent);
const key="relay.portable.v1:"+snapshot.id+":"+location.pathname;
let memory=snapshot.row, persistent=true;
const store={
  read(){
    if(persistent){
      try{
        const saved=localStorage.getItem(key);
        if(saved)memory=JSON.parse(saved);
      }catch{persistent=false}
    }
    return memory;
  },
  save(revision,payload){
    if((this.read()?.revision??0)!==revision)return false;
    memory={revision:revision+1,payload};
    if(persistent){
      try{localStorage.setItem(key,JSON.stringify(memory))}
      catch{persistent=false}
    }
    return true;
  }
};

// Retain the original static assets only. Never serialize a live DOM containing
// user input or transient UI, and escape the raw-text HTML script terminator.
function copyHTML(){
  const state={id:crypto.randomUUID(),row:store.read()};
  const json=JSON.stringify(state).replace(/</g,"\\u003c");
  const script=document.getElementById("program").textContent;
  const end="<"+"/script>";
  return '<!doctype html><html lang="en">'+document.head.outerHTML+
    '<body><div id="relay"></div><script id="snapshot" type="application/json">'+json+end+
    '<script id="program">'+script+end+'</body></html>';
}
globalThis.relayPortable={
  get persistent(){return persistent},
  request(action){
    // Invoke the existing API handler directly. No HTTP request is sent.
    const opts=action?{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(action)}:{};
    return api(new Request("https://relay.invalid/api/desk",opts),store);
  },
  download(){
    const blob=new Blob([copyHTML()],{type:"text/html;charset=utf-8"});
    const a=document.createElement("a");
    a.href=URL.createObjectURL(blob);
    a.download="Relay-"+new Date().toISOString().slice(0,19).replaceAll(":","-")+".html";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }
};
