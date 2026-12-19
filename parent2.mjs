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
await P.p.goto(B+"/app/parent/link",{waitUntil:"networkidle"});
const form=P.p.locator('form:has(input[name="phone"])').first();
await form.locator('input[name="phone"]').fill("01000000001");
await form.locator('button[type=submit]').first().click(); await P.p.waitForTimeout(2000);
console.log("REQUEST:", P.p.url().replace(B,"").slice(0,40), "|", (await P.p.locator("body").innerText()).split("\n").filter(l=>l.includes("طلب")||l.includes("ات")).slice(0,2).join(" | ").slice(0,120));
// parent tries to confirm own request
const acc=P.p.locator('button:has-text("تأكيد")').first();
if (await acc.count()) { await acc.click(); await P.p.waitForTimeout(1800);
  console.log("SELF-CONFIRM:", decodeURIComponent(P.p.url().replace(B,"")).slice(0,110));
  console.log("ALERT:", (await P.p.locator("body").innerText()).split("\n").filter(l=>l.includes("الطلب ده")).slice(0,1).join(""));
}
// student confirms
const S=await login("student");
await S.p.goto(B+"/app/student",{waitUntil:"networkidle"});
const t=await S.p.locator("body").innerText();
console.log("STUDENT sees request:", /طلب ربط|ولي أمر/.test(t));
const conf=S.p.locator('button:has-text("تأكيد")').first();
if (await conf.count()) { await conf.click(); await S.p.waitForTimeout(2200); console.log("STUDENT AFTER:", S.p.url().replace(B,"").slice(0,50)); }
// parent home
await P.p.goto(B+"/app/parent",{waitUntil:"networkidle"});
const pt=await P.p.locator("body").innerText();
console.log("PARENT HOME:", pt.split("\n").filter(l=>l.trim()).slice(0,8).join(" | ").slice(0,220));
await P.p.screenshot({path:"/downloads/parent-linked.png",fullPage:false});
console.log("ERRS:", [...P.errs,...S.errs].slice(0,3));
await b.close();
