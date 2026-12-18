import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto("http://127.0.0.1:3999/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000099");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto("http://127.0.0.1:3999/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1200);
const rows = await p.evaluate(() => {
  const out = [];
  for (const r of [...document.querySelectorAll('.soft-panel')].filter(x => /اختار صورة/.test(x.textContent || ""))) {
    const lines = [...r.querySelectorAll('.nowrap')].map(e => ({ t: e.textContent.trim().slice(0, 14), h: Math.round(e.getBoundingClientRect().height), rects: e.getClientRects().length, ws: getComputedStyle(e).whiteSpace }));
    out.push(lines);
  }
  return out;
});
console.log(JSON.stringify(rows[1], null, 1));
// قص الصفوف في صورة للفحص البصري
const el = await p.locator('.soft-panel').filter({ hasText: "اختار صورة" }).nth(1);
await el.screenshot({ path: "/downloads/ui-after/row-zoom.png" });
await b.close();
