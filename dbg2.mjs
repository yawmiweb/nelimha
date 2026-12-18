import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const p = await b.newPage();
await p.goto("http://127.0.0.1:3999/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000010");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(4000);
await p.goto("http://127.0.0.1:3999/app/teacher/courses/crs_math3", { waitUntil: "load" });
await p.waitForTimeout(2000);
const out = await p.evaluate(() => {
  const rows = [...document.querySelectorAll(".form-grid")];
  return rows.map(r => ({ cls: r.className, kids: [...r.querySelectorAll("button, a.btn, .btn, input, select")].map(el => `${el.tagName}.${el.className}:${Math.round(el.getBoundingClientRect().height)}`) })).filter(r => new Set(r.kids.map(k => k.split(":").pop())).size > 1);
});
console.log(JSON.stringify(out, null, 1).slice(0, 1200));
await b.close();
