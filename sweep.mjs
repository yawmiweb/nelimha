import { chromium } from 'playwright';
import fs from 'fs';
const BASE = 'http://127.0.0.1:3999';
const PAGES = {
  student: [['home','/app'],['courses','/app/student/courses'],['books','/app/student/books'],['orders','/app/student/orders'],['wallet','/app/student/wallet'],['points','/app/student/points'],['mistakes','/app/student/mistakes'],['calendar','/app/student/calendar'],['tasks','/app/student/tasks'],['support','/app/support'],['settings','/app/settings'],['notifications','/app/notifications']],
  teacher: [['home','/app'],['courses','/app/teacher/courses'],['books','/app/teacher/books'],['bookorders','/app/teacher/books/orders'],['orders','/app/teacher/orders'],['students','/app/teacher/students'],['wallet','/app/teacher/wallet'],['payments','/app/teacher/payments'],['team','/app/teacher/team'],['profile','/app/teacher/profile'],['stats','/app/teacher/stats'],['freelancers','/app/teacher/freelancers'],['calendar','/app/teacher/calendar'],['support','/app/support'],['settings','/app/settings'],['notifications','/app/notifications']],
  admin: [['home','/app/admin'],['users','/app/admin/users'],['catalog','/app/admin/catalog'],['money','/app/admin/money'],['audit','/app/admin/audit'],['queue','/app/admin/queue'],['support','/app/admin/support'],['announcements','/app/admin/announcements'],['settings','/app/settings'],['notifications','/app/notifications']],
  freelancer: [['home','/app'],['offers','/app/freelancer/offers'],['deals','/app/freelancer/deals'],['settings','/app/settings'],['notifications','/app/notifications']],
};
fs.mkdirSync('/downloads/sweep2', { recursive: true });
const out = [];
const b = await chromium.launch();
const ROLES = process.argv.slice(2);
for (const [role, list] of Object.entries(PAGES)) {
  if (ROLES.length && !ROLES.includes(role)) continue;
  for (const width of [390, 1440]) {
    const ctx = await b.newContext({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const p = await ctx.newPage();
    await p.goto(BASE + '/login', { waitUntil: 'networkidle' });
    const form = p.locator(`form.auth-demo-form:has(input[name="role"][value="${role}"])`);
    await form.locator('input[name="password"]').fill('Nelimha!2026');
    await form.locator('button[type="submit"]').click();
    await p.waitForTimeout(1800);
    for (const [slug, path] of list) {
      const res = await p.goto(BASE + path, { waitUntil: 'networkidle' });
      await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const de = document.documentElement;
        const over = [...document.querySelectorAll('body *')].filter(el => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && (r.right > de.clientWidth + 1.5 || r.left < -1.5) && getComputedStyle(el).position !== 'fixed';
        }).map(el => (el.className && typeof el.className === 'string' ? el.className.split(' ')[0] : el.tagName) + '|' + Math.round(el.getBoundingClientRect().right)).slice(0, 6);
        const clipped = [...document.querySelectorAll('body *')].filter(el => el.children.length === 0 && el.textContent.trim() && el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow !== 'visible').length;
        return { over, clipped, h1: (document.querySelector('h1')?.textContent || '').trim().slice(0, 40), sw: de.scrollWidth, cw: de.clientWidth };
      });
      const file = `/downloads/sweep2/${role}-${slug}-${width}.png`;
      await p.screenshot({ path: file, fullPage: true });
      out.push({ role, slug, path, width, status: res?.status(), ...m });
      console.log(JSON.stringify(out[out.length - 1]));
    }
    await ctx.close();
  }
}
await b.close();
fs.writeFileSync('/tmp/sweep2-' + (process.argv.slice(2).join('-') || 'all') + '.json', JSON.stringify(out, null, 1));
