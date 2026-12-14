// Standalone evaluator build. Uses the same API and browser files as the Worker.
import { createServer } from "node:http";
import { readFileSync, mkdirSync, writeFileSync,renameSync,existsSync } from "node:fs";
import { api } from "./core/api.mjs";
import { digest } from "./core/desk.mjs";
import { dateKey } from "./core/agent.mjs";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL(".",import.meta.url)));
mkdirSync(".local/management",{recursive:true});
const path=".local/state.json";
const store={
  read:()=>existsSync(path)?JSON.parse(readFileSync(path,"utf8")):null,
  save(revision,payload){
    if((this.read()?.revision??0)!==revision)return false;
    const latest=JSON.parse(payload);
    for(const r of latest.reports){
      const f=".local/management/"+dateKey(r.at)+".txt";
      if(!existsSync(f))writeFileSync(f,digest(r));
    }
    writeFileSync(path+".tmp",JSON.stringify({revision:revision+1,payload}));
    renameSync(path+".tmp",path);
    return true;
  }
};
const server=createServer(async(req,res)=>{
  try{
    const url="http://localhost"+req.url;
    const route=new URL(url).pathname;
    if(route==="/api/desk" && ["GET","POST"].includes(req.method)){
      let body="";
      for await(const part of req){body+=part;if(body.length>4096){res.writeHead(413);return res.end()}}
      const response=await api(new Request(url,{method:req.method,headers:req.headers,body:body||undefined}),store);
      res.writeHead(response.status,Object.fromEntries(response.headers));
      return res.end(await response.text());
    }
    const files={"/":"text/html","/desk.js":"text/javascript","/desk.css":"text/css","/favicon.svg":"image/svg+xml"};
    if(!Object.hasOwn(files,route)){res.writeHead(404);return res.end()}
    res.writeHead(200,{"content-type":files[route]+"; charset=utf-8","cache-control":"no-store"});
    res.end(route==="/"?'<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Relay · Sales desk</title><link rel="icon" href="/favicon.svg"><link rel="stylesheet" href="/desk.css"></head><body><div id="relay"></div><script type="module" src="/desk.js"></script></body></html>':readFileSync("public"+route));
  }catch(e){console.error(e);res.writeHead(500);res.end("Service unavailable")}
});
const port=Number(process.env.PORT||4173);
server.listen(port,"127.0.0.1",()=>console.log("Local http://127.0.0.1:"+port));
const run=async()=>{
  const r=await api(new Request("http://localhost/api/desk"),store);
  if(!r.ok)console.error(await r.text());
};
run();setInterval(run,15000).unref();
