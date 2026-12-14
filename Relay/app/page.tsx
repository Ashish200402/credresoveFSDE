"use client";
import { useEffect } from "react";
export default function Home(){
  useEffect(()=>{
    const s=document.createElement("script");
    s.type="module";
    s.src="/desk.js";
    document.body.appendChild(s);
    return ()=>s.remove();
  },[]);
  return <div id="relay"/>;
}
