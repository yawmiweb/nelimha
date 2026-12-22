import { chromium } from 'playwright';
const B='http://127.0.0.1:3999';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:1280,height:800} });
const page = await ctx.newPage();
let cur=''; const hits={};
page.on('pageerror',e=>{ const m=String(e).slice(0,60); (hits[cur] ||= new Set()).add(m); });
await page.goto(B+'/login',{waitUntil:'networkidle'});
cur='login';
await page.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[name="password"]','Nelimha!2026');
await page.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type="submit"]');
await page.waitForURL(/\/app/,{timeout:20000}).catch(()=>{});
for (const t of ['/app/student','/app/student/courses','/app/student/results','/app/student/tasks','/app/student/mistakes','/app/student/wallet','/app/student/notifications']){
  cur=t; await page.goto(B+t,{waitUntil:'networkidle'}); await page.waitForTimeout(900);
}
const out={}; for(const k in hits) out[k]=[...hits[k]];
console.log(JSON.stringify(out));
await ctx.close(); await browser.close();
