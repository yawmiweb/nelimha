import { chromium } from "playwright";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
for (const q of ["محمود", "رياضيات"]) {
  await p.goto("http://127.0.0.1:3999/courses?q=" + encodeURIComponent(q), { waitUntil: "load" });
  await p.waitForTimeout(1000);
  const t = await p.evaluate(() => document.body.innerText.replace(/\n{2,}/g, "\n"));
  console.log("=== q=" + q + " ===\n" + t.slice(0, 900));
  await p.screenshot({ path: `/downloads/ui-after/courses-q-${q === "محمود" ? "name" : "kw"}.png`, fullPage: true });
}
await b.close();
