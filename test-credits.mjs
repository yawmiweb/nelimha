import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const login = async (ctx, id) => {
  const p = await ctx.newPage();
  await p.goto(base + "/login", { waitUntil: "load" });
  await p.fill("input[name=identifier]", id);
  await p.fill("input[name=password]", "Nelimha!2026");
  await p.locator("button[type=submit]").first().click();
  await p.waitForTimeout(3500);
  return p;
};
const tc = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const tp = await login(tc, "01000000010");
await tp.goto(base + "/app/teacher/storage", { waitUntil: "load" });
await tp.waitForTimeout(1200);
// اطلب باقة SMS
const smsCard = tp.locator('.card').filter({ hasText: "باقة رسايل SMS" }).first();
await smsCard.locator('button:has-text("اطلب الميزة دي")').click();
await tp.waitForTimeout(3500);
console.log("teacher after request:", (await tp.evaluate(() => document.body.innerText)).match(/طلبك اتبعت[^\n]*/)?.[0] ?? "no notice");
// الأدمن يوافق
const ac = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const ap = await login(ac, "01000000099");
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1200);
const reqForm = ap.locator('form').filter({ hasText: "باقة رسايل SMS" }).first();
console.log("pending form found:", await reqForm.count());
await reqForm.locator('button:has-text("اعتماد")').first().click().catch(async () => { await reqForm.locator('button[type=submit]').first().click(); });
await ap.waitForTimeout(4000);
// المدرس يشوف الرصيد
await tp.goto(base + "/app/teacher/storage", { waitUntil: "load" });
await tp.waitForTimeout(1500);
const txt = await tp.evaluate(() => document.body.innerText);
console.log("credits card:", txt.split("\n").filter(l => /رصيد|متبقي|بينتهي|SMS/.test(l)).slice(0, 8).join(" | "));
await tp.screenshot({ path: "/downloads/ui-after/teacher-credits.png", fullPage: true });
await b.close();
