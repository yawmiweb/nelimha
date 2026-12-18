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
// اقرأ سعر SMS (Twilio) والاستضافة (Render)
const readButtons = p.locator('button:has-text("اقرأ السعر دلوقتي")');
const n = await readButtons.count();
console.log("read buttons:", n);
await readButtons.nth(1).click(); // SMS
await p.waitForTimeout(9000);
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.locator('button:has-text("اقرأ السعر دلوقتي")').nth(2).click(); // hosting
await p.waitForTimeout(9000);
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1500);
const card = await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).innerText();
console.log("card:", card.replace(/\s+/g, " "));
await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).screenshot({ path: "/downloads/ui-after/admin-provider-prices2.png" });
await b.close();
