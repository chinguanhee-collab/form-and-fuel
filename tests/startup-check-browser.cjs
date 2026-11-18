const {chromium,expect}=require('@playwright/test');
(async()=>{const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});try{
 const p=await b.newPage({viewport:{width:390,height:844}});
 await p.goto('https://form-and-fuel-mobile.web.app/startup-check.html?release=20261118');
 await expect(p.getByTestId('bottom-navigation-pill')).toBeVisible({timeout:30000});
 await expect(p.getByTestId('scene-scroll-Today')).toBeVisible();
 await expect(p.locator('#check')).toHaveCount(0,{timeout:10000});
 console.log('Startup diagnostic loads app bundles and opens Today successfully.');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
