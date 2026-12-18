import { chromium } from "playwright";
const base = "http://127.0.0.1:3999";
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome" });
const st = await b.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
const sp = await st.newPage();
await sp.goto(base + "/login", { waitUntil: "load" });
await sp.fill("input[name=identifier]", "01000000002");
await sp.fill("input[name=password]", "Nelimha!2026");
await sp.locator("button[type=submit]").first().click();
await sp.waitForTimeout(3500);
await sp.goto(base + "/app/student/attempts/att_multi_test", { waitUntil: "load" });
await sp.waitForTimeout(1200);
await sp.getByRole("button", { name: "سؤال 11" }).click();
await sp.waitForTimeout(800);
let state = { total: 0, loaded: 0 };
for (let i = 0; i < 20; i++) {
  state = await sp.evaluate(() => {
    const imgs = [...document.querySelectorAll('.answer-thumb img')];
    return { total: imgs.length, loaded: imgs.filter(i => i.complete && i.naturalWidth > 0).length };
  });
  if (state.loaded >= state.total) break;
  await sp.waitForTimeout(1500);
}
console.log("final:", JSON.stringify(state), "waited ~", state.loaded >= state.total ? "until all loaded" : "20s");
await sp.screenshot({ path: "/downloads/ui-after/solve-thumbs-100-final.png", fullPage: true });
await b.close();
