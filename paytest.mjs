import { chromium } from 'playwright';
import Database from 'better-sqlite3';
const DB = '/downloads/nelimha/data/nelimha.db';
const U = 'usr_student';
const q = (sql, ...a) => new Database(DB, { readonly: true }).prepare(sql).get(...a);
const bal = () => Number(q(`SELECT balance_cents b FROM wallets WHERE user_id = ?`, U)?.b ?? 0);
const sumAll = () => Number(q(`SELECT COALESCE(SUM(amount_cents),0) s FROM wallet_txns WHERE user_id=? AND status='posted'`, U).s);
const sumFixed = () => Number(q(`SELECT COALESCE(SUM(amount_cents),0) s FROM wallet_txns WHERE user_id=? AND status='posted' AND kind<>'manual_payment'`, U).s);
const cnt = () => Number(q(`SELECT COUNT(*) c FROM wallet_txns WHERE user_id=? AND kind='manual_payment'`, U).c);
const log = (t) => console.log(`${t}: balance=${bal()} sumAll=${sumAll()} sumFixed=${sumFixed()} manual=${cnt()}`);

const b = await chromium.launch();
const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
await p.goto('http://127.0.0.1:3999/login', { waitUntil: 'networkidle' });
const f = p.locator('form.auth-demo-form:has(input[name="role"][value="admin"])');
await f.locator('input[name="password"]').fill('Nelimha!2026');
await f.locator('button[type="submit"]').click();
await p.waitForTimeout(1800);
log('start');
for (const round of [1, 2]) {
  await p.goto(`http://127.0.0.1:3999/app/admin/users?tab=students&edit=${U}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  const form = p.locator('form:has(select[name="courseId"])');
  await form.locator('select[name="courseId"]').selectOption({ index: 1 });
  await form.locator('input[name="amount"]').fill('150');
  await form.locator('input[name="note"]').fill('إيصال اختبار 101');
  await form.locator('button[type="submit"]').click();
  await p.waitForTimeout(2200);
  log(`after manual payment #${round}`);
}
// repair twice
for (const round of [1, 2]) {
  await p.goto(`http://127.0.0.1:3999/app/admin/users?tab=students&edit=${U}`, { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  await p.locator('form:has(input[name="userId"]) button:has-text("تحديث حالة الحساب")').click();
  await p.waitForTimeout(2200);
  log(`after repair #${round}`);
}
await p.screenshot({ path: '/downloads/paytest.png', fullPage: true });
await b.close();
