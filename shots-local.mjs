import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const pages = [
  { role: "admin", phone: "01000000099", url: "/app/admin/events", file: "admin-events" },
  { role: "admin", phone: "01000000099", url: "/app/admin/users", file: "admin-users" },
  { role: "admin", phone: "01000000099", url: "/app/admin/queue", file: "admin-queue" },
  { role: "teacher", phone: "01000000010", url: "/app/teacher/courses/crs_math3", file: "teacher-course" },
  { role: "teacher", phone: "01000000010", url: "/app/teacher/assessments/asm_61514a67aca049b79765d2", file: "teacher-assessment" },
  { role: "student", phone: "01000000001", url: "/app/student/courses/crs_math3", file: "student-course" },
  { role: "student", phone: "01000000001", url: "/app/student/calendar", file: "student-calendar" },
];
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
const page = await ctx.newPage();
let current = "";
for (const p of pages) {
  if (p.role !== current) {
    await page.goto(base + "/login", { waitUntil: "load" });
    await page.fill("input[name=identifier]", p.phone);
    await page.fill("input[name=password]", "Nelimha!2026");
    await page.locator("button[type=submit]").first().click();
    await page.waitForTimeout(3500);
    current = p.role;
  }
  await page.goto(base + p.url, { waitUntil: "load" });
  await page.waitForTimeout(1500);
  const txt = await page.evaluate(() => document.body.innerText);
  const bad = /مش موجودة|حصل خطأ|الصفحة غير موجودة|404/.test(txt);
  await page.screenshot({ path: `/downloads/ui-after/${p.file}.png` });
  console.log(bad ? `FAIL ${p.file} — صفحة خطأ/404` : `OK ${p.file} (${txt.length} حرف)`);
}
await browser.close();
