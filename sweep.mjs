import { chromium } from 'playwright';
const role = process.argv[2] || 'student';
const b = await chromium.launch();
const p = await b.newPage({viewport:{width:1440,height:900}});
await p.goto('http://localhost:3999/login',{waitUntil:'networkidle'});
await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[name="password"]`,'Nelimha!2026');
await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
await p.waitForTimeout(1800);
const start = p.url();
const hrefs = [...new Set(await p.evaluate(()=>[...document.querySelectorAll('a[href^="/app/"]')].map(a=>a.getAttribute('href'))))].filter(h=>h && !h.includes('#'));
const rows = [];
for (const h of hrefs) {
  await p.goto('http://localhost:3999'+h,{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(350);
  const r = await p.evaluate(()=>({
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    h1: document.querySelector('h1')?.textContent?.trim().slice(0,28) ?? '',
    text: (document.body.innerText||'').slice(0,400),
  }));
  const bad = /404|مش موجود|حصل خطأ|Internal Server|Application error/.test(r.text);
  rows.push({h, over: r.over, h1: r.h1, bad});
}
console.log(JSON.stringify({role, start, count: rows.length, rows}, null, 1));
await b.close();
