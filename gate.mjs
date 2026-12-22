import { chromium } from 'playwright';
const B='http://127.0.0.1:3999';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport:{width:1280,height:800} });
const page = await ctx.newPage();
// logged out: form should appear
await page.goto(B+'/login',{waitUntil:'networkidle'});
const t0=Date.now();
await page.waitForSelector('form[data-validate]',{state:'visible',timeout:8000});
const guestMs=Date.now()-t0;
const guestVisible = await page.evaluate(()=>getComputedStyle(document.querySelector('form[data-validate]').closest('div[style]')).visibility);
// log in
await page.fill('form.auth-demo-form:has(input[name="role"][value="student"]) input[name="password"]','Nelimha!2026');
await page.click('form.auth-demo-form:has(input[name="role"][value="student"]) button[type="submit"]');
await page.waitForURL(/\/app/,{timeout:20000}).catch(()=>{});
await page.waitForTimeout(800);
// now visit /login as logged-in user
await page.goto(B+'/login',{waitUntil:'domcontentloaded'});
let sawForm=false;
for(let i=0;i<25;i++){
  const s=await page.evaluate(()=>{ const f=document.querySelector('form[data-validate]'); if(!f) return {f:false};
    const st=getComputedStyle(f.closest('div[style]')||f); return {f: st.visibility!=='hidden', path:location.pathname}; }).catch(()=>({f:false,path:'nav'}));
  if(s.f && s.path==='/login') sawForm=true;
  await page.waitForTimeout(80);
}
const finalPath = page.url();
console.log(JSON.stringify({guestMs, guestVisible, sawFormAsLoggedIn:sawForm, finalPath}));
await ctx.close(); await browser.close();
