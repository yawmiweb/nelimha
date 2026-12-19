import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:1400}});
const p=await ctx.newPage(); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
await p.goto(B+"/login",{waitUntil:"networkidle"});
const f=p.locator('form.auth-demo-form:has(input[name="role"][value="team"])');
await f.locator('input[type=password]').fill("Nelimha!2026");
await f.locator('button[type=submit]').click(); await p.waitForTimeout(1700);
await p.goto(B+"/app/teacher/courses/crs_math3",{waitUntil:"networkidle"});
// add unit
const unitForm=p.locator('form:has(input[placeholder="اسم وحدة جديدة (مثال: الشهر الأول)"])').first();
console.log("unit form:", await unitForm.count());
await unitForm.locator('input[name="title"]').fill("وحدة تجربة الفريق");
await unitForm.locator('button[type=submit]').first().click(); await p.waitForTimeout(2500);
let t=await p.locator("body").innerText();
console.log("unit created:", t.includes("وحدة تجربة الفريق"));
// add lecture inside it
const lecForm=p.locator('form:has(input[placeholder="اسم محاضرة جديدة"])').last();
console.log("lecture form:", await lecForm.count());
await lecForm.locator('input[name="title"]').fill("محاضرة تجربة الفريق");
await lecForm.locator('button[type=submit]').first().click(); await p.waitForTimeout(2500);
t=await p.locator("body").innerText();
console.log("lecture created:", t.includes("محاضرة تجربة الفريق"));
await p.screenshot({path:"/downloads/team-course-edit.png",fullPage:false});
// grading: open the exam attempts page
await p.goto(B+"/app/teacher/assessments/asm_b3e91fb1eac34ecd95d366/attempts",{waitUntil:"networkidle"});
t=await p.locator("body").innerText();
const grade=p.locator('form:has(input[name="points"])').first();
console.log("team grade form:", await grade.count());
if (await grade.count()) {
  await grade.locator('input[name="points"]').fill("1");
  await grade.locator('button[type=submit]').first().click(); await p.waitForTimeout(2600);
  console.log("after grade url:", p.url().replace(B,"").slice(0,60));
  console.log("grade msg:", (await p.locator("body").innerText()).split("\n").filter(l=>l.includes("من 4")||l.includes("مصحح")).slice(0,2).join(" | "));
}
// forbidden pages for this account
for (const path of ["/app/teacher/finance","/app/teacher/team","/app/teacher/plan"]) {
  const r=await p.goto(B+path,{waitUntil:"domcontentloaded"});
  console.log("FORBIDDEN", path, r.status());
}
console.log("ERRS:", errs.slice(0,3));
await b.close();
