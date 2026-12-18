import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const p = await ctx.newPage();
await p.goto(base + "/login", { waitUntil: "load" });
await p.fill("input[name=identifier]", "01000000099");
await p.fill("input[name=password]", "Nelimha!2026");
await p.locator("button[type=submit]").first().click();
await p.waitForTimeout(3500);
const pages = ["/app/admin/subscriptions", "/app/admin/dues", "/app/admin/usage", "/app/teacher/orders", "/app/student/wallet"];
const script = fs.readFileSync("scripts/measure-ui.js", "utf8");
for (const u of pages) {
  await p.goto(base + u, { waitUntil: "load" }).catch(() => {});
  await p.waitForTimeout(900);
  const raw = await p.evaluate(script).catch(() => null);
  if (!raw) { console.log("SKIP", u); continue; }
  const d = JSON.parse(raw);
  console.log(`${u} → badRows=${d.badRows.length} badBadges=${d.badBadges.length} badCells=${d.badCells.length}`, d.badCells.length ? JSON.stringify(d.badCells) : "");
}
await p.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await p.waitForTimeout(1200);
await (await p.locator('.card').filter({ hasText: "المدرسين والمساحة والمستحقات" }).first()).screenshot({ path: "/downloads/ui-after/admin-teachers-table7.png" });
await b.close();
