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
await p.waitForTimeout(1200);
// اقرأ التلاتة
for (let i = 0; i < 3; i++) {
  await p.locator('button:has-text("اقرأ السعر دلوقتي")').nth(i).click();
  await p.waitForTimeout(9000);
  await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
  await p.waitForTimeout(1200);
}
// احفظ سعر بديل لواتساب
const fbInput = p.locator('input[name=fallback]').first();
await fbInput.fill("2");
await p.locator('button:has-text("احفظ البديل")').first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1500);
const card = await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).innerText();
console.log("card:", card.replace(/\s+/g, " "));
await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).screenshot({ path: "/downloads/ui-after/admin-provider-prices3.png" });
// إشعارات الأدمن
await p.goto(base + "/app/notifications", { waitUntil: "load" }).catch(async () => { await p.goto(base + "/app", { waitUntil: "load" }); });
await p.waitForTimeout(1200);
const nt = await p.evaluate(() => document.body.innerText);
console.log("notif page has price alert:", /اتغير عند المزود/.test(nt));
await p.screenshot({ path: "/downloads/ui-after/admin-notifications-price.png", fullPage: true });
await b.close();
