import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch();
async function login(role){
  const ctx=await b.newContext({viewport:{width:390,height:1200}});
  const p=await ctx.newPage(); p.on("dialog", d=>d.accept()); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
  await p.goto(B+"/login",{waitUntil:"networkidle"});
  const f=p.locator(`form.auth-demo-form:has(input[name="role"][value="${role}"])`);
  await f.locator('input[type=password]').fill("Nelimha!2026");
  await f.locator('button[type=submit]').click(); await p.waitForTimeout(1700);
  return {ctx,p,errs};
}
const T=await login("team");
await T.p.goto(B+"/app/teacher/courses/crs_math3",{waitUntil:"networkidle"});
// publish the new lecture
const pub=T.p.locator('form:has(input[name="lectureId"]) button:has-text("نشر")').first();
console.log("publish btn:", await pub.count());
if (await pub.count()) { await pub.click(); await T.p.waitForTimeout(2500); console.log("after publish:", T.p.url().replace(B,"").slice(0,60)); }
// attempts page reachable for team
const r=await T.p.goto(B+"/app/teacher/assessments/asm_b3e91fb1eac34ecd95d366/attempts",{waitUntil:"networkidle"});
console.log("team attempts page:", r.status(), (await T.p.locator("body").innerText()).split("\n").filter(l=>l.includes("من 4")||l.includes("مصحح")).slice(0,2).join(" | "));
// delete the test lecture (team has content permission)
await T.p.goto(B+"/app/teacher/courses/crs_math3",{waitUntil:"networkidle"});
const del=T.p.locator('form:has(input[name="lectureId"]) button:has-text("حذف")').first();
console.log("delete btn:", await del.count());
if (await del.count()) { await del.click(); await T.p.waitForTimeout(900);
  const ok=T.p.locator('.confirm-sheet button:has-text("أيوه، كمّل")').first();
  if (await ok.count()) await ok.click();
  await T.p.waitForTimeout(2500);
  console.log("after delete:", T.p.url().replace(B,"").slice(0,60));
}
console.log("ERRS:", T.errs.slice(0,3));
await b.close();
