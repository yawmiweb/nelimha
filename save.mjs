import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="teacher"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="teacher"]) button[type=submit]');
await p.waitForTimeout(1700);

// teacher profile: change headline/bio then reload
await p.goto(B + '/app/teacher/profile', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(600);
const info = await p.evaluate(() => {
  const forms = [...document.querySelectorAll('.page form')].map(f => ({
    fields: [...f.querySelectorAll('input[name],textarea[name],select[name]')].map(i => i.name + ':' + i.tagName),
    btn: (f.querySelector('button[type=submit]')?.textContent || '').trim().slice(0, 20),
  }));
  return forms.slice(0, 8);
});
console.log(JSON.stringify(info, null, 1));
await b.close();
