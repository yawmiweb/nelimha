import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const pages = [
  { role: "admin", phone: "01000000099", url: "/app/admin/events" },
  { role: "admin", phone: "01000000099", url: "/app/admin/users" },
  { role: "admin", phone: "01000000099", url: "/app/admin/queue" },
  { role: "teacher", phone: "01000000010", url: "/app/teacher/courses/crs_math3" },
  { role: "teacher", phone: "01000000010", url: "/app/teacher/assessments/asm_demowajib" },
  { role: "student", phone: "01000000001", url: "/app/student/courses/crs_math3" },
  { role: "student", phone: "01000000001", url: "/app/student/calendar" },
  { role: "teacher", phone: "01000000010", url: "/app/teacher/storage" },
  { role: "admin", phone: "01000000099", url: "/app/admin/subscriptions" },
];
const measure = () => {
  const rows = [];
  const isCtrl = (el) => el.matches("button, a.btn, .btn, input.input, input.input-sm, select, .sel-btn, .datefield-btn");
  const parents = new Set();
  for (const el of document.querySelectorAll("button, a.btn, .btn, input, select, .sel-btn, .datefield-btn")) {
    if (el.matches("input[type=hidden]")) continue;
    if (el.closest(".appbar")) continue;
    if (el.parentElement) parents.add(el.parentElement);
  }
  for (const r of parents) {
    const ctrls = [...r.children].filter(isCtrl).filter(el => el.getBoundingClientRect().height > 4);
    if (ctrls.length < 2) continue;
    const hs = ctrls.map(el => Math.round(el.getBoundingClientRect().height));
    const max = Math.max(...hs), min = Math.min(...hs);
    if (max - min > 1) rows.push({ where: String(r.className || r.tagName).slice(0, 40), hs, text: (r.innerText || "").trim().slice(0, 40) });
  }
  const badges = [];
  for (const b of document.querySelectorAll(".count, .appbar-badge")) {
    const br = b.getBoundingClientRect();
    if (!br.width || !br.height) continue;
    const range = document.createRange(); range.selectNodeContents(b);
    const tr = range.getBoundingClientRect();
    const dx = +(tr.left + tr.width / 2 - (br.left + br.width / 2)).toFixed(2);
    const dy = +(tr.top + tr.height / 2 - (br.top + br.height / 2)).toFixed(2);
    if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) badges.push({ text: b.textContent.trim(), dx, dy, w: +br.width.toFixed(1), h: +br.height.toFixed(1) });
  }
  return { rows, badges };
};
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
let current = "";
for (const p of pages) {
  if (p.role !== current) {
    await page.goto(base + "/login", { waitUntil: "domcontentloaded" });
    await page.fill("input[name=identifier]", p.phone);
    await page.fill("input[name=password]", "Nelimha!2026");
    await page.locator("button[type=submit]").first().click().catch(() => {});
    await page.waitForTimeout(4000);
    current = p.role;
  }
  await page.goto(base + p.url, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  const res = await page.evaluate(measure);
  console.log(JSON.stringify({ url: p.url, rows: res.rows.length, badges: res.badges.length, sample: res.rows.slice(0, 3), badgeSample: res.badges.slice(0, 3) }));
}
await browser.close();
