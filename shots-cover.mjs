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
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1200);
const t = await ap.evaluate(() => document.body.innerText);
console.log("cover controls:", /ارفع الغلاف/.test(t), "| fallback label:", /بدون غلاف/.test(t));
await ap.screenshot({ path: "/downloads/ui-after/admin-plan-cover.png", fullPage: true });
// ارفع غلاف فعلي على أول خطة
const fileInputs = await ap.locator('input[type=file]').count();
console.log("file inputs:", fileInputs);
if (fileInputs) {
  await ap.locator('input[type=file]').first().setInputFiles("/downloads/ui-after/admin-plan-cover.png");
  await ap.locator('button:has-text("ارفع الغلاف")').first().click();
  await ap.waitForTimeout(4000);
  const t2 = await ap.evaluate(() => document.body.innerText);
  console.log("after upload, remove button:", /شيل الغلاف/.test(t2), "| error:", (t2.match(/مش قادر|أكبر من|غير مدعوم|اختار/) || ["none"])[0]);
  await ap.screenshot({ path: "/downloads/ui-after/admin-plan-cover-after.png", fullPage: true });
}
await b.close();
