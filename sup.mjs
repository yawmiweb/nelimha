import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const out = [];
for (const [role, paths] of Object.entries({
  support: ['/app/admin','/app/admin/tickets','/app/admin/support','/app/admin/queue','/app/admin/users','/app/admin/finance','/app/admin/subscriptions'],
  adminteam: ['/app/admin','/app/admin/team','/app/admin/announcements','/app/admin/money'],
})) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1900);
  console.log(role, 'landed:', p.url().replace(B, ''));
  for (const path of paths) {
    const r = await p.goto(B + path, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(300);
    const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | ').slice(0, 110));
    console.log(' ', r.status(), path, '->', t);
  }
  await c.close();
}
await b.close();
