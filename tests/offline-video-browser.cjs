const {chromium,expect}=require('@playwright/test');
const fs=require('node:fs');
const url=process.env.FF_TEST_URL||'http://localhost:4205';
(async()=>{
  const defaultChrome='C:/Program Files/Google/Chrome/Application/chrome.exe';
  const executablePath=process.env.CHROME_PATH||(fs.existsSync(defaultChrome)?defaultChrome:undefined);
  const browser=await chromium.launch({...(executablePath?{executablePath}:{}),headless:true});
  try {
    const context=await browser.newContext({viewport:{width:390,height:844}}),p=await context.newPage();
    await p.goto(url,{waitUntil:'networkidle'});
    await p.evaluate(async()=>{await navigator.serviceWorker.ready;if(!navigator.serviceWorker.controller)await new Promise(r=>navigator.serviceWorker.addEventListener('controllerchange',r,{once:true}))});
    const mp4=await p.evaluate(async()=>{const key=(await caches.keys()).find(k=>k.startsWith('form-fuel-shell-')),c=await caches.open(key);return(await c.keys()).find(r=>r.url.endsWith('.mp4')).url});
    await context.setOffline(true);
    for(const [range,status,length] of [['bytes=0-99',206,100],['bytes=-100',206,100],['bytes=999999999-',416,0]]) {
      const result=await p.evaluate(async({mp4,range})=>{const r=await fetch(mp4,{headers:{Range:range}});return {status:r.status,length:(await r.arrayBuffer()).byteLength,contentRange:r.headers.get('Content-Range')}},{mp4,range});
      expect(result.status).toBe(status);expect(result.length).toBe(length);expect(result.contentRange).toMatch(/^bytes /);
    }
    await p.goto(url+'/muscle',{waitUntil:'load'});
    await p.getByRole('textbox',{name:'Search exercises',exact:true}).fill('Push-up');await p.getByRole('button',{name:'Learn Push-up',exact:true}).click();
    const video=p.locator('video');await expect(video).toBeVisible();
    await p.waitForFunction(()=>document.querySelector('video')?.readyState>=3);
    if(await video.evaluate(v=>v.paused))await p.getByRole('button',{name:'Play',exact:true}).click();
    await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(.1);
    await video.evaluate(v=>{v.currentTime=1.8});
    await expect.poll(()=>video.evaluate(v=>v.currentTime)).toBeGreaterThan(1.8);
    expect(await video.evaluate(v=>v.error)).toBe(null);
    console.log('Offline cached MP4 byte ranges, invalid416, playback and seek passed.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
