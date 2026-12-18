import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000001");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/student/payments", { waitUntil: "load" });
await p.waitForTimeout(1200);
const links = await p.evaluate(() => [...document.querySelectorAll('main a, .page a')].map(a => ({ txt: (a.textContent || "").trim(), href: a.getAttribute("href") })).filter(x => x.href && x.href.startsWith("/app")));
console.log("page buttons:", JSON.stringify(links));
for (const l of links) {
  const r = await p.goto(base + l.href, { waitUntil: "load" });
  const txt = await p.evaluate(() => document.body.innerText);
  const bad = r.status() >= 400 || /مش موجودة|حصل خطأ/.test(txt);
  console.log(`${bad ? "FAIL" : "OK  "} ${l.txt} → ${l.href} (${r.status()}) same=${p.url().endsWith(l.href)}`);
  await p.goto(base + "/app/student/payments", { waitUntil: "load" });
  await p.waitForTimeout(400);
}
await p.screenshot({ path: "/downloads/ui-after/student-payments2.png", fullPage: true });
await b.close();
