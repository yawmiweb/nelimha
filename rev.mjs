import { chromium } from 'playwright';
const routes = [
 ['admin','/app/admin/oneoff'],['admin','/app/admin/tickets'],
 ['admin','/app/admin/audit/aud_371bad8d3dab4cc7b637e1'],['admin','/app/admin/queue/vrq_7a5e833a95e44f7d8b60fd'],
 ['admin','/app/admin/whatsapp/send'],['admin','/app/admin/settings/points'],
 ['teacher','/app/teacher/courses/crs_math3'],['teacher','/app/teacher/students/usr_student'],
 ['teacher','/app/teacher/books/orders/bko_007a3e2e6af14cde906d28'],['teacher','/app/teacher/assessments/asm_61514a67aca049b79765d2'],
 ['teacher','/app/teacher/finance'],['teacher','/app/teacher/messages'],['teacher','/app/teacher/plan'],
 ['teacher','/app/teacher/storage'],['teacher','/app/teacher/team'],['teacher','/app/teacher/profile'],
 ['teacher','/app/teacher/support'],['teacher','/app/teacher/freelancers'],['teacher','/app/teacher/whatsapp'],
 ['student','/app/student/courses/crs_math3'],['student','/app/student/lectures/lec_e26167bbccb247eebfc5ba'],
 ['student','/app/student/orders/ord_confirmed'],['student','/app/student/results'],['student','/app/student/mistakes'],
 ['student','/app/student/tasks'],['student','/app/student/calendar'],['student','/app/student/search'],
 ['student','/app/student/assessments/asm_61514a67aca049b79765d2'],['student','/app/student/settings'],['student','/app/student/story'],
 ['parent','/app/parent/children'],['parent','/app/parent/results'],['parent','/app/parent/link'],
 ['freelancer','/app/freelancer/offers'],['freelancer','/app/freelancer/deals'],
 ['student','/app/support/tkt_f00272599f90475c98474a'],['student','/app/forum/ftp_a4d4f268b7c04a6285cb2f'],
 ['student','/app/notifications'],['student','/app/settings'],
];
const b = await chromium.launch();
const ctxs = {};
let i = 0;
for (const [role, path] of routes) {
  if (!ctxs[role]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 900 } });
    const p = await ctx.newPage();
    await p.goto('http://localhost:3999/login', { waitUntil: 'domcontentloaded' });
    await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
    await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
    await p.waitForTimeout(1800);
    ctxs[role] = ctx;
  }
  const p = await ctxs[role].newPage();
  let status = 0;
  try { const r = await p.goto('http://localhost:3999' + path, { waitUntil: 'domcontentloaded', timeout: 15000 }); status = r.status(); } catch (e) { console.log(path, 'NAVFAIL', e.message.slice(0,60)); await p.close(); continue; }
  await p.waitForTimeout(450);
  const rep = await p.evaluate(() => {
    const vw = innerWidth;
    const doc = { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth };
    const over = [];
    document.querySelectorAll('body *').forEach(el => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0 && (r.right > vw + 1 || r.left < -1)) over.push((el.className || el.tagName).toString().slice(0, 34) + '@' + Math.round(r.left) + '..' + Math.round(r.right));
    });
    const clip = [];
    document.querySelectorAll('body *').forEach(el => {
      if (el.children.length === 0 && el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0 && getComputedStyle(el).overflowX !== 'visible' ) clip.push((el.className||el.tagName).toString().slice(0,30)+':'+(el.textContent||'').trim().slice(0,20));
    });
    const eng = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      const t = w.currentNode.nodeValue || '';
      const el = w.currentNode.parentElement;
      if (!el || !el.offsetParent) continue;
      if (el.closest('[dir="ltr"],input,textarea,script,style')) continue;
      const m = t.match(/[A-Za-z]{3,}[^ ]*/g);
      if (m) m.forEach(s => { if (!/^https?:/.test(s)) eng.push(s.slice(0,24) + ' <' + (el.className||el.tagName).toString().slice(0,18) + '>'); });
    }
    const dash = [];
    const w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w2.nextNode()) { const t = w2.currentNode.nodeValue || ''; if (/[—–]/.test(t)) dash.push(t.trim().slice(0,26)); }
    const small = [];
    document.querySelectorAll('a.btn, button, a[role=button]').forEach(el => { const r = el.getBoundingClientRect(); if (r.width>0 && (r.height < 34 || r.width < 34)) small.push((el.textContent||'').trim().slice(0,14)+':'+Math.round(r.width)+'x'+Math.round(r.height)); });
    return { doc, over: over.slice(0,5), overN: over.length, clip: clip.slice(0,4), eng: [...new Set(eng)].slice(0,6), dash: [...new Set(dash)].slice(0,3), small: [...new Set(small)].slice(0,5) };
  });
  const bad = rep.overN || rep.clip.length || rep.eng.length || rep.dash.length || rep.small.length || status !== 200;
  await p.screenshot({ path: `/downloads/z-${String(i).padStart(2,'0')}.png`, fullPage: true });
  console.log(`${i} ${status} ${path} ${bad ? JSON.stringify(rep) : 'ok'}`);
  i++;
  await p.close();
}
await b.close();
