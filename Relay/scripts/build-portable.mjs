import { build } from "esbuild";
import {readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";

const dir=fileURLToPath(new URL("../",import.meta.url));
const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const logo="data:image/svg+xml;base64,"+Buffer.from(read("public/favicon.svg")).toString("base64");
const result=await build({
  stdin:{
    contents:'import "./portable/browser.mjs"; import "./public/desk.js";',
    resolveDir:dir
  },
  bundle:true,write:false,format:"iife",platform:"browser",target:"es2022",
  supported:{"inline-script":true},legalComments:"none"
});
const js=result.outputFiles[0].text.replaceAll("/favicon.svg",logo);
if(/<\/script/i.test(js))throw Error("Unsafe inline script terminator");
const html='<!doctype html><html lang="en"><head><meta charset="utf-8">'+
  '<meta name="viewport" content="width=device-width,initial-scale=1">'+
  '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data:; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; connect-src \'none\'; form-action \'none\'; base-uri \'none\'">'+
  '<title>Relay · Portable sales desk</title><link rel="icon" href="'+logo+'">'+
  '<style>'+read("public/desk.css")+
  'header{gap:12px}nav{margin-left:1vw}.save-copy{color:#056b55}'+
  '@media(max-width:1180px){.online{display:none}.save-copy{margin-left:auto}.timer{margin-left:0}}'+
  '@media(max-width:960px){.timer span{display:none}nav button{padding-inline:6px}}'+
  '@media(max-width:740px){header{gap:5px}.timer{padding:7px}.save-copy{padding:7px 10px}}'+
  '</style></head><body><div id="relay"><p class="pad">Opening Relay… Please enable JavaScript in your browser.</p></div>'+
  '<script id="snapshot" type="application/json">{"id":"clean","row":null}</script>'+
  '<script id="program">'+js+'</script></body></html>';
writeFileSync(new URL("../Relay Portable.html",import.meta.url),html);
console.log("Built Relay Portable.html ("+Buffer.byteLength(html)+" bytes)");
