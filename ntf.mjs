import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch();
async function login(role){
  const ctx=await b.newContext({viewport:{width:390,height:1000}});
  const p=await ctx.newPage(); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
  await p.goto(B+"/login",{waitUntil:"networkidle"});
  const f=p.locator(`form.auth-demo-form:has(input[name="role"][value="${role}"])`);
  await f.locator('input[type=password]').fill("Nelimha!2026");
  await f.locator('button[type=submit]').click(); await p.waitForTimeout(1600);
  return {ctx,p,errs};
}
const P=await login("parent");
let r=await P.p.goto(B+"/app/parent/results/att_10b9fe692eb34d3f856a3d",{waitUntil:"networkidle"});
console.log("parent result page:", r.status(), (await P.p.locator("body").innerText()).split("\n").slice(0,5).join(" | ").slice(0,120));
r=await P.p.goto(B+"/app/notifications",{waitUntil:"networkidle"});
const t=await P.p.locator("body").innerText();
console.log("parent notifications:", r.status(), t.split("\n").filter(l=>l.trim()).slice(2,6).join(" | ").slice(0,140));
// click each notification link
const links=await P.p.evaluate(()=>[...document.querySelectorAll('a[href^="/app"]')].map(a=>a.getAttribute("href")));
console.log("links:", [...new Set(links)].slice(0,8));
for (const h of [...new Set(links)].slice(0,6)) {
  const rr=await P.p.goto(B+h,{waitUntil:"domcontentloaded"});
  if (rr.status()!==200) console.log("  BAD", h, rr.status());
}
console.log("ERRS:", P.errs.slice(0,3));
await b.close();
