const { chromium } = require('playwright-core');
const BASE = 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const log = [];
  const ctx = await browser.newContext({ viewport: { width: 430, height: 932 }, locale: 'ar-EG' });
  const page = await ctx.newPage();
  const step = async (n, fn) => { try { const r = await fn(); log.push('OK ' + n + (r ? ' :: ' + r : '')); } catch (e) { log.push('FAIL ' + n + ': ' + e.message.split('\n')[0]); } };

  await step('student login', async () => {
    await page.goto(BASE + '/login');
    await page.getByRole('button', { name: /طالب/ }).first().click();
    await page.waitForURL('**/app/student');
  });

  await step('lecture2 locked by exam score', async () => {
    await page.goto(BASE + '/app/student/courses/crs_math3', { waitUntil: 'networkidle' });
    const body = await page.textContent('body');
    return body.includes('مقفول') ? 'lock badge present' : 'NO lock badge';
  });

  await step('locked item shows reason', async () => {
    const lockedHref = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll('a[href*="/app/student/items/"]'));
      return els.length ? els[els.length - 1].getAttribute('href') : null;
    });
    if (!lockedHref) return 'no item links';
    await page.goto(BASE + lockedHref, { waitUntil: 'networkidle' });
    const body = await page.textContent('body');
    return body.includes('هذا المحتوى مقفول') ? 'locked card with reasons' : 'unlocked: ' + lockedHref;
  });

  await step('support ticket create', async () => {
    await page.goto(BASE + '/app/support', { waitUntil: 'networkidle' });
    await page.locator('input[name="subject"]').fill('استفسار تجريبي آلي');
    await page.locator('textarea[name="body"]').fill('تذكرة اختبار للتأكد أن إنشاء التذكرة يعمل.');
    await page.getByRole('button', { name: /إرسال التذكرة/ }).click();
    await page.waitForURL('**/app/support/**', { timeout: 15000 });
    const body = await page.textContent('body');
    return body.includes('استفسار تجريبي آلي') ? 'ticket created' : 'ticket page missing';
  });
  await ctx.close();

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-EG' });
  const p2 = await ctx2.newPage();
  await step('teacher confirms pending order', async () => {
    await p2.goto(BASE + '/login');
    await p2.getByRole('button', { name: /مدرس/ }).first().click();
    await p2.waitForURL('**/app/teacher');
    await p2.goto(BASE + '/app/teacher/orders', { waitUntil: 'networkidle' });
    const btn = p2.getByRole('button', { name: /تأكيد وتفعيل/ }).first();
    if (await btn.count() === 0) return 'no pending order';
    await btn.click();
    await p2.waitForTimeout(1500);
    await p2.goto(BASE + '/app/teacher/students', { waitUntil: 'networkidle' });
    const students = await p2.textContent('body');
    return students.includes('مريم سامي') ? 'order confirmed + student listed' : 'student missing';
  });
  console.log(JSON.stringify(log, null, 1));
  await browser.close();
})();
