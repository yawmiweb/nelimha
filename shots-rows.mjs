import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const admin = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const ap = await admin.newPage();
await ap.goto(base + "/login", { waitUntil: "load" });
await ap.fill("input[name=identifier]", "01000000099");
await ap.fill("input[name=password]", "Nelimha!2026");
await ap.locator("button[type=submit]").first().click();
await ap.waitForTimeout(3500);
await ap.goto(base + "/app/admin/subscriptions", { waitUntil: "load" });
await ap.waitForTimeout(1200);
const res = await ap.evaluate(() => {
  const rows = [...document.querySelectorAll('.soft-panel')].filter(r => /اختار صورة/.test(r.textContent || ""));
  return rows.map(r => {
    const forms = [...r.querySelectorAll('form')];
    const btns = forms.map(f => Math.round(f.getBoundingClientRect().left));
    // أي عنصر نصي اتكسر لجوه سطرين؟
    const broken = [...r.querySelectorAll('.nowrap')].filter(e => e.getClientRects().length > 1).length;
    return { name: (r.textContent || "").replace(/\s+/g, " ").slice(0, 22), btnLefts: [...new Set(btns)], broken };
  });
});
console.log(JSON.stringify(res, null, 1));
await ap.screenshot({ path: "/downloads/ui-after/admin-plans-rows.png", fullPage: true });
const st = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const sp = await st.newPage();
await sp.goto(base + "/login", { waitUntil: "load" });
await sp.fill("input[name=identifier]", "01000000001");
await sp.fill("input[name=password]", "Nelimha!2026");
await sp.locator("button[type=submit]").first().click();
await sp.waitForTimeout(3500);
await sp.goto(base + "/app/student/payments", { waitUntil: "load" });
await sp.waitForTimeout(1200);
const txt = await sp.evaluate(() => document.body.innerText);
console.log("payments page:", /مش موجودة|حصل خطأ|404/.test(txt) ? "FAIL" : "OK", "| mode:", (txt.match(/طريقة الدفع الحالية[^\n]*\n?([^\n]*)/) || [])[1]);
await sp.screenshot({ path: "/downloads/ui-after/student-payments.png", fullPage: true });
await b.close();
