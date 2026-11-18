const {chromium,expect}=require('@playwright/test');
const url=process.env.FF_TEST_URL||'http://localhost:4205',key='form-fuel-mobile-preview-v1';
const b=(p,name)=>p.getByRole('button',{name,exact:true}),f=(p,name)=>p.getByRole('textbox',{name,exact:true});
async function saved(p){return p.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)}
async function close(p){await b(p,'Close window').click();await expect(p.getByRole('dialog')).toHaveCount(0)}
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:390,height:950},timezoneId:'Asia/Singapore'});
  await p.goto(url);await p.clock.install({time:new Date('2026-11-16T06:00:00Z')});
  await p.evaluate(k=>localStorage.setItem(k,JSON.stringify({schema:1,sample:true,profile:{name:'Sample target tester',birthDate:'2000-06-01',heightCm:175,weightKg:70,goal:'Gain strength'},targets:{'2026-11-01':{calories:2200,protein:100,carbs:300,fat:60,sleepMinutes:480}},meals:[],dishes:[],recovery:{},favourites:[],routines:[{id:'r',name:'Sample pull day',exerciseIds:['pulldown'],weekdays:[1],setsPerExercise:2,alternatives:{pulldown:['pullup']},lastChoices:{pulldown:'pullup'}}],sessions:[],targetPreferences:{sex:'male',activity:'Lightly active',goal:'Gain strength'}})),key);
  await p.reload();
  await b(p,'Start workout').click();await expect(f(p,'Reps')).toBeVisible();
  expect((await saved(p)).sessions[0].sets[0].exerciseId).toBe('pullup');
  await b(p,'Complete set').click();await b(p,'Skip rest').click();await b(p,'Start next').click();await b(p,'Complete set').click();await b(p,'Finish workout').click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await expect(p.getByText('Training complete',{exact:true})).toBeVisible();
  await expect(p.getByText('Complete',{exact:true})).toBeVisible();
  await expect(b(p,'View workout')).toBeVisible();
  await b(p,'Open your profile').click();await b(p,'Goals').click();await b(p,'Lose fat').click();
  await expect(b(p,'Review updated targets')).toBeDisabled();
  await b(p,'Save profile').click();expect((await saved(p)).targets['2026-11-01'].calories).toBe(2200);
  await b(p,'Review updated targets').click();
  await expect(b(p,'Male')).toHaveAttribute('aria-pressed','true');
  await expect(b(p,'Lightly active')).toHaveAttribute('aria-pressed','true');
  await expect(b(p,'Lose fat')).toHaveAttribute('aria-pressed','true');
  await b(p,'Estimate daily targets').click();await expect(p.getByText('Review your estimate',{exact:true})).toBeVisible();
  expect((await saved(p)).targets['2026-11-01'].calories).toBe(2200);
  await b(p,'Save targets').click();await expect(p.getByRole('dialog')).toHaveCount(0);
  const before=(await saved(p)).targets;
  expect(before['2026-11-01'].calories).toBe(2200);expect(before['2026-11-16']).toBeTruthy();
  await p.getByRole('tab',{name:'Progress',exact:true}).click();await b(p,'Show body weight trend').click();await b(p,'Update weight').click();
  await f(p,'Selected date').fill('2026-11-15');await f(p,'Weight (kg)').fill('68');await b(p,'Save weight').click();
  expect((await saved(p)).profile.weightKg).toBe(70);expect((await saved(p)).weightHistory['2026-11-15']).toBe(68);
  await expect(b(p,'Review updated targets')).toHaveCount(0);await b(p,'Done').click();
  await expect(p.getByRole('dialog')).toHaveCount(0);
  await b(p,'Show resting heart rate trend').click();
  await expect(p.getByText('Exercise progress',{exact:true})).toBeVisible();
  await expect(p.getByText('Best recorded load',{exact:true})).toBeVisible();
  await b(p,'Open your profile').click();await b(p,'Goals').click();await b(p,'Review updated targets').click();
  await expect(b(p,'Lose fat')).toHaveAttribute('aria-pressed','true');
  await p.screenshot({path:'.qa/all-review/target-review.png'});
  await close(p);
  console.log('Today one-click usual alternative, consistent completion, persisted calculator choices, explicit target review, dated backfill safety and exercise progress passed.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

