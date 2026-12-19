import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch();
async function login(role){
  const ctx=await b.newContext({viewport:{width:390,height:1000}});
  const p=await ctx.newPage(); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
  await p.goto(B+"/login",{waitUntil:"networkidle"});
  const f=p.locator(`form.auth-demo-form:has(input[name="role"][value="${role}"])`);
  await f.locator('input[type=password]').fill("Nelimha!2026");
  await f.locator('button[type=submit]').click(); await p.waitForTimeout(1700);
  return {ctx,p,errs};
}
const P=await login("parent");
await P.p.goto(B+"/app/parent",{waitUntil:"networkidle"});
console.log("PARENT HOME:", (await P.p.locator("body").innerText()).split("\n").slice(0,6).join(" | ").slice(0,150));
await P.p.goto(B+"/app/parent/link",{waitUntil:"networkidle"});
const form=P.p.locator('form:has(input[name="phone"])').first();
// 1) empty
await form.locator('input[name="phone"]').fill("");
await form.locator('button[type=submit]').first().click(); await P.p.waitForTimeout(1600);
console.log("EMPTY:", P.p.url().replace(B,"").slice(0,60), "|", (await P.p.locator("body").innerText()).split("\n").filter(l=>l.includes("رقم")||l.includes("اكتب")).slice(0,1).join(""));
// 2) wrong phone
await P.p.goto(B+"/app/parent/link",{waitUntil:"networkidle"});
await P.p.locator('form:has(input[name="phone"])').first().locator('input[name="phone"]').fill("01099999999");
await P.p.locator('form:has(input[name="phone"])').first().locator('button[type=submit]').first().click(); await P.p.waitForTimeout(1800);
console.log("WRONG:", P.p.url().replace(B,"").slice(0,80));
// 3) valid
await P.p.goto(B+"/app/parent/link",{waitUntil:"networkidle"});
const form3=P.p.locator('form:has(input[name="phone"])').first();
await form3.locator('input[name="phone"]').fill("01000000001");
await form3.locator('button[type=submit]').first().click(); await P.p.waitForTimeout(2000);
console.log("VALID:", P.p.url().replace(B,"").slice(0,60));
await P.p.screenshot({path:"/downloads/parent-link.png",fullPage:false});
// parent tries to accept own request
const acc=P.p.locator('button:has-text("تأكيد")').first();
if (await acc.count()) { await acc.click(); await P.p.waitForTimeout(1800); console.log("PARENT ACCEPT:", P.p.url().replace(B,"").slice(0,100)); }
console.log("P-ERRS:", P.errs.slice(0,3));
// student confirms
const S=await login("student");
await S.p.goto(B+"/app/student",{waitUntil:"networkidle"});
const conf=S.p.locator('button:has-text("تأكيد")').first();
console.log("student confirm btn:", await conf.count());
if (await conf.count()) { await conf.click(); await S.p.waitForTimeout(2200); console.log("STUDENT AFTER:", S.p.url().replace(B,"").slice(0,50)); }
await S.p.screenshot({path:"/downloads/student-link-req.png",fullPage:false});
// parent sees child
await P.p.goto(B+"/app/parent",{waitUntil:"networkidle"});
const t=await P.p.locator("body").innerText();
console.log("PARENT AFTER LINK:", t.split("\n").slice(0,10).join(" | ").slice(0,240));
await P.p.screenshot({path:"/downloads/parent-linked.png",fullPage:false});
console.log("S-ERRS:", S.errs.slice(0,3));
await b.close();
