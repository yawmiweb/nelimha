import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const HUB = {
  student: ['/app/student','/app/student/courses/crs_math3','/app/student/wallet','/app/settings','/app/support','/app/forum'],
  parent: ['/app/parent','/app/parent/children','/app/settings'],
  teacher: ['/app/teacher','/app/teacher/courses/crs_math3','/app/teacher/storage','/app/teacher/books','/app/teacher/settings'],
  freelancer: ['/app/freelancer','/app/settings'],
  admin: ['/app/admin','/app/admin/users','/app/admin/subscriptions','/app/admin/oneoff','/app/admin/finance'],
};
const b = await chromium.launch();
const bad = [];
let checked = 0;
for (const [role, hubs] of Object.entries(HUB)) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1700);
  const links = new Set();
  for (const h of hubs) {
    try {
      await p.goto(B + h, { waitUntil: 'domcontentloaded', timeout: 15000 });
      await p.waitForTimeout(250);
      const hs = await p.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href').split('?')[0]));
      hs.forEach(x => links.add(x));
    } catch {}
  }
  for (const l of links) {
    if (l.startsWith('/login') || l.startsWith('/logout')) continue;
    checked++;
    try {
      const r = await p.goto(B + l, { waitUntil: 'domcontentloaded', timeout: 15000 });
      if (r.status() !== 200) bad.push(`${role} ${r.status()} ${l}`);
    } catch (e) { bad.push(`${role} NAVFAIL ${l}`); }
  }
  await c.close();
}
console.log('checked', checked, 'bad', bad.length);
bad.slice(0, 25).forEach(x => console.log(x));
await b.close();
