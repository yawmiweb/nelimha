import { chromium } from 'playwright';
import fs from 'node:fs';
const B = 'http://localhost:3999';
const ROUTES = {
  student: ['/app/student','/app/student/courses','/app/student/courses/crs_math3','/app/student/courses/crs_math3/content','/app/student/books','/app/student/wallet','/app/student/payments','/app/student/points','/app/student/orders','/app/student/results','/app/student/mistakes','/app/student/tasks','/app/student/calendar','/app/student/search','/app/student/favorites','/app/student/settings','/app/student/activate','/app/notifications','/app/forum','/app/support','/app/settings','/app/student/subscribe/crs_math3','/app/student/items/itm_083262e108fd4fb9938c77','/app/student/attempts/att_48e8864d39b24b788e98b5'],
  parent: ['/app/parent','/app/parent/children','/app/parent/children/usr_student','/app/parent/results','/app/parent/results/att_demo_unanswered','/app/parent/link','/app/notifications','/app/settings','/app/support'],
  teacher: ['/app/teacher','/app/teacher/courses','/app/teacher/courses/crs_math3','/app/teacher/courses/crs_math3/content','/app/teacher/students','/app/teacher/students/usr_student','/app/teacher/orders','/app/teacher/assessments','/app/teacher/assessments/asm_61514a67aca049b79765d2','/app/teacher/assessments/asm_61514a67aca049b79765d2/attempts','/app/teacher/books','/app/teacher/books/new','/app/teacher/books/orders/bko_007a3e2e6af14cde906d28','/app/teacher/codes','/app/teacher/finance','/app/teacher/wallet','/app/teacher/plan','/app/teacher/storage','/app/teacher/profile','/app/teacher/preview/profile','/app/teacher/stats','/app/teacher/announcements','/app/teacher/messages','/app/teacher/groups','/app/teacher/freelancers','/app/teacher/team','/app/teacher/support','/app/teacher/whatsapp','/app/teacher/whatsapp/send','/app/teacher/story','/app/teacher/payments','/app/teacher/lectures','/app/notifications','/app/forum','/app/settings'],
  freelancer: ['/app/freelancer','/app/freelancer/offers','/app/freelancer/deals','/app/notifications','/app/settings','/app/support'],
  admin: ['/app/admin','/app/admin/users','/app/admin/courses','/app/admin/queue','/app/admin/queue/vrq_7a5e833a95e44f7d8b60fd','/app/admin/audit','/app/admin/audit/aud_371bad8d3dab4cc7b637e1','/app/admin/tickets','/app/admin/support','/app/admin/stats','/app/admin/usage','/app/admin/money','/app/admin/finance','/app/admin/dues','/app/admin/wallet','/app/admin/book-orders','/app/admin/catalog','/app/admin/subscriptions','/app/admin/settings/points','/app/admin/events','/app/admin/announcements','/app/admin/team','/app/admin/password-resets','/app/admin/wa-service','/app/admin/whatsapp','/app/admin/whatsapp/send','/app/admin/oneoff','/app/notifications','/app/settings','/app/forum','/app/support'],
};
const b = await chromium.launch();
const out = [];
const links = new Set();
for (const [role, paths] of Object.entries(ROUTES)) {
  const c = await b.newContext({ viewport: { width: 390, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1700);
  for (const path of paths) {
    const errs = [];
    const onErr = e => errs.push('PAGEERROR ' + String(e).slice(0, 80));
    const onCon = m => { if (m.type() === 'error') errs.push(m.text().slice(0, 80)); };
    p.on('pageerror', onErr); p.on('console', onCon);
    let status = 0;
    try { const r = await p.goto(B + path, { waitUntil: 'domcontentloaded', timeout: 20000 }); status = r.status(); }
    catch (e) { out.push({ role, path, status: 'NAVFAIL', errs: [e.message.slice(0, 60)] }); p.off('pageerror', onErr); p.off('console', onCon); continue; }
    await p.waitForTimeout(320);
    const info = await p.evaluate(() => {
      const hrefs = [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href'));
      const formsNoAction = [...document.querySelectorAll('form')].filter(f => !f.getAttribute('action')).length;
      const textLen = document.body.innerText.trim().length;
      const deadBtns = [...document.querySelectorAll('button')].filter(bt => bt.type === 'button' && !bt.onclick && !bt.getAttribute('aria-label') && !bt.closest('[data-keep]')).length;
      return { hrefs, formsNoAction, textLen, deadBtns };
    });
    info.hrefs.forEach(h => links.add(h.split('?')[0]));
    out.push({ role, path, status, errs: errs.slice(0, 3), formsNoAction: info.formsNoAction, textLen: info.textLen });
    p.off('pageerror', onErr); p.off('console', onCon);
  }
  await c.close();
}
fs.writeFileSync('/tmp/crawl.json', JSON.stringify(out, null, 1));
fs.writeFileSync('/tmp/links.json', JSON.stringify([...links], null, 1));
const bad = out.filter(r => r.status !== 200 || r.errs.length || r.textLen < 120);
console.log('PAGES', out.length, 'BAD', bad.length, 'LINKS', links.size);
for (const r of bad) console.log(JSON.stringify(r));
await b.close();
