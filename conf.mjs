import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
// teacher4 owns biology course; log in as teacher (usr_teacher) then check its own orders
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="teacher"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="teacher"]) button[type=submit]');
await p.waitForTimeout(1700);
await p.goto(B + '/app/teacher/orders', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(500);
const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
console.log('teacher orders contains biology:', t.includes('الأحياء'), '| contains TEST ref:', /TEST-/.test(t));
console.log(t.slice(0, 300));
await b.close();
