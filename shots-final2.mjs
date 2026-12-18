import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const login = async (ctx, id) => { const p = await ctx.newPage(); await p.goto(base + "/login", { waitUntil: "load" }); await p.fill("input[name=identifier]", id); await p.fill("input[name=password]", "Nelimha!2026"); await p.locator("button[type=submit]").first().click(); await p.waitForTimeout(3000); return p; };
// طلب اشتراك جديد من المدرس (لاختبار نص الإشعار)
const tc = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const tp = await login(tc, "01000000010");
await tp.goto(base + "/app/teacher/storage", { waitUntil: "load" });
await tp.waitForTimeout(1200);
await tp.locator('.card').filter({ hasText: "تخزين موسّع" }).first().locator('button').first().click();
await tp.waitForTimeout(3500);
// الأدمن: قراءة الاستضافة + الكارت + الإشعارات
const ac = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const ap = await login(ac, "01000000099");
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1000);
await ap.locator('button:has-text("اقرأ السعر دلوقتي")').nth(2).click();
await ap.waitForTimeout(7000);
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1200);
await (await ap.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).screenshot({ path: "/downloads/ui-after/admin-prices-final.png" });
await ap.goto(base + "/app/notifications", { waitUntil: "load" });
await ap.waitForTimeout(1500);
const nt = await ap.evaluate(() => document.body.innerText);
console.log("NOTIFS:", nt.split("\n").filter(l => /اتغير|طلب|راجع|usr_/.test(l)).slice(0,5).join(" || "));
await ap.screenshot({ path: "/downloads/ui-after/admin-notif-final.png", fullPage: true });
await b.close();
