import { chromium } from "playwright";
import fs from "node:fs";
const base = "http://127.0.0.1:3999";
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
// جهاز 1
const p1 = await login("01000000001");
await p1.goto(base + "/app/student", { waitUntil: "load" });
const ok1 = p1.url().includes("/app/student");
// جهاز 2 بنفس الحساب
const p2 = await login("01000000001");
await p2.goto(base + "/app/student", { waitUntil: "load" });
const ok2 = p2.url().includes("/app/student");
// جهاز 1 تاني
await p1.goto(base + "/app/student", { waitUntil: "load" });
const url1 = p1.url();
console.log(`device1 first=${ok1} | device2=${ok2} | device1 after second login → ${url1}`);
const kicked = !url1.includes("/app/student");
// الـtick
const noSecret = await fetch(base + "/api/cron/release-tick", { method: "POST" });
const withSecret = await fetch(base + "/api/cron/release-tick", { method: "POST", headers: { "x-release-secret": "testsecret" } });
const body = await withSecret.json().catch(() => ({}));
console.log(`tick: no-secret=${noSecret.status} with-secret=${withSecret.status} ok=${body.ok} prices=${Array.isArray(body.prices) ? body.prices.length : "n/a"}`);
console.log(kicked ? "✓ الجهاز الأول اتطرد بعد دخول التاني" : "✗ الجهاز الأول فضل شغال");
await b.close();
