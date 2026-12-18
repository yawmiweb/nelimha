import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000099");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1200);
const info = await p.evaluate(() => {
  const rows = [...document.querySelectorAll('.soft-panel')].filter(r => /اختار صورة/.test(r.textContent || ""));
  return rows.map(r => ({ text: (r.textContent || "").replace(/\s+/g, " ").slice(0, 45), w: Math.round(r.getBoundingClientRect().width), cols: getComputedStyle(r).gridTemplateColumns, forms: [...r.querySelectorAll('form')].map(f => Math.round(f.getBoundingClientRect().width)) }));
});
console.log(JSON.stringify(info, null, 1));
await b.close();
