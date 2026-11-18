const {chromium,expect}=require('@playwright/test');
const url=process.env.FF_TEST_URL||'http://localhost:4205';
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 await p.goto(url);await expect(p.getByTestId('bottom-navigation-pill')).toBeVisible();
 await p.evaluate(()=>navigator.serviceWorker.ready);await p.reload();
 await expect(p.getByTestId('bottom-navigation-pill')).toBeVisible();
 const asset=await p.evaluate(async()=>{
  const meta=await (await fetch('/pwa-build.json',{cache:'no-store'})).json();
  const script=Array.from(document.scripts).find(s=>s.src.includes('/__common-'));
  const path=new URL(script.src).pathname;
  const cache=await caches.open(meta.cache);
  await cache.put(path,new Response('<!doctype html><html>Old fallback page</html>',{headers:{'Content-Type':'text/html'}}));
  localStorage.setItem('asset-test-marker','keep');return {path,cache:meta.cache,src:script.src};
 });
 await p.reload();await expect(p.getByTestId('bottom-navigation-pill')).toBeVisible({timeout:30000});
 expect(await p.evaluate(()=>localStorage.getItem('asset-test-marker'))).toBe('keep');
 expect(await p.evaluate(async a=>(await (await caches.open(a.cache)).match(a.path)).headers.get('Content-Type'),asset)).toMatch(/javascript/);
 expect(asset.src).toMatch(/\?v=[a-f0-9]+/);
 const missing=await p.request.get(url+'/_expo/static/js/web/missing-regression-test.js');
 expect(missing.status()).toBe(404);
 for(const route of ['/','/training','/muscle','/nutrition','/progress']){
  const response=await p.request.get(url+route);expect(response.status()).toBe(200);
  expect(response.headers()['cache-control']).toMatch(/no-store/);
 }
 console.log('Poisoned HTML script cache discarded; real script reloaded; app opens and local records survive.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
