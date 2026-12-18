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
// احفظ لينكات المزودين الأول عشان الفحص يبقى له صفحة
const urls = { provider_url_whatsapp: "https://business.whatsapp.com/products/platform-pricing", provider_url_sms: "https://www.twilio.com/en-us/sms/pricing/eg", provider_url_hosting: "https://render.com/pricing" };
for (const [k, v] of Object.entries(urls)) { const el = p.locator(`input[name=${k}]`); if (await el.count()) await el.fill(v); }
await p.locator('button:has-text("حفظ اللينكات")').first().click();
await p.waitForTimeout(3500);
// اقرأ سعر مزود
const btn = p.locator('button:has-text("اقرأ السعر دلوقتي")').first();
await btn.click();
await p.waitForTimeout(6000);
const txt = await p.evaluate(() => document.body.innerText);
const card = await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).innerText();
console.log("prices card:", card.replace(/\s+/g, " ").slice(0, 400));
await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).screenshot({ path: "/downloads/ui-after/admin-provider-prices.png" });
await b.close();
