const {chromium,expect}=require('@playwright/test');
const fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
 fs.mkdirSync('.qa/health-summary-review',{recursive:true});
 try {
 for(const width of [360,390,768,1440]) {
 const p=await browser.newPage({viewport:{width,height:950},timezoneId:'Asia/Singapore'});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const state=JSON.parse(fs.readFileSync('.qa/reference-refresh-state.json','utf8'));
 const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Singapore'}).format(new Date());
 state.healthConnect={syncedAt:Date.now(),days:{[date]:{restingHeartRate:{value:59,source:'com.fitbit.FitbitMobile',syncedAt:Date.now(),timeZone:'Asia/Singapore',recordIds:['sample-rest'],estimated:false},workouts:[{id:'sample-badminton',source:'com.fitbit.FitbitMobile',title:'Badminton',exerciseType:2,startTime:date+'T10:00:00+08:00',endTime:date+'T12:00:00+08:00',durationMinutes:120,heartRate:{average:145,peak:176,samples:300}}]}}};
 await p.addInitScript(s=>localStorage.setItem('form-fuel-mobile-preview-v1',JSON.stringify(s)),state);
 await p.goto('http://localhost:4199',{waitUntil:'networkidle'});
 await expect(p.getByText('From your watch',{exact:true})).toBeVisible();
 await expect(p.getByText('59 bpm',{exact:true})).toBeVisible();
 await expect(p.getByText('Badminton',{exact:true})).toBeVisible();
 await expect(p.getByText(/145 avg \/ 176 peak bpm/)).toBeVisible();
 if(!await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))throw Error('Overflow '+width);
 await p.getByText('From your watch',{exact:true}).scrollIntoViewIfNeeded();
 await p.screenshot({path:'.qa/health-summary-review/'+width+'.png'});
 if(errors.length)throw Error(errors.join('\n'));
 await p.close();
 }
 console.log('Health summary: 360/390/768/1440, figures and no overflow/errors passed. Sample data only.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
