import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch();
async function login(role){
  const ctx=await b.newContext({viewport:{width:390,height:1300}});
  const p=await ctx.newPage(); p.on("dialog",d=>d.accept()); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
  await p.goto(B+"/login",{waitUntil:"networkidle"});
  const f=p.locator(`form.auth-demo-form:has(input[name="role"][value="${role}"])`);
  await f.locator('input[type=password]').fill("Nelimha!2026");
  await f.locator('button[type=submit]').click(); await p.waitForTimeout(1700);
  return {ctx,p,errs};
}
const T=await login("teacher");
await T.p.goto(B+"/app/teacher/story",{waitUntil:"networkidle"});
const sf=T.p.locator('form:has(textarea[name="body"])').first();
console.log("story form:", await sf.count());
await sf.locator('textarea[name="body"]').fill("مراجعة الليلة ٩ بالليل، الباب مفتوح لأسئلتكم.");
const img=sf.locator('input[type=file]').first();
if (await img.count()) { await img.setInputFiles("/tmp/proof.png"); await T.p.waitForTimeout(900); }
await sf.locator('button[type=submit]').first().click(); await T.p.waitForTimeout(2600);
console.log("after publish:", decodeURIComponent(T.p.url().replace(B,"")).slice(0,50));
const tt=await T.p.locator("body").innerText();
console.log("teacher sees story:", /مراجعة الليلة/.test(tt));
const S=await login("student");
await S.p.goto(B+"/app/student",{waitUntil:"networkidle"});
const st=await S.p.locator("body").innerText();
console.log("student home story strip:", /ستوري المدرسين/.test(st));
const link=S.p.locator('a[href*="/app/student/story/"]').first();
if (await link.count()) { await link.click(); await S.p.waitForTimeout(1800);
  const vt=await S.p.locator("body").innerText();
  console.log("story view:", /مراجعة الليلة/.test(vt), "|", S.p.url().replace(B,"").slice(0,45));
}
// student calendar
await S.p.goto(B+"/app/student/calendar",{waitUntil:"networkidle"});
const ct=await S.p.locator("body").innerText();
console.log("calendar:", ct.split("\n").filter(l=>l.trim()).slice(2,6).join(" | ").slice(0,140));
console.log("ERRS:", [...T.errs,...S.errs].slice(0,3));
await b.close();
