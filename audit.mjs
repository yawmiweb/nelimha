import { chromium } from "playwright";
import fs from "node:fs";
const ROLES={teacher:3,admin:5,student:2,parent:4};
const role=process.argv[2], idx=ROLES[role];
const b=await chromium.launch();
const c=await b.newContext({viewport:{width:1440,height:1000}});
const p=await c.newPage();
await p.goto("http://localhost:3999/login",{waitUntil:"domcontentloaded"});
await p.locator("button").nth(idx).click(); await p.waitForTimeout(1500);
await p.goto("http://localhost:3999/app",{waitUntil:"domcontentloaded"}); await p.waitForTimeout(400);
const nav=await p.evaluate(()=>{
  const aside=document.querySelector("aside")||document.body;
  return [...aside.querySelectorAll("a")].map(a=>({href:a.getAttribute("href"),label:(a.textContent||"").trim().slice(0,40)}));
});
const pages={};
const seen=new Set();
for(const it of nav){
  if(!it.href||!it.href.startsWith("/app")||seen.has(it.href)) continue;
  seen.add(it.href);
  const r=await p.goto("http://localhost:3999"+it.href,{waitUntil:"domcontentloaded"}).catch(()=>null);
  await p.waitForTimeout(120);
  const info=await p.evaluate(()=>({
    title:document.title,
    btns:[...document.querySelectorAll("button")].map(x=>({t:(x.textContent||"").trim().slice(0,32),type:x.type,disabled:x.disabled,inForm:!!x.closest("form")})),
    links:[...document.querySelectorAll("a")].map(x=>({h:x.getAttribute("href"),t:(x.textContent||"").trim().slice(0,32)})).filter(x=>x.h&&x.h.startsWith("/app"))
  })).catch(()=>null);
  pages[it.href]={status:r?r.status():0,label:it.label,...(info||{})};
}
await b.close();
fs.writeFileSync(`/downloads/nelimha/audit-${role}.json`,JSON.stringify({nav,pages},null,1));
console.log(role,Object.keys(pages).length);
