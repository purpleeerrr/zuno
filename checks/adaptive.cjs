const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const tmp=fs.mkdtempSync(require('node:os').tmpdir()+'/zuno-adaptive-')
const server=require('node:child_process').spawn(process.execPath,['server.js'],{env:{...process.env,PORT:4396,LAB_FILE:tmp+'/lab.json',STATE_FILE:tmp+'/prev.json'}})
;(async()=>{
const browser=await chromium.launch({channel:'chrome'})
try{
 const p=await browser.newPage()
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(4000)
 await p.goto('http://127.0.0.1:4396')
 const field=k=>p.locator('#schedule [name='+k+']')
 const commit=async(k,v)=>{
   const response=p.waitForResponse(r=>r.url().endsWith('/lab')&&r.request().postData()?.includes('"schedule"'))
   if(k==='unit')await field(k).selectOption(v)
   else {await field(k).fill(v);await field(k).press('Tab')}
   const r=await response
   assert.ok(r.ok(),await r.text())
   await p.getByText("已保存",{exact:true}).waitFor()
 }
 await p.waitForSelector('#schedule')
 assert.equal(await p.locator('[href*="diagnose"]').count(),0)
 for(const width of [320,390,1280]){
   await p.setViewportSize({width,height:800})
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
   assert.equal(await p.locator(".weekdays label").evaluateAll(els=>new Set(els.map(e=>e.offsetTop)).size),1)
 }
 await commit('amount','11')
 await commit('minutes','37')
 await commit('time','17:38')
 await commit('goal','练听力和写作 <快> "新"')
 await p.reload()
 for(const [k,v] of Object.entries({amount:'11',minutes:'37',time:'17:38',goal:'练听力和写作 <快> "新"'}))assert.equal(await field(k).inputValue(),v)
 await commit('unit','days')
 await commit('amount','3')
 assert.equal(await p.locator('#dates li').count(),3)
 await commit('unit','open')
 await field('unit').selectOption('exam')
 await commit('exam','2030-09-06')
 await p.reload()
 assert.equal(await field('exam').inputValue(),'2030-09-06')
 await p.click('#begin-plan')
 await p.waitForSelector('.zline')
 const first=await p.locator('.zline').innerText()
 await p.reload()
 assert.equal(await p.locator('.zline').innerText(),first)
 for(const width of [320,390,1280]){
 await p.setViewportSize({width,height:800})
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 }
 const {bank}=await import('../adaptive-bank.js')
 await p.getByText(bank.find(q=>q.text===first).key,{exact:true}).click()
 await p.getByText('独立答对',{exact:true}).waitFor()
 await p.click('[data-op=explore]')
 assert.notEqual(await p.locator('.zline').innerText(),first)
 await p.click('a[href="/"]')
 await p.waitForSelector('.journey')
 await p.getByText('继续作答',{exact:false}).first().waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS adaptive')
}finally{await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
