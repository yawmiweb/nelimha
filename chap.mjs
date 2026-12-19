import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();
const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await c.newPage();
await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
await p.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[type=password]', 'Nelimha!2026');
await p.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type=submit]');
await p.waitForTimeout(1700);
await p.goto(B + '/app/student/items/itm_demo_video', { waitUntil: 'domcontentloaded' });
await p.waitForTimeout(900);
const box = await p.locator('.pp-stage').first().boundingBox();
await p.mouse.click(box.x + box.width/2, box.y + box.height/2);
await p.waitForTimeout(2500);
console.log(JSON.stringify(await p.evaluate(() => ({
  dots: document.querySelectorAll('.pp-dot').length,
  chapterLabel: document.querySelector('.pp-chapter')?.textContent?.trim().slice(0, 40),
  video: (() => { const v = document.querySelector('video'); return v ? { rs: v.readyState, t: Math.round(v.currentTime*10)/10, paused: v.paused } : null; })(),
}))));
await p.screenshot({ path: '/downloads/chapters-1440.png' });
await b.close();
