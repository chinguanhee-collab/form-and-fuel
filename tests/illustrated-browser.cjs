const { chromium, expect } = require('@playwright/test');
const assert = require('node:assert/strict'), fs = require('node:fs');
const url = process.env.FF_TEST_URL || 'http://localhost:4197';
const button = (page, name) => page.getByRole('button', { name, exact: true });
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const evidence=[];
  fs.mkdirSync('test-results',{recursive:true});
  try {
    for (const width of [390,768,1440]) {
      const page=await browser.newPage({viewport:{width,height:950}}),errors=[],requests=[];
      page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
      await page.goto(url,{waitUntil:'networkidle'});
      await page.getByRole('tab',{name:'Muscle',exact:true}).click();
      await page.getByRole('textbox',{name:'Search exercises',exact:true}).fill('Push-up');
      await button(page,'Learn Push-up').click();
      const video=page.locator('video');
      await expect(video).toBeVisible();await page.waitForFunction(()=>document.querySelector('video').readyState>=3);
      const meta=await video.evaluate(v=>({duration:v.duration,width:v.videoWidth,height:v.videoHeight,loop:v.loop,muted:v.muted,src:v.currentSrc}));
      assert.ok(Math.abs(meta.duration-2.8)<.05);assert.equal(meta.loop,true);assert.equal(meta.muted,true);
      await expect(button(page,'Pause')).toBeVisible();await button(page,'Pause').click();await expect.poll(()=>video.evaluate(v=>v.paused)).toBe(true);
      const time=await video.evaluate(v=>v.currentTime);await page.waitForTimeout(180);assert.equal(await video.evaluate(v=>v.currentTime),time);
      await button(page,'0.5×').click();await expect.poll(()=>video.evaluate(v=>v.playbackRate)).toBe(.5);
      await button(page,'1×').click();await expect.poll(()=>video.evaluate(v=>v.playbackRate)).toBe(1);
      await button(page,'Play').click();await video.evaluate(v=>{v.currentTime=2.65});await page.waitForTimeout(400);assert.ok(await video.evaluate(v=>v.currentTime<1));
      await page.evaluate(()=>{Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'))});
      await expect.poll(()=>video.evaluate(v=>v.paused)).toBe(true);
      await page.evaluate(()=>{delete document.hidden});
      await page.screenshot({path:`test-results/illustrated-${width}.png`,fullPage:true});
      await button(page,'Muscle view').click();await expect(page.locator('svg[aria-label="Push-up anatomical demonstration"]')).toBeVisible();await expect(video).toHaveCount(0);
      await button(page,'Animation').click();await expect(video).toBeVisible();
      const asset=await page.request.get(meta.src,{headers:{Range:'bytes=0-99'}});assert.equal(asset.status(),206);assert.equal((await asset.body()).length,100);
      await button(page,'Close window').click();await expect(video).toHaveCount(0);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);
      assert.ok(requests.every(r=>new URL(r).origin===url));
      evidence.push({width,playPause:true,speed:true,loop:true,backgroundPause:true,anatomySwitch:true,range:true,accountRequests:0,errors});
      await page.close();
    }
    const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
    await page.goto(url,{waitUntil:'networkidle'});await page.getByRole('tab',{name:'Muscle',exact:true}).click();await page.getByRole('textbox',{name:'Search exercises',exact:true}).fill('Push-up');await button(page,'Learn Push-up').click();
    await expect(button(page,'Play')).toBeVisible();await page.waitForFunction(()=>document.querySelector('video').readyState>=3);assert.equal(await page.locator('video').evaluate(v=>v.paused),true);
    await button(page,'Play').click();await expect(button(page,'Pause')).toBeVisible();await button(page,'Close window').click();
    await page.getByRole('textbox',{name:'Search exercises',exact:true}).fill('Knee push-up');await button(page,'Learn Knee push-up').click();await expect(page.locator('video')).toHaveCount(0);await button(page,'Close window').click();
    // The same file/component must also appear inside a saved workout's technique panel.
    await page.getByRole('tab',{name:'Training',exact:true}).click();await button(page,'Build a routine').click();await page.getByRole('textbox',{name:'Routine name',exact:true}).fill('Push-up media check');await button(page,'Mon').click();await page.getByRole('textbox',{name:'Find an exercise',exact:true}).fill('Push-up');await button(page,'Add').first().click();await button(page,'Save routine').click();await button(page,'Start workout').click();await button(page,'View technique').click();await expect(page.locator('video')).toBeVisible();await page.waitForFunction(()=>document.querySelector('video').readyState>=2);await button(page,'Hide technique').click();await expect(page.locator('video')).toHaveCount(0);await page.close();
    // An unavailable MP4 must preserve the existing usable anatomy guide.
    const fail=await browser.newPage({serviceWorkers:"block"});await fail.route('**/*.mp4',r=>r.abort());await fail.goto(url,{waitUntil:'networkidle'});await fail.getByRole('tab',{name:'Muscle',exact:true}).click();await fail.getByRole('textbox',{name:'Search exercises',exact:true}).fill('Push-up');await button(fail,'Learn Push-up').click();await expect(fail.getByText('Video unavailable. Showing the anatomy guide instead.')).toBeVisible();await expect(fail.locator('svg[aria-label="Push-up anatomical demonstration"]')).toBeVisible();await fail.close();
    const result={layouts:evidence,reducedMotion:true,variantNotMislabelled:true,workoutReuse:true,unavailableMediaFallback:true};fs.writeFileSync('test-results/illustrated-verification.json',JSON.stringify(result,null,2));console.log(result);
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});

