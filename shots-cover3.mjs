import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const admin = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const ap = await admin.newPage();
await ap.goto(base + "/login", { waitUntil: "load" });
await ap.fill("input[name=identifier]", "01000000099");
await ap.fill("input[name=password]", "Nelimha!2026");
await ap.locator("button[type=submit]").first().click();
await ap.waitForTimeout(3500);
for (const u of ["/app/admin/subscriptions", "/app/app/support", "/app/support"]) {
  const p = await admin.newPage();
  await p.goto(base + u, { waitUntil: "load" }).catch(() => {});
  await p.waitForTimeout(900);
  const txt = await p.evaluate(() => document.body.innerText);
  const bad = /مش موجودة|حصل خطأ|404/.test(txt);
  const en = /Choose File|No file chosen|No file|Browse/.test(txt);
  console.log(`${bad ? "FAIL" : "OK  "} ${u} browser-english=${en} len=${txt.length}`);
  if (u === "/app/admin/subscriptions") await p.screenshot({ path: "/downloads/ui-after/admin-plan-cover2.png", fullPage: true });
  await p.close();
}
await b.close();
