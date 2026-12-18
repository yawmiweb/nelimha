import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000099");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1500);
const txt = await p.evaluate(() => document.body.innerText);
console.log("0 جيجا rows:", /0 جيجا/.test(txt), "| headers:", /السبب/.test(txt) && /الخطة/.test(txt));
// كسر الأرقام؟
const broken = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('.spec-line')];
  return rows.flatMap(r => [...r.querySelectorAll('.nowrap')].filter(e => e.getBoundingClientRect().height > 26).map(e => e.textContent.trim()));
});
console.log("broken number groups:", JSON.stringify(broken));
await p.screenshot({ path: "/downloads/ui-after/admin-subs-final.png", fullPage: true });
const planRow = await p.locator('.soft-panel').filter({ hasText: "اختار صورة" }).first();
await planRow.screenshot({ path: "/downloads/ui-after/admin-plan-row-final.png" });
const ttable = await p.locator('.card').filter({ hasText: "المدرسين والمساحة والمستحقات" }).first();
await ttable.screenshot({ path: "/downloads/ui-after/admin-teachers-table.png" });
await b.close();
