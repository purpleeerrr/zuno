const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const fs=require('node:fs'),assert=require('node:assert/strict')
const {spawn}=require('node:child_process')
const tmp=fs.mkdtempSync(require('node:os').tmpdir()+'/zuno-repair-')
const file=tmp+'/lab.json'
let now=+new Date('2027-02-27T18:30')
const day=86400000
const saveTime=()=>fs.writeFileSync(tmp+'/clock',String(now))
saveTime()
fs.writeFileSync(tmp+'/time.cjs','Date.now=()=>+require("node:fs").readFileSync('+JSON.stringify(tmp+'/clock')+',"utf8")')
const server=spawn(process.execPath,['--require',tmp+'/time.cjs','server.js'],{env:{...process.env,PORT:4397,LAB_FILE:file,STATE_FILE:tmp+'/state.json'}})
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
   const {bank}=await import('../adaptive-bank.js')
   const p=await browser.newPage({viewport:{width:375,height:800}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   p.setDefaultTimeout(4500)
   const base='http://127.0.0.1:4397/'
   const home=async()=>{await p.goto(base);await p.waitForSelector('#begin-plan')}
   const click=()=>p.click('#begin-plan')
   const schedule=async(k,v)=>{
     const field=p.locator('#schedule [name='+k+']')
     await field.fill(v)
     const wait=p.waitForResponse(r=>r.url().endsWith('/lab')&&r.request().postData()?.includes('"schedule"'))
     await field.press('Tab')
     const response=await wait
     assert.ok(response.ok(),await response.text())
     await p.getByText('已保存',{exact:true}).waitFor()
   }
   await home()
   await click()
   const answer=async ok=>{
     const text=await p.locator('.zline').innerText()
     const item=bank.find(q=>q.text===text)
     await p.getByText(item.options[ok?0:1],{exact:true}).click()
   }
   const more=()=>p.locator('[data-op=explore]').click()
   await answer(false);await more()
   await answer(false)
   await p.waitForSelector('[data-op=clarify]')
   await answer(true);await more()
   await answer(false);await more()
   await p.getByText(/原创诊断题 · 跟着示范练/).waitFor()
   const hint=await p.innerText('.zfeedback')
   await p.reload()
   assert.equal(await p.innerText('.zfeedback'),hint)
   await answer(true);await more()
   await p.getByText(/原创诊断题 · 撤掉提示/).waitFor()
   assert.equal(await p.locator('.zfeedback').count(),0)
   await answer(true)
   await p.getByText('查看更新后的计划').click()
   await p.waitForSelector('#dates')
   now+=day;saveTime();await home()
   await click()
   await p.getByText(/原创诊断题 · 隔日验证/).waitFor()
   await answer(true)
   await p.getByText(/原任务待验证/).waitFor()
   await more()
   await p.getByText(/原创诊断题 · 独立尝试/).waitFor()
   assert.deepEqual(errors,[])
   console.log('PASS guided repair, withdrawal, next day and return to original level')
 }finally{await browser.close();server.kill()}
})().catch(e=>{console.error(e);process.exitCode=1})
