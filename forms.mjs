import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const TARGETS = {
  student: ['/app/settings'],
  teacher: ['/app/settings','/app/teacher/profile','/app/teacher/groups'],
  admin: ['/app/admin/settings/points','/app/admin/support'],
  parent: ['/app/settings'],
};
const b = await chromium.launch();
const results = [];
for (const [role, paths] of Object.entries(TARGETS)) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1700);
  for (const path of paths) {
    await p.goto(B + path, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(500);
    const forms = await p.locator('form').count();
    const subs = await p.locator('form button[type=submit]').count();
    let saved = 'no-submit';
    if (subs) {
      const before = await p.evaluate(() => document.body.innerText.length);
      await p.locator('form button[type=submit]').first().click();
      await p.waitForTimeout(2200);
      const txt = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
      saved = /اتحفظ|تم الحفظ|اتحفظت|تم التحديث|saved=1|تم/.test(txt) ? 'ok' : 'NO-CONFIRM';
      const err = /خطأ|مشكلة|فشل|error/i.test(txt) ? 'ERRTEXT' : '';
      results.push({ role, path, forms, subs, saved, err, url: p.url().replace(B, '') });
      continue;
    }
    results.push({ role, path, forms, subs, saved });
  }
  await c.close();
}
results.forEach(r => console.log(JSON.stringify(r)));
await b.close();
