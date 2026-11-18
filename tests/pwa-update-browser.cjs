// Isolated browser records; never uses a signed-in browser or live health data.
const { chromium, expect } = require('@playwright/test');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve('dist');
const legacyRoot = path.resolve('.qa/pwa-test');
let legacy = false;
let revision = 'prior';
const mime = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.ttf':'font/ttf','.png':'image/png','.ico':'image/x-icon','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.json':'application/json','.mp4':'video/mp4'};
const server = http.createServer((req,res)=>{
  const pathname = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  const currentRoot=legacy?legacyRoot:root;
  let file=path.resolve(currentRoot,'.'+pathname);
  if (!file.startsWith(currentRoot+path.sep) && file!==currentRoot) {res.writeHead(403);res.end();return;}
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file=path.join(currentRoot,'index.html');
  let data=fs.readFileSync(file);
  if(pathname==='/sw.js') data=Buffer.from(data.toString().replace(/const CACHE="([^"]+)"/,`const CACHE="$1-${revision}"`));
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
});
const key='form-fuel-mobile-preview-v1';
const fixture={schema:1,sample:true,profile:{name:'Sample update tester',birthDate:'',heightCm:null,weightKg:null,goal:'Gain strength'},targets:{},meals:[{id:'keep-me',date:'2026-11-16',name:'Sample meal',calories:400,protein:20,carbs:50,fat:10}],dishes:[],routines:[],sessions:[],recovery:{},favourites:[],googleHealth:{syncedAt:1,days:{}}};
for(let day=10;day<=16;day++)fixture.googleHealth.days[`2026-11-${day}`]={restingHeartRate:{value:58-day%3,source:'google-health-api',syncedAt:1,timeZone:'Asia/Singapore',recordIds:[],estimated:false}};
(async()=>{
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const url=`http://127.0.0.1:${server.address().port}`;
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  for(const mode of ['notice','recovery',...(fs.existsSync(path.join(legacyRoot,'sw.js'))?['legacy']:[])]){
   const recovery=mode!=='notice';
   legacy=mode==='legacy';
   revision=`prior-${mode}`;
   const context=await browser.newContext({viewport:{width:390,height:1000},timezoneId:'Asia/Singapore'});
   const page=await context.newPage(),errors=[];page.on('pageerror',error=>errors.push(error.message));
   await page.goto(url);
   await page.evaluate(async({key,fixture})=>{
    localStorage.setItem(key,JSON.stringify(fixture));
    localStorage.setItem('update-preservation-marker','keep');
    const db=await new Promise((resolve,reject)=>{const request=indexedDB.open('sample-update-marker',1);request.onupgradeneeded=()=>request.result.createObjectStore('records');request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
    await new Promise((resolve,reject)=>{const tx=db.transaction('records','readwrite');tx.objectStore('records').put('keep','marker');tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);});db.close();
    await navigator.serviceWorker.ready;
   },{key,fixture});
   await page.goto(url+'/progress');
   await expect(page.getByRole('button',{name:'Update now',exact:true})).toHaveCount(0);
   if(!legacy)await expect(page.locator('svg[aria-label="Resting heart rate, daily values"]')).toBeVisible();
   else await page.screenshot({path:'test-results/pwa-update-legacy-before-390.png',fullPage:true});
   const oldCache=await page.evaluate(()=>caches.keys());
   revision=`new-${mode}`;
   legacy=false;
   if(recovery){
    await page.goto(url+'/update.html?refresh=1');
    await expect(page.getByRole('heading',{name:'Get the latest app'})).toBeVisible();
    await page.getByRole('button',{name:'Update and open app',exact:true}).click();
    await page.waitForURL(/\/progress\?updated=/);
   }else{
    // Install the next worker while Progress remains open. Registration and the
    // installed-state listener must find it without a Today visit or reload.
    await page.evaluate(async()=>{const registration=await navigator.serviceWorker.getRegistration();await registration.update();});
    await expect(page.getByRole('button',{name:'Update now',exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Open your profile',exact:true}).click();
    await expect(page.getByRole('button',{name:'Update now',exact:true})).toBeDisabled();
    await page.getByRole('button',{name:'Close window',exact:true}).click();
    await expect(page.getByRole('button',{name:'Update now',exact:true})).toBeEnabled();
    await page.getByRole('button',{name:'Update now',exact:true}).click();
   }
   await expect.poll(()=>page.evaluate(()=>caches.keys()).catch(()=>oldCache)).not.toEqual(oldCache);
   await expect(page.locator('svg[aria-label="Resting heart rate, daily values"]')).toBeVisible();
   await expect(page.getByRole('button',{name:'2026-11-16: 57 bpm',exact:true})).toBeVisible();
   expect(await page.evaluate(key=>JSON.parse(localStorage.getItem(key)).meals[0].id,key)).toBe('keep-me');
   expect(await page.evaluate(()=>localStorage.getItem('update-preservation-marker'))).toBe('keep');
   expect(await page.evaluate(async()=>{const db=await new Promise(resolve=>{const request=indexedDB.open('sample-update-marker',1);request.onsuccess=()=>resolve(request.result);});return new Promise(resolve=>{const request=db.transaction('records').objectStore('records').get('marker');request.onsuccess=()=>{db.close();resolve(request.result);};});})).toBe('keep');
   await page.screenshot({path:`test-results/pwa-update-${mode}-390.png`,fullPage:true});
   expect(errors).toEqual([]);await context.close();
  }
  console.log('Waiting update on Progress, editor protection, recovery link and saved local/IndexedDB records passed.');
 }finally{await browser.close();server.close();}
})().catch(error=>{console.error(error);server.close();process.exitCode=1;});
