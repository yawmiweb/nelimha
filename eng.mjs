import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const PAGES = {
  student: ['/app/student','/app/student/courses/crs_math3','/app/student/wallet','/app/student/settings','/app/support','/app/forum','/app/notifications'],
  teacher: ['/app/teacher','/app/teacher/messages','/app/teacher/whatsapp','/app/teacher/storage','/app/teacher/profile','/app/teacher/settings' ].filter(Boolean),
  admin: ['/app/admin','/app/admin/users','/app/admin/finance','/app/admin/settings/points'],
};
const ALLOW = new Set(['PDF','SMS','WhatsApp','Whatsapp','whatsapp','MP4','WebM','IBAN','OTP','API','URL','https','http','ID','NLM','EGP','png','jpg','jpeg','webp','PNG','JPG','WebP','docx','zip']);
const b = await chromium.launch();
for (const [role, paths] of Object.entries(PAGES)) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1700);
  for (const path of paths) {
    try { await p.goto(B + path, { waitUntil: 'domcontentloaded', timeout: 15000 }); } catch { continue; }
    await p.waitForTimeout(300);
    const hits = await p.evaluate((allow) => {
      const out = [];
      const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (w.nextNode()) {
        const t = w.currentNode.nodeValue || '';
        const el = w.currentNode.parentElement;
        if (!el || !el.offsetParent) continue;
        if (el.closest('script,style,[dir="ltr"],input,textarea')) continue;
        const m = t.match(/[A-Za-z][A-Za-z0-9_.@-]{2,}/g);
        if (m) m.forEach(s => { if (!allow.includes(s) && !/^https?:/.test(s)) out.push(s + ' <' + (el.className || el.tagName).toString().slice(0, 16) + '>'); });
      }
      return [...new Set(out)].slice(0, 6);
    }, [...ALLOW]);
    if (hits.length) console.log(path, JSON.stringify(hits));
  }
  await c.close();
}
await b.close();
