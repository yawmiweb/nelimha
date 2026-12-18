import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const login = async (id) => { const ctx = await b.newContext({ viewport: { width: 1280, height: 950 } }); const p = await ctx.newPage(); await p.goto(base + "/login", { waitUntil: "load" }); await p.fill("input[name=identifier]", id); await p.fill("input[name=password]", "Nelimha!2026"); await p.locator("button[type=submit]").first().click(); await p.waitForTimeout(3000); return p; };
const t = await login("01000000010");
for (const u of ["/app/teacher/orders", "/app/teacher/wallet"]) {
  const r = await t.goto(base + u, { waitUntil: "load" });
  await t.waitForTimeout(1000);
  const txt = await t.evaluate(() => document.body.innerText);
  console.log(`=== ${u} (${r.status()}) ===`);
  console.log(txt.replace(/\n{2,}/g, "\n").split("\n").filter(l => !/^(الرئيسية|كورساتي|المحفظة|الدفع|اكتشف كورسات|مركز المهام|التقويم|المفضلة|نتائجي|دفتر الأخطاء|النقاط والأوائل|الإشعارات|الدعم|الإعدادات|تسجيل الخروج|تواصل مع الدعم|مركز المساعدة|نلمها|نلمهــا)$/.test(l.trim())).slice(0, 30).join("\n"));
}
await b.close();
