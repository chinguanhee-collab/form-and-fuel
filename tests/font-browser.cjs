const { chromium, expect } = require('@playwright/test');
const url=process.env.FF_TEST_URL||'http://localhost:4205';
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{for(const width of [390,768,1440]){
  const context=await browser.newContext({viewport:{width,height:1000}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url+'/progress',{waitUntil:'networkidle'});
  await expect(page.getByText('Your trends',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Show completed workouts trend',exact:true}).click();
  const client=await context.newCDPSession(page);await client.send('DOM.enable');await client.send('CSS.enable');
  async function actualFont(locator,expected){
   await locator.evaluate(e=>e.setAttribute('data-font-probe','current'));
   const {root}=await client.send('DOM.getDocument');
   const {nodeId}=await client.send('DOM.querySelector',{nodeId:root.nodeId,selector:'[data-font-probe="current"]'});
   const {fonts}=await client.send('CSS.getPlatformFontsForNode',{nodeId});
   expect(fonts.length).toBeGreaterThan(0);
   expect(fonts.every(f=>f.isCustomFont&&f.postScriptName===expected)).toBe(true);
   await locator.evaluate(e=>e.removeAttribute('data-font-probe'));
  }
  await actualFont(page.getByText('Your trends',{exact:true}),'Inter-SemiBold');
  await actualFont(page.getByText('Training and recovery',{exact:true}),'Inter-Regular');
  // Inspect rendered glyphs, rather than only checking downloaded font files.
  const labels=page.locator('svg text');
  expect(await labels.count()).toBeGreaterThan(0);
  for(let i=0;i<await labels.count();i++){
   const label=labels.nth(i);
   const family=await label.evaluate(e=>getComputedStyle(e).fontFamily);
   await actualFont(label,family.includes('500')?'Inter-Medium':'Inter-Regular');
  }
  await page.screenshot({path:`test-results/font-progress-${width}.png`,fullPage:true});
  await page.getByRole('button',{name:'Open your profile',exact:true}).click();
  await page.getByRole('button',{name:'Personal details',exact:true}).click();
  const input=page.getByRole('textbox',{name:'Name',exact:true});
  await input.fill('Sample typography tester');
  await actualFont(input,'Inter-Regular');
  const birthday=page.getByLabel('Date of birth',{exact:true});
  expect(await birthday.evaluate(e=>getComputedStyle(e).fontFamily)).toContain('Inter_400Regular');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  expect(errors).toEqual([]);await context.close();
 }
 console.log('Actual rendered Inter regular/medium/semibold glyphs, chart labels and profile controls passed at 390/768/1440px.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
