const {chromium,expect}=require('@playwright/test');
const url=process.env.FF_TEST_URL||'http://localhost:4205';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(url);await expect(page.getByTestId('bottom-navigation-pill')).toBeVisible();
  await page.evaluate(async()=>{
   localStorage.setItem('repair-test-marker','keep');
   const db=await new Promise((resolve,reject)=>{const r=indexedDB.open('repair-test',1);r.onupgradeneeded=()=>r.result.createObjectStore('records');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
   await new Promise((resolve,reject)=>{const t=db.transaction('records','readwrite');t.objectStore('records').put('keep','marker');t.oncomplete=resolve;t.onerror=reject});db.close();
   await caches.open('unrelated-cache-test');await caches.open('form-fuel-shell-broken-test');
  });
  await page.goto(url+'/repair.html');await page.getByRole('button',{name:'Repair and open app'}).click();
  await page.waitForURL(/repaired=/);await expect(page.getByTestId('bottom-navigation-pill')).toBeVisible();
  expect(await page.evaluate(()=>localStorage.getItem('repair-test-marker'))).toBe('keep');
  expect(await page.evaluate(async()=>{
   const db=await new Promise(resolve=>{const r=indexedDB.open('repair-test',1);r.onsuccess=()=>resolve(r.result)});
   return new Promise(resolve=>{const r=db.transaction('records').objectStore('records').get('marker');r.onsuccess=()=>{resolve(r.result);db.close()}});
  })).toBe('keep');
  expect(await page.evaluate(()=>caches.keys())).toContain('unrelated-cache-test');
  expect(await page.evaluate(()=>caches.keys())).not.toContain('form-fuel-shell-broken-test');
  const context=await browser.newContext({serviceWorkers:'block',viewport:{width:390,height:844}}),broken=await context.newPage();
  await broken.route('**/_expo/static/js/**',r=>r.abort());await broken.goto(url);
  await expect(broken.getByText('The app couldn’t open',{exact:true})).toBeVisible({timeout:25000});
  await expect(broken.locator('#startup-details')).toContainText('An app file failed to download.');
  await expect(broken.getByRole('link',{name:'Repair and reopen Form & Fuel →'})).toHaveAttribute('href','/repair.html');
  await broken.screenshot({path:'.qa/startup-recovery.png'});await context.close();
  console.log('Recovery passed: cached shell replaced; localStorage, IndexedDB and unrelated caches preserved; blocked startup displays recovery.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
