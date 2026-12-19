import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="teacherbio"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="teacherbio"]) button[type=submit]');
await p.waitForTimeout(1900);
await p.goto(B + '/app/teacher/orders', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(600);
await p.locator('button:has-text("تأكيد وتفعيل")').first().click();
await p.waitForTimeout(600);
const okBtn = p.locator('button:has-text("أيوه، كمّل")');
console.log('dialog ok buttons:', await okBtn.count());
if (await okBtn.count()) { await okBtn.first().click(); await p.waitForTimeout(3000); }
console.log('after confirm:', p.url().replace(B, ''));
await b.close();
