import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
// student creates order on crs_biology_demo
const c1 = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c1.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type=submit]');
await p.waitForTimeout(1700);
await p.goto(B + '/app/student/subscribe/crs_biology_demo', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(400);
const hasMethods = await p.locator('input[name="methodId"]').count();
console.log('payment methods on page:', hasMethods);
if (hasMethods) {
  await p.locator('form:has(input[name="methodId"]) button[type=submit]').first().click();
  await p.waitForTimeout(3000);
  console.log('after create order:', p.url().replace(B, ''));
  console.log((await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '))).slice(0, 200));
}
await c1.close();
// teacher confirms
const c2 = await b.newContext({ viewport: { width: 1440, height: 900 } });
const q = await c2.newPage();
await q.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await q.fill('form.auth-demo-form:has(input[name="role"][value="teacher"]) input[type=password]', 'Nelimha!2026');
await q.click('form.auth-demo-form:has(input[name="role"][value="teacher"]) button[type=submit]');
await q.waitForTimeout(1700);
await q.goto(B + '/app/teacher/orders', { waitUntil: 'domcontentloaded' });
await q.waitForTimeout(500);
const t = await q.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
console.log('teacher sees biology order:', t.includes('الأحياء'));
const confirmBtn = q.locator('button:has-text("تأكيد وتفعيل")');
console.log('confirm buttons:', await confirmBtn.count());
if (await confirmBtn.count()) {
  await confirmBtn.first().click();
  await q.waitForTimeout(3000);
  console.log('after confirm:', q.url().replace(B, ''));
}
await c2.close();
await b.close();
