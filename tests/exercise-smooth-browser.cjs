const {chromium,expect}=require('@playwright/test');
const url=process.env.FF_EXERCISE_TEST_URL||'http://localhost:4213';
const names=['Standing dumbbell curl','Bodyweight squat','Push-up','Floor glute bridge','Dumbbell floor press','Seated dumbbell press'];
const button=(p,name)=>p.getByRole('button',{name,exact:true});
async function open(p,name){await p.getByRole('textbox',{name:'Search exercises',exact:true}).fill(name);await button(p,`Learn ${name}`).click();}
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{
for(const reducedMotion of ['no-preference','reduce']){
const context=await b.newContext({viewport:{width:390,height:950},reducedMotion}),p=await context.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
await p.goto(url,{waitUntil:'networkidle'});await p.getByRole('tab',{name:'Muscle',exact:true}).click();
for(const name of names){await open(p,name);if(name==='Push-up')await button(p,'Muscle view').click();
const target=p.locator('[data-testid="anatomy-moving-forearm"]');await target.waitFor();
if(reducedMotion==='reduce'){const still=await target.getAttribute('transform');await p.waitForTimeout(120);expect(await target.getAttribute('transform')).toBe(still);await button(p,'Play').click();}
const before=await target.getAttribute('transform');await expect.poll(()=>target.getAttribute('transform')).not.toBe(before);
await button(p,'Pause').click();const paused=await target.getAttribute('transform');await p.waitForTimeout(150);expect(await target.getAttribute('transform')).toBe(paused);
await button(p,'Slow motion').click();expect(await target.getAttribute('transform')).toBe(paused);await button(p,'Play').click();await expect.poll(()=>target.getAttribute('transform')).not.toBe(paused);
await button(p,'Pause').click();await button(p,'Start position').click();const start=await target.getAttribute('transform');await button(p,'End position').click();expect(await target.getAttribute('transform')).not.toBe(start);await button(p,'Play').click();await expect.poll(()=>target.getAttribute('transform')).not.toBe(start);
await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{value:'hidden',configurable:true});document.dispatchEvent(new Event('visibilitychange'));});await expect(button(p,'Play')).toBeVisible();const hidden=await target.getAttribute('transform');await p.waitForTimeout(120);expect(await target.getAttribute('transform')).toBe(hidden);await p.evaluate(()=>{delete document.visibilityState;document.dispatchEvent(new Event('visibilitychange'));});await expect(button(p,'Play')).toBeVisible();
await button(p,'Close window').click();await expect(target).toHaveCount(0);
}
expect(errors).toEqual([]);await context.close();
}
const p=await b.newPage({viewport:{width:390,height:950}});
await p.route('**/*.mp4',async r=>{await new Promise(resolve=>setTimeout(resolve,1200));await r.continue();});
await p.goto(url,{waitUntil:'networkidle'});await p.getByRole('tab',{name:'Muscle',exact:true}).click();await open(p,'Push-up');
await expect(p.getByTestId('pushup-poster')).toBeVisible();const rect=await p.locator('video').boundingBox();await expect(p.getByTestId('pushup-poster')).toHaveCount(0,{timeout:10000});const loaded=await p.locator('video').boundingBox();expect(Math.abs(rect.height-loaded.height)).toBeLessThan(1);
await button(p,'Pause').click();const pos=await p.locator('video').evaluate(v=>v.currentTime);await p.waitForTimeout(100);expect(await p.locator('video').evaluate(v=>v.currentTime)).toBe(pos);
await p.close();console.log('All six anatomical guides: motion, exact pause, speed, endpoints, hidden pause, reduced motion and cleanup passed; existing-frame poster retains size until first display.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
