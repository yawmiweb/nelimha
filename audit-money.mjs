import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
const script = fs.readFileSync("scripts/measure-ui.js", "utf8");
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const login = async (id) => { const ctx = await b.newContext({ viewport: { width: 1280, height: 950 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); await p.goto(base + "/login", { waitUntil: "load" }); await p.fill("input[name=identifier]", id); await p.fill("input[name=password]", "Nelimha!2026"); await p.locator("button[type=submit]").first().click(); await p.waitForTimeout(3000); return p; };
const check = async (p, url, label) => {
  const r = await p.goto(base + url, { waitUntil: "load" }).catch(() => null);
  await p.waitForTimeout(1000);
  if (!r || r.status() >= 400) { console.log("SKIP", label, r?.status()); return; }
  const d = JSON.parse(await p.evaluate(script));
  const txt = await p.evaluate(() => document.body.innerText);
  const latin = [...new Set((txt.match(/\b[a-z][a-z_]{2,}\b/g) || []))].filter(w => !["http","https","www","com","eg","app","gmail","pdf","png","demo","nelimha"].includes(w));
  console.log(`${d.badRows.length || d.badCells.length ? "⚠" : "✓"} ${label} rows=${d.badRows.length} cells=${d.badCells.length} latin=[${latin.slice(0,8)}]`);
  await p.screenshot({ path: `/downloads/ui-after/audit-${label}.png`, fullPage: true });
};
const a = await login("01000000099");
await check(a, "/app/admin/money", "admin-money");
const t = await login("01000000010");
await check(t, "/app/teacher/orders", "teacher-orders");
const s = await login("01000000001");
await check(s, "/app/student/wallet", "student-wallet");
await b.close();
