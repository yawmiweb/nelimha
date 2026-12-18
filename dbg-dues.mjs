import { chromium } from "playwright";
import fs from "node:fs";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
const p = await ctx.newPage();
await p.goto("http://127.0.0.1:3999/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000099");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
const script = fs.readFileSync("scripts/measure-ui.js", "utf8");
for (const u of ["/app/admin/subscriptions", "/app/admin/dues"]) {
  await p.goto("http://127.0.0.1:3999" + u, { waitUntil: "load" });
  await p.waitForTimeout(1000);
  const d = JSON.parse(await p.evaluate(script));
  console.log(u, "badRows:", JSON.stringify(d.badRows), "badCells:", d.badCells.length);
}
await p.goto("http://127.0.0.1:3999/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1200);
await (await p.locator('.card').filter({ hasText: "المدرسين والمساحة والمستحقات" }).first()).screenshot({ path: "/downloads/ui-after/admin-teachers-table7.png" });
await (await p.locator('.card').filter({ hasText: "أسعار المزودين" }).first()).screenshot({ path: "/downloads/ui-after/admin-provider-prices.png" });
await b.close();
