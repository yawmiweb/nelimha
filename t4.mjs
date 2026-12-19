import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="teacherbio"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="teacherbio"]) button[type=submit]');
await p.waitForTimeout(1900);
console.log('landed:', p.url().replace(B, ''));
await p.goto(B + '/app/teacher/orders', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(600);
const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
console.log('sees biology order:', t.includes('الأحياء'), '| sees TEST ref:', /TEST-/.test(t));
const btn = p.locator('button:has-text("تأكيد وتفعيل")');
console.log('confirm buttons:', await btn.count());
if (await btn.count()) {
  await btn.first().click();
  await p.waitForTimeout(3000);
  console.log('after confirm:', p.url().replace(B, ''));
}
await c.close();
// student checks access
const c2 = await b.newContext({ viewport: { width: 1440, height: 900 } });
const q = await c2.newPage();
await q.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await q.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[type=password]', 'Nelimha!2026');
await q.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type=submit]');
await q.waitForTimeout(1700);
const r = await q.goto(B + '/app/student/courses/crs_biology_demo', { waitUntil: 'domcontentloaded' });
console.log('student course access:', r.status());
const t2 = await q.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 150));
console.log('course page:', t2);
await b.close();
