import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
// الأدمن
const admin = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const ap = await admin.newPage();
await ap.goto(base + "/login", { waitUntil: "load" });
await ap.fill("input[name=identifier]", "01000000099");
await ap.fill("input[name=password]", "Nelimha!2026");
await ap.locator("button[type=submit]").first().click();
await ap.waitForTimeout(3500);
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1500);
await (await ap.locator('.card').filter({ hasText: "المدرسين والمساحة والمستحقات" }).first()).screenshot({ path: "/downloads/ui-after/admin-teachers-table3.png" });
await (await ap.locator('.soft-panel').filter({ hasText: "اختار صورة" }).first()).screenshot({ path: "/downloads/ui-after/admin-plan-row-final3.png" });
// الطالب: جريد 5 صور
const st = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const sp = await st.newPage();
await sp.goto(base + "/login", { waitUntil: "load" });
await sp.fill("input[name=identifier]", "01000000002");
await sp.fill("input[name=password]", "Nelimha!2026");
await sp.locator("button[type=submit]").first().click();
await sp.waitForTimeout(3500);
await sp.goto(base + "/app/student/attempts/att_multi_test", { waitUntil: "load" });
await sp.waitForTimeout(1200);
await sp.getByRole("button", { name: "سؤال 11" }).click();
await sp.waitForTimeout(700);
const five = ["p001","p002","p003","p004","p005"].map(f => `/tmp/col/${f}.png`);
await sp.locator('input[type=file]').first().setInputFiles(five);
await sp.waitForTimeout(7000);
console.log("thumbs 5:", await sp.locator('.answer-thumb').count(), "| counter:", (await sp.evaluate(() => document.body.innerText)).match(/جاوبت [٠-٩\d]+ من [٠-٩\d]+/)?.[0]);
await (await sp.locator('.q-frame').first()).screenshot({ path: "/downloads/ui-after/solve-thumbs-grid5.png" });
// 100 صورة
const rest = fs.readdirSync("/tmp/col").sort().slice(5).map(f => `/tmp/col/${f}`);
await sp.locator('input[type=file]').first().setInputFiles(rest);
let n = 0;
for (let i = 0; i < 40; i++) { await sp.waitForTimeout(1500); n = await sp.locator('.answer-thumb').count(); if (n >= 105) break; }
const txt = await sp.evaluate(() => document.body.innerText);
console.log("thumbs total:", n, "| counter:", txt.match(/جاوبت [٠-٩\d]+ من [٠-٩\d]+/)?.[0]);
await sp.screenshot({ path: "/downloads/ui-after/solve-thumbs-grid105.png", fullPage: true });
await b.close();
