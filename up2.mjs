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
await p.goto(B+'/app/teacher/lectures/lec_69130a1c4bee41fd82803f?add=file&sec=sec_dc95579099bc47a1af8f9d',{waitUntil:'domcontentloaded'});
await p.waitForTimeout(1200);
const fileForm = p.locator('form:has(input[type="file"])').first();
rec('file form', {found: await fileForm.count()});
if (await fileForm.count()) {
  await fileForm.locator('input[name="title"]').fill('ملزمة كبيرة للاختبار');
  await fileForm.locator('input[type="file"]').setInputFiles('/downloads/big-test.pdf');
  await p.waitForTimeout(800);
  await fileForm.locator('button[type="submit"]').click();
  await p.waitForTimeout(8000);
  rec('after upload', {url: p.url(), errs: (await p.locator('.alert, .field-err').allInnerTexts()).map(s=>norm(s).slice(0,90))});
}
await b.close();
