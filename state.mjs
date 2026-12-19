import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type=submit]');
await p.waitForTimeout(1700);
const r = await p.goto(B + '/app/student/courses/crs_math3', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(700);
const t = await p.evaluate(() => document.body.innerText.replace(/\n+/g, ' | '));
const checks = {
  status: r.status(),
  units: ['الشهر الأول، النهايات والاتصال','الشهر الثاني، تطبيقات التفاضل'].map(u => u + '=' + t.includes(u)),
  lectures: ['المحاضرة الأولى','المحاضرة الثانية','المحاضرة الثالثة'].map(u => u + '=' + t.includes(u)),
  lockPill: t.includes('مقفول'),
  lockMsg: /لسه ما خلصتش/.test(t),
  progress: /%/g.test(t),
  breadcrumb: t.includes('كورساتي'),
  nextBadge: /كمّل من هنا/.test(t),
};
console.log(JSON.stringify(checks, null, 1));
const links = await p.evaluate(() => [...document.querySelectorAll('a[href*="/app/student/items/"], a[href*="/node/"]')].map(a => a.getAttribute('href')).slice(0, 4));
console.log('item links:', JSON.stringify(links));
await p.screenshot({ path: '/downloads/switch-1440.png', fullPage: true });
await b.close();
