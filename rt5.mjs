import { chromium } from 'playwright';
const B = 'http://localhost:3999';
const b = await chromium.launch();

async function login(role) {
  const c = await b.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  await p.goto(B + '/login', { waitUntil: 'domcontentloaded' });
  await p.fill(`form.auth-demo-form:has(input[name="role"][value="${role}"]) input[type=password]`, 'Nelimha!2026');
  await p.click(`form.auth-demo-form:has(input[name="role"][value="${role}"]) button[type=submit]`);
  await p.waitForTimeout(1700);
  return { c, p };
}

// student: toggle first notification checkbox, save, reload, verify, restore
for (const role of ['student','parent']) {
  const { c, p } = await login(role);
  await p.goto(B + '/app/settings', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(600);
  const before = await p.evaluate(() => {
    const form = [...document.querySelectorAll('form')].find(f => f.querySelector('input[type=checkbox]'));
    if (!form) return null;
    const cb = form.querySelector('input[type=checkbox]');
    return { name: cb.name, checked: cb.checked, formIndex: [...document.querySelectorAll('form')].indexOf(form) };
  });
  if (!before) { console.log(role, 'no checkbox form'); await c.close(); continue; }
  const form = p.locator('form').nth(before.formIndex);
  await form.locator('input[type=checkbox]').first().setChecked(!before.checked);
  await form.locator('button[type=submit]').first().click();
  await p.waitForTimeout(2500);
  await p.goto(B + '/app/settings', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(600);
  const after = await p.evaluate((name) => {
    const cb = document.querySelector(`input[name="${name}"]`);
    return cb ? cb.checked : null;
  }, before.name);
  console.log(role, 'toggle', before.name, before.checked, '->', after, after === !before.checked ? 'SAVED' : 'NOT-SAVED');
  // restore
  const form2 = p.locator('form').nth(before.formIndex);
  if (after === !before.checked) {
    await form2.locator('input[type=checkbox]').first().setChecked(before.checked);
    await form2.locator('button[type=submit]').first().click();
    await p.waitForTimeout(2000);
  }
  await c.close();
}

// admin points: change first number, save, verify, restore
{
  const { c, p } = await login('admin');
  await p.goto(B + '/app/admin/settings/points', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(600);
  const num = p.locator('input[type=number], input[inputmode=numeric]').first();
  const orig = await num.inputValue();
  const next = String(Number(orig || '0') + 1);
  await num.fill(next);
  const form = p.locator('form:has(input[type=number])').first();
  await form.locator('button[type=submit]').first().click();
  await p.waitForTimeout(2500);
  await p.goto(B + '/app/admin/settings/points', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(500);
  const after = await p.locator('input[type=number], input[inputmode=numeric]').first().inputValue();
  console.log('admin points', orig, '->', after, after === next ? 'SAVED' : 'NOT-SAVED');
  if (after === next) {
    const n2 = p.locator('input[type=number], input[inputmode=numeric]').first();
    await n2.fill(orig);
    await p.locator('form:has(input[type=number])').first().locator('button[type=submit]').first().click();
    await p.waitForTimeout(2000);
  }
  await c.close();
}
await b.close();
