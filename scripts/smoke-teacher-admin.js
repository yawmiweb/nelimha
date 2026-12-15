const { chromium } = require('playwright-core');
const BASE = 'http://localhost:3000';
(async () => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const log = [];
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-EG' });
  const page = await desktop.newPage();
  const step = async (n, fn) => { try { await fn(); log.push('OK ' + n); } catch (e) { log.push('FAIL ' + n + ': ' + e.message.split('\n')[0]); } };

  await step('teacher login', async () => {
    await page.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: /مدرس/ }).first().click();
    await page.waitForURL('**/app/teacher', { timeout: 20000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'artifacts/07-teacher-dashboard.png', fullPage: false });
  });
  await step('course builder', async () => {
    await page.goto(BASE + '/app/teacher/courses/crs_math3', { waitUntil: 'networkidle' });
    await page.screenshot({ path: 'artifacts/08-course-builder.png', fullPage: true });
  });
  await step('assessment editor', async () => {
    const link = page.locator('a[href*="/app/teacher/assessments/"]').first();
    await link.click();
    await page.waitForURL('**/app/teacher/assessments/**');
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'artifacts/09-assessment-editor.png', fullPage: false });
    log.push('assessment url: ' + page.url());
  });
  await step('attempts page', async () => {
    await page.getByRole('link', { name: /المحاولات/ }).click();
    await page.waitForTimeout(600);
    await page.screenshot({ path: 'artifacts/10-attempts.png', fullPage: true });
  });
  await step('orders page', async () => {
    await page.goto(BASE + '/app/teacher/orders', { waitUntil: 'networkidle' });
    await page.screenshot({ path: 'artifacts/11-orders.png', fullPage: true });
  });
  await desktop.close();

  const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'ar-EG' });
  const p2 = await ctx2.newPage();
  await step('admin login + queue', async () => {
    await p2.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await p2.getByRole('button', { name: /إدارة/ }).first().click();
    await p2.waitForURL('**/app/admin', { timeout: 20000 });
    await p2.goto(BASE + '/app/admin/queue', { waitUntil: 'networkidle' });
    await p2.screenshot({ path: 'artifacts/12-admin-queue.png', fullPage: true });
  });
  await step('landing desktop', async () => {
    await p2.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p2.screenshot({ path: 'artifacts/13-landing-desktop.png', fullPage: false });
  });
  await step('parent view', async () => {
    const ctx3 = await browser.newContext({ viewport: { width: 430, height: 932 }, locale: 'ar-EG' });
    const p3 = await ctx3.newPage();
    await p3.goto(BASE + '/login', { waitUntil: 'networkidle' });
    await p3.getByRole('button', { name: /ولي أمر/ }).first().click();
    await p3.waitForURL('**/app/parent', { timeout: 20000 });
    await p3.waitForTimeout(600);
    await p3.screenshot({ path: 'artifacts/14-parent-mobile.png', fullPage: true });
    await ctx3.close();
  });
  console.log(JSON.stringify(log, null, 1));
  await browser.close();
})();
