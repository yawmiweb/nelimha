import { chromium } from 'playwright';
const B='http://127.0.0.1:3999';
const roles={student:['/app/student','/app/student/courses','/app/student/tasks','/app/student/results','/app/student/mistakes','/app/student/wallet','/app/student/notifications'],teacher:['/app/teacher','/app/teacher/courses','/app/teacher/students','/app/teacher/books','/app/teacher/wallet'],admin:['/app/admin','/app/admin/users','/app/admin/courses','/app/admin/payments','/app/admin/announcements']};
const browser = await chromium.launch();
const out=[];
for (const [role,list] of Object.entries(roles)){
  const ctx = await browser.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true, deviceScaleFactor:2 });
  const page = await ctx.newPage();
  const errs=[]; page.on('pageerror',e=>errs.push(String(e).slice(0,80)));
  await page.goto(B+'/login',{waitUntil:'networkidle'});
  await page.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[name="password"]`,'Nelimha!2026');
  await page.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type="submit"]`);
  await page.waitForURL('**/app/**'); await page.waitForTimeout(900);
  for (const t of list){
    await page.goto(B+t,{waitUntil:'networkidle'}).catch(()=>{});
    await page.waitForTimeout(500);
    const r = await page.evaluate(()=>{
      const docW=document.documentElement.scrollWidth, win=window.innerWidth;
      const bad=[];
      document.querySelectorAll('main *').forEach(el=>{ const s=getComputedStyle(el);
        if(s.overflowX==='visible' && el.scrollWidth>el.clientWidth+3 && el.clientWidth>0 && el.children.length<6){ bad.push((el.className||el.tagName).toString().slice(0,40)); } });
      const title=(document.querySelector('.page-title')?.textContent||'').trim().slice(0,30);
      return {docW,win,over:docW-win>2,title,bad:[...new Set(bad)].slice(0,4)};
    }).catch(e=>({err:String(e).slice(0,60)}));
    out.push({role,path:t,...r});
  }
  if(errs.length) out.push({role,errors:errs.slice(0,3)});
  await ctx.close();
}
console.log(JSON.stringify(out.filter(o=>o.over||o.err||o.errors||(o.bad&&o.bad.length)),null,0));
console.log('checked',out.filter(o=>o.path).length);
await browser.close();
