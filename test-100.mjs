import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000002");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/student/attempts/att_multi_test", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.getByRole("button", { name: "سؤال 11" }).click();
await p.waitForTimeout(1000);
const files = fs.readdirSync("/tmp/imgs100").sort((a,b)=>Number(a.slice(1,-4))-Number(b.slice(1,-4))).map(f => `/tmp/imgs100/${f}`);
const t0 = Date.now();
await p.locator('input[type=file]').first().setInputFiles(files);
// انتظر لحد ما العدد يوصل 105 أو يفشل
let shown = 0;
for (let i = 0; i < 90; i++) {
  await p.waitForTimeout(2000);
  const txt = await p.evaluate(() => document.body.innerText);
  shown = (txt.match(/صورة [٠-٩\d]+ — عرض/g) || []).length;
  const err = (txt.match(/تعذر رفع|أكبر من|الاتصال قطع/) || [null])[0];
  if (err) { console.log("ERROR:", err); break; }
  if (shown >= 105) break;
}
console.log("elapsed sec:", Math.round((Date.now() - t0) / 1000), "| images shown:", shown);
await p.screenshot({ path: "/downloads/ui-after/solve-100-images.png", fullPage: true });
await b.close();
