import { chromium } from "playwright";
const B="http://127.0.0.1:3999";
const b=await chromium.launch(); const ctx=await b.newContext({viewport:{width:390,height:1000}});
const p=await ctx.newPage(); const errs=[]; p.on("console",m=>{if(m.type()==="error")errs.push(m.text())});
await p.goto(B+"/login",{waitUntil:"networkidle"});
const f=p.locator('form.auth-demo-form:has(input[name="role"][value="parent"])');
await f.locator('input[type=password]').fill("Nelimha!2026");
await f.locator('button[type=submit]').click(); await p.waitForTimeout(1600);
for (const id of ["usr_student","usr_student2"]) {
  const r=await p.goto(B+`/app/parent/children/${id}`,{waitUntil:"networkidle"});
  const t=await p.locator("body").innerText();
  console.log("child",id,r.status(),"|",t.split("\n").filter(l=>l.trim()).slice(2,4).join(" | ").slice(0,100));
}
console.log("ERRS:",errs.slice(0,3));
await b.close();
