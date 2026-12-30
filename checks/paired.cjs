const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const tmp=fs.mkdtempSync(require('node:os').tmpdir()+'/zuno-pair-')
const {spawn}=require('node:child_process')
const clock=tmp+'/now'
let now=Date.now()
function advance(delta){now+=delta;fs.writeFileSync(clock,String(now))}
advance(0)
fs.writeFileSync(tmp+'/time.cjs','Date.now=()=>Number(require("node:fs").readFileSync('+JSON.stringify(clock)+',"utf8"))')
;(async()=>{
 const {fresh,papers}=await import('../lab.js')
 const {sprint}=await import('../sprint.js')
 const lab=fresh()
 const quiz=sprint(lab,{op:'start',minutes:15},now)
 let k=0
 for(const part of quiz.exam.parts)
   for(const item of papers.find(p=>p.txt===part.txt).qs)
     sprint(lab,{op:'mark',k:k++,value:(item.key+1)%4},now)
 sprint(lab,{op:'submit'},now)
 fs.writeFileSync(tmp+'/lab.json',JSON.stringify(lab))
 const server=spawn(process.execPath,['--require',tmp+'/time.cjs','server.js'],{env:{...process.env,PORT:4398,LAB_FILE:tmp+'/lab.json',STATE_FILE:tmp+'/state.json'}})
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const p=await browser.newPage({viewport:{width:360,height:780}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(5000)
   await p.goto('http://127.0.0.1:4398/')
   await p.click('a[href*="#pilot"]')
   const click=async op=>{
     const response=p.waitForResponse(r=>r.url().endsWith('/lab')&&r.request().postData()?.includes('"op":"'+op+'"'))
     await p.locator('[data-op="'+op+'"]').first().click()
     const r=await response
     assert.equal(r.status(),200,await r.text())
     return (await r.json()).pilot
   }
   assert.equal((await click('joinPair')).phase,'wait')
   for(let i=0;i<6;i++){
     advance(86400000)
     await p.reload()
     await p.waitForSelector('.zline')
     if(i){
       for(let j=0;j<4;j++){
         assert.equal(await p.locator('.zfeedback').count(),0)
         await click('pairAnswer')
       }
     }
     if(i===5)break
     for(let n=0;n<9;n++){
       const result=await click('pairAnswer')
       if(result.phase==='ready')break
     }
     for(let k=0;k<2;k++){
       await click('pairTeach')
       await p.waitForSelector('#pilot-clock')
       assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
       advance(30000)
       await p.reload()
       await p.waitForSelector(k?'[data-op=pairView]':'[data-op=pairTeach]')
     }
   }
   await p.getByText('隔日陌生题表现').waitFor()
   await p.getByText('等时完成 5 / 5',{exact:false}).waitFor()
   await p.locator('a[href="/"]').first().click()
   await p.waitForSelector('a[href*="#pilot"]')
   assert.deepEqual(errors,[])
   console.log('PASS paired: 5 paired rounds, 20 delayed tasks, persisted day 7')
 }finally{await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
