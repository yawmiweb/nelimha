import { chromium } from 'playwright';
const B='http://127.0.0.1:3999';
const br=await chromium.launch();
const PAGES={
  student:['/app/student','/app/student/courses','/app/student/courses/crs_math3','/app/student/books','/app/student/orders','/app/student/calendar','/app/student/results','/app/student/wallet','/app/settings','/app/support','/app/student/points','/app/student/mistakes'],
  teacher:['/app/teacher','/app/teacher/courses','/app/teacher/books','/app/teacher/orders','/app/teacher/students','/app/teacher/finance','/app/teacher/team','/app/teacher/stats','/app/settings','/app/support'],
  admin:['/app/admin','/app/admin/users','/app/admin/team','/app/admin/audit','/app/admin/book-orders','/app/admin/finance','/app/admin/dues','/app/admin/queue','/app/settings','/app/support'],
};
async function login(role, vp){
  const ctx=await br.newContext({viewport:vp}); const p=await ctx.newPage();
  await p.goto(B+'/login',{waitUntil:'domcontentloaded'});
  const f=`form.auth-demo-form:has(input[name="role"][value="${role}"])`;
  await p.fill(f+' input[name="password"]','Nelimha!2026');
  await p.click(f+' button[type="submit"]'); await p.waitForTimeout(1500); return p;
}
for (const [role,pages] of Object.entries(PAGES)) {
  for (const w of [360,390,1440]) {
    const p=await login(role,{width:w,height:w>800?900:844});
    for (const path of pages) {
      await p.goto(B+path,{waitUntil:'domcontentloaded'}); await p.waitForTimeout(900);
      const r=await p.evaluate(()=>{
        const iw=document.documentElement.clientWidth;
        const sw=document.documentElement.scrollWidth;
        const bad=[];
        document.querySelectorAll('main *').forEach(el=>{
          const b=el.getBoundingClientRect();
          if(b.width===0||b.height===0) return;
          if(b.right>iw+2||b.left<-2){ const t=(el.textContent||'').trim().slice(0,28); bad.push(el.className? String(el.className).slice(0,24):el.tagName); }
        });
        return {iw,sw,over:[...new Set(bad)].slice(0,4)};
      });
      const flag = r.sw>r.iw+1 || r.over.length;
      if(flag) console.log('ISSUE', role, w, path, 'sw', r.sw, 'cw', r.iw, 'over', JSON.stringify(r.over));
    }
  }
  console.log('DONE', role);
}
await br.close();
