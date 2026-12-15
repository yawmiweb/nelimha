const { chromium } = require('playwright-core');
const BASE = 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const log = [];
  const step = async (name, fn) => { try { await fn(); log.push('OK ' + name); } catch (e) { log.push('FAIL ' + name + ': ' + e.message.split('\n')[0]); } };

  await step('login student', async () => {
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /طالب/ }).first().click();
    await page.waitForURL('**/app/student', { timeout: 20000 });
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'artifacts/01-student-home-mobile.png', fullPage: true });

  await step('open course', async () => {
    await page.goto(BASE + '/app/student/courses/crs_math3', { waitUntil: 'networkidle' });
    await page.screenshot({ path: 'artifacts/02-course-player-mobile.png', fullPage: true });
  });

  await step('open homework intro', async () => {
    const links = await page.locator('a[href*="/app/student/assessments/"]').all();
    if (!links.length) throw new Error('no assessment links');
    await links[0].click();
    await page.waitForURL('**/app/student/assessments/**');
    await page.screenshot({ path: 'artifacts/03-assessment-intro.png', fullPage: true });
  });

  await step('start attempt', async () => {
    await page.getByRole('button', { name: /ابدأ الآن/ }).click();
    await page.waitForURL('**/app/student/attempts/**', { timeout: 20000 });
    await page.waitForTimeout(1200);
    await page.screenshot({ path: 'artifacts/04-solve-q1.png', fullPage: true });
  });

  await step('answer questions', async () => {
    for (let i = 0; i < 10; i++) {
      const opts = page.locator('.option-btn');
      const n = await opts.count();
      if (n === 0) throw new Error('no options at q' + (i + 1));
      await opts.nth(i % n).click();
      await page.waitForTimeout(250);
      if (i === 2) await page.screenshot({ path: 'artifacts/05-solve-q3-answered.png', fullPage: true });
      if (i < 9) { await page.getByRole('button', { name: /التالي/ }).click(); await page.waitForTimeout(250); }
    }
  });

  await step('submit', async () => {
    await page.getByRole('button', { name: /^تسليم$/ }).click();
    await page.waitForTimeout(600);
    await page.getByRole('button', { name: /تأكيد التسليم/ }).click();
    await page.waitForURL('**/app/student/results/**', { timeout: 25000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: 'artifacts/06-result-mobile.png', fullPage: true });
  });

  const score = await page.locator('h2').first().textContent().catch(() => '');
  console.log(JSON.stringify({ log, score }, null, 1));
  await browser.close();
})();
