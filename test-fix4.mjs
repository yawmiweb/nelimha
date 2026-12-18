import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000002");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
await p.goto(base + "/app/student/attempts/att_multi_test", { waitUntil: "load" });
await p.waitForTimeout(1200);
await p.getByRole("button", { name: "سؤال 11" }).click();
await p.waitForTimeout(800);
const before = await p.evaluate(() => document.body.innerText);
console.log("limit text present:", /8 ميجا|أقل من/.test(before));
console.log("numbering:", (before.match(/السؤال \d+ من \d+/g) || []), "| badge:", (before.match(/سؤال \d+/g) || []).slice(0, 3));
await p.locator('input[type=file]').first().setInputFiles([1,2,3,4,5].map(i => `/tmp/imgs/ans${i}.png`));
await p.waitForTimeout(7000);
const after = await p.evaluate(() => document.body.innerText);
console.log("thumbs:", await p.locator('.answer-thumb').count(), "| delete btns:", await p.locator('.answer-thumb button').count());
console.log("counter:", (after.match(/جاوبت [٠-٩\d]+ من [٠-٩\d]+/g) || []), "| answered chips:", await p.locator('.q-chip.answered').count());
await p.screenshot({ path: "/downloads/ui-after/solve-thumbs-5.png", fullPage: true });
// حذف صورة
await p.locator('.answer-thumb button').first().click();
await p.waitForTimeout(2500);
console.log("thumbs after delete:", await p.locator('.answer-thumb').count());
// 100 صورة كمان
await p.locator('input[type=file]').first().setInputFiles(Array.from({length:100},(_,i)=>`/tmp/imgs100/p${i+1}.png`));
let n = 0;
for (let i = 0; i < 40; i++) { await p.waitForTimeout(1500); n = await p.locator('.answer-thumb').count(); if (n >= 104) break; }
console.log("thumbs after 100:", n);
const after2 = await p.evaluate(() => document.body.innerText);
console.log("counter after 100:", (after2.match(/جاوبت [٠-٩\d]+ من [٠-٩\d]+/g) || []));
await p.screenshot({ path: "/downloads/ui-after/solve-thumbs-104.png", fullPage: true });
await b.close();
