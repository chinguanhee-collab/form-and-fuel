const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
const url=process.env.FF_TEST_URL||'http://localhost:4205';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 fs.mkdirSync('.qa/pill-nav',{recursive:true});
 try {for(const width of [320,390,768,1440]){
  const p=await browser.newPage({viewport:{width,height:900}}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto(url,{waitUntil:'networkidle'});
  const pill=p.getByTestId('bottom-navigation-pill');
  if(width<1000){
   await expect(pill).toBeVisible();
   const bounds=await pill.boundingBox();expect(bounds.x).toBeGreaterThan(5);expect(bounds.width).toBeLessThanOrEqual(520);
   expect(await pill.evaluate(e=>parseFloat(getComputedStyle(e).borderRadius))).toBeGreaterThanOrEqual(bounds.height/2);
   for(const name of ['Training','Muscle','Nutrition','Progress','Today']){
    const tab=p.getByRole('tab',{name,exact:true});await tab.click();await expect(tab).toHaveAttribute('aria-selected','true');
    const r=await tab.boundingBox();expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);
    await expect(p.getByRole('tab',{selected:true})).toHaveCount(1);
   }
   await p.getByTestId('scene-scroll-Today').evaluate(e=>e.scrollTop=e.scrollHeight);
   await expect(pill).toBeVisible();
   const scene=await p.getByTestId('scene-scroll-Today').boundingBox();expect(scene.y+scene.height).toBeGreaterThan(bounds.y+bounds.height);
   expect(await pill.evaluate(e=>getComputedStyle(e).position)).toBe('absolute');
   expect(await p.getByTestId('scene-scroll-Today').evaluate(e=>parseFloat(getComputedStyle(e.firstElementChild).paddingBottom))).toBeGreaterThanOrEqual(100);
   await p.getByTestId('scene-scroll-Today').evaluate(e=>e.scrollTop=0);
   await p.emulateMedia({reducedMotion:'reduce'});await p.getByRole('tab',{name:'Progress',exact:true}).click();
   expect(await p.getByRole('tab',{name:'Progress',exact:true}).locator('[data-nav-content]').evaluate(e=>getComputedStyle(e).transform)).toBe('none');
  }else await expect(pill).toHaveCount(0);
  await p.waitForTimeout(250);await p.screenshot({path:`.qa/pill-nav/${width}.png`});
  expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);expect(errors).toEqual([]);await p.close();
 }console.log('Pill navigation:320/390/768px, five44px+targets, selected state, reserved content space, reduced motion, no overflow;1440px sidebar retained.');}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
