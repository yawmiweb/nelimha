import { chromium } from 'playwright';
const b = await chromium.launch();
for (const w of [390, 1440]) {
  const p = await (await b.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 } })).newPage();
  await p.goto('http://127.0.0.1:3999/login', { waitUntil: 'networkidle' });
  const f = p.locator('form.auth-demo-form:has(input[name="role"][value="admin"])');
  await f.locator('input[name="password"]').fill('Nelimha!2026');
  await f.locator('button[type="submit"]').click();
  await p.waitForTimeout(1800);
  await p.goto('http://127.0.0.1:3999/app/admin/announcements', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const m = await p.evaluate(() => {
    const de = document.documentElement;
    const over = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > de.clientWidth + 1.5 || r.left < -1.5) && getComputedStyle(el).position !== 'fixed'; }).map(el => el.className || el.tagName);
    const sw = [...document.querySelectorAll('.ann-swatch')].map(s => { const r = s.getBoundingClientRect(); return { w: Math.round(r.width), right: Math.round(r.right), bg: getComputedStyle(s).backgroundImage.slice(0, 24) }; });
    return { over, sw, swcount: sw.length };
  });
  console.log(w, JSON.stringify(m));
  await p.screenshot({ path: `/downloads/ann-fix-${w}.png`, fullPage: true });
}
await b.close();
