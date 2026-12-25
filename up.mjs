import { chromium } from 'playwright';
const B='http://localhost:3999';
const rec=(s,d)=>console.log(s,'→',JSON.stringify(d).slice(0,300));
const norm = s=>s.replace(/\u0640/g,'');
const b = await chromium.launch();
const p = await (await b.newContext()).newPage();
await p.setViewportSize({width:390,height:844});
await p.goto(B+'/login',{waitUntil:'domcontentloaded'});
await p.locator('form.auth-demo-form:has(input[name="role"][value="teacher"]) input[name="password"]').fill('Nelimha!2026');
await p.locator('form.auth-demo-form:has(input[name="role"][value="teacher"]) button').click();
await p.waitForURL(u=>!u.pathname.startsWith('/login'),{timeout:30000});
// افتح محاضرة عندها قسم لإضافة ملف
await p.goto(B+'/app/teacher/lectures/lec_ecf7fa7df97c4f739a811d',{waitUntil:'domcontentloaded'}).catch(()=>{});
await p.waitForTimeout(800);
rec('lecture page', {url: p.url(), body: norm(await p.locator('body').innerText()).slice(0,120)});
const forms = await p.evaluate(()=>Array.from(document.querySelectorAll('form')).map((f,i)=>({i,names:Array.from(f.querySelectorAll('input,select,textarea')).map(e=>e.name||e.type).slice(0,5),btn:(f.querySelector('button[type="submit"]')?.textContent||'').trim().slice(0,20)})));
rec('forms', {forms: forms.slice(0,8)});
await b.close();
