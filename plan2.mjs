import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
// teacher requests a plan
const c1 = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c1.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="teacher"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="teacher"]) button[type=submit]');
await p.waitForTimeout(1700);
const r = await p.goto(B + '/app/teacher/plan', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(500);
const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
console.log('plan page', r.status(), t.slice(0, 260));
const btns = await p.locator('button:has-text("اختار الخطة")').count();
console.log('choose buttons:', btns);
if (btns) {
  await p.locator('button:has-text("اختار الخطة")').first().click();
  await p.waitForTimeout(2500);
  console.log('after request:', p.url().replace(B, ''));
  console.log((await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '))).slice(0, 200));
}
await c1.close();
await b.close();
