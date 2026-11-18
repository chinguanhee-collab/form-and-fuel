const {chromium,expect}=require('@playwright/test');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('response',r=>{if(r.status()>=400)errors.push(`${r.status()} ${r.url()}`)});
  await page.goto('https://form-and-fuel-mobile.web.app/update.html?check=20261118',{waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Update and open app',exact:true}).click();
  await page.waitForURL(/\/progress\?updated=/,{timeout:70000});
  await expect(page.getByTestId('bottom-navigation-pill')).toBeVisible({timeout:30000});
  await expect(page.getByTestId('scene-scroll-Progress')).toBeVisible({timeout:30000});
  await expect(page.getByText('Your trends',{exact:true})).toBeVisible({timeout:30000});
  console.log(JSON.stringify({url:page.url(),errors,text:(await page.locator('body').innerText()).slice(0,400)}));
  await page.screenshot({path:'.qa/live-update-check.png'});
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
