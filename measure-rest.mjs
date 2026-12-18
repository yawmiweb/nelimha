import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
const script = fs.readFileSync("scripts/measure-ui.js", "utf8");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const login = async (id) => {
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const p = await ctx.newPage();
  await p.goto(base + "/login", { waitUntil: "load" });
  await p.fill("input[name=identifier]", id);
  await p.fill("input[name=password]", "Nelimha!2026");
  await p.locator("button[type=submit]").first().click();
  await p.waitForTimeout(3000);
  return p;
};
const sets = [
  ["01000000099", ["/app/admin", "/app/admin/dues", "/app/admin/subscriptions", "/app/admin/usage", "/app/admin/users"]],
  ["01000000010", ["/app/teacher", "/app/teacher/storage", "/app/teacher/orders", "/app/teacher/students"]],
  ["01000000001", ["/app/student", "/app/student/wallet", "/app/student/payments", "/app/student/courses"]],
  ["01000000009", ["/app/parent", "/app/settings"]],
];
for (const [id, pages] of sets) {
  const p = await login(id);
  for (const u of pages) {
    const r = await p.goto(base + u, { waitUntil: "load" }).catch(() => null);
    await p.waitForTimeout(900);
    if (!r || r.status() >= 400) { console.log("SKIP", u, r?.status()); continue; }
    const d = JSON.parse(await p.evaluate(script));
    const flag = d.badRows.length || d.badBadges.length || d.badCells.length ? "⚠" : "✓";
    console.log(`${flag} ${u} rows=${d.badRows.length} badges=${d.badBadges.length} cells=${d.badCells.length}`,
      d.badRows.length ? JSON.stringify(d.badRows.slice(0,2)) : "",
      d.badCells.length ? JSON.stringify(d.badCells.slice(0,2)) : "");
  }
  await p.context().close();
}
await b.close();
