import { chromium } from 'playwright';
import fs from 'fs';
const B='http://127.0.0.1:3999';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:1280,height:800} });
const page = await ctx.newPage();
await page.goto(B+'/login',{waitUntil:'networkidle'});
await page.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[name="password"]','Nelimha!2026');
await page.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type="submit"]');
await page.waitForURL('**/app/**'); await page.waitForTimeout(1000);
const cdp = await ctx.newCDPSession(page); await cdp.send('Network.enable');
await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:800,downloadThroughput:200000,uploadThroughput:100000});
await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
await page.evaluate(()=>{ window.__log=[];
  setInterval(()=>{
    const sk=document.querySelector('.skel-page');
    let kind='none';
    if(sk){ const has=(s)=>!!sk.querySelector(s);
      kind = has('.skel-table')?'table':has('.skel-course')?'cards':has('.skel-tiles')?'tiles':has('.skel-row')?'list':'head'; }
    const active=(document.querySelector('.nav-item.active, .topnav-item.active')?.textContent||'').trim();
    const crumb=(document.querySelector('.crumbs')?.textContent||'').replace(/\s+/g,' ').trim();
    window.__log.push({t:Math.round(performance.now()),kind,active,crumb,path:location.pathname});
  },16);
});
const targets=['/app/student/courses','/app/student/results','/app/student','/app/student/tasks'];
for(const t of targets){ await page.evaluate(h=>document.querySelector('a[href="'+h+'"]')?.click(), t); await page.waitForTimeout(2600); }
const log=await page.evaluate(()=>window.__log);
const expect={'كورساتي':'cards','نتائجي':'list','الرئيسية':'tiles','المهام':'list'};
let bad=[], withSkel=0, doubleCount=0;
for(const r of log){
  if(r.kind==='none') continue;
  withSkel++;
  const want=expect[r.active];
  if(want && r.kind!==want) bad.push(r);
}
fs.writeFileSync('/tmp/shape.json',JSON.stringify({log,bad}));
console.log('samples',log.length,'withSkeleton',withSkel,'mismatch',bad.length);
console.log('first mismatches',JSON.stringify(bad.slice(0,4)));
await ctx.close(); await browser.close();
