const {chromium,expect}=require('@playwright/test');
(async()=>{const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
try{
const context=await browser.newContext({viewport:{width:390,height:950},timezoneId:'Asia/Singapore'}),page=await context.newPage();
await page.goto(process.env.FF_TEST_URL||'http://localhost:4205');
await page.evaluate(()=>{
const row=(id,weightKg,complete)=>({id,weightKg,complete,exerciseId:'dbCurl',reps:10});
localStorage.setItem('form-fuel-mobile-preview-v1',JSON.stringify({schema:1,sample:true,profile:{name:'Sample previous values',birthDate:'',heightCm:null,weightKg:null,goal:'Gain strength'},targets:{},meals:[],dishes:[],routines:[],sessions:[{id:'old',routineId:'r',name:'Previous sample',date:'2026-11-15',startedAt:100,completedAt:200,sets:[row('a',10,true),row('b',15,true),row('c',20,true)]},{id:'current',routineId:'r',name:'Current sample',date:'2026-11-16',startedAt:300,completedAt:null,sets:[row('d',99,true),row('e',0,false),row('f',0,false)]}],recovery:{},favourites:[]}));
});
await page.reload();await page.getByRole('tab',{name:'Training',exact:true}).click();
await page.getByRole('button',{name:'Resume workout',exact:true}).click();
await page.getByRole('button',{name:'Previous values',exact:true}).click();
await page.getByRole('button',{name:'Use previous values',exact:true}).click();
await expect(page.getByRole('textbox',{name:'Weight (kg)',exact:true})).toHaveValue('15');
await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('form-fuel-mobile-preview-v1')).sessions.find(s=>s.id==='current').sets.map(s=>s.weightKg))).toEqual([99,15,20]);
await page.getByRole('button',{name:'Complete set',exact:true}).click();
await page.getByRole('button',{name:'Skip rest',exact:true}).click();
await page.getByRole('button',{name:'Start next',exact:true}).click();
await expect(page.getByRole('textbox',{name:'Weight (kg)',exact:true})).toHaveValue('20');
await context.close();console.log('Previous values preserve completed set 1 and populate focused sets 2/3 by their original positions.');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1});
