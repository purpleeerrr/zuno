import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const origin=process.env.ZUNO_ORIGIN||'http://127.0.0.1:4388'
const token=process.env.ADMIN_TOKEN||'local-only-test'
const api=async(path,data)=>{
 const r=await fetch(origin+'/admin/api/'+path,{headers:{authorization:'Bearer '+token,'content-type':'application/json'},method:'POST',body:JSON.stringify(data)})
 assert.ok(r.ok,r.statusText)
 return r.json()
}
const a=await api('invite',{label:'全科验收临时',batch:'临时'})
let b
try{
 b=await chromium.launch({channel:'chrome'})
 const p=await b.newPage({viewport:{width:1200,height:850}})
 p.setDefaultTimeout(9000)
 p.on('pageerror',e=>console.log(e.message))
 p.on('response',r=>{if(r.status()>=400)console.log(r.status(),new URL(r.url()).pathname)})
 for(const path of ['/recording/202506-1.mp3','/chapter-data','/review.html']){
  const r=await fetch(origin+path,{redirect:'manual'});assert.equal(r.status,303)
 }
 await p.goto(origin+'/login')
 await p.fill('#code',a.code)
 await p.click('button.primary')
 await p.waitForSelector('#schedule')
 await p.goto(origin+'/review.html')
 await p.waitForSelector('[data-do="section:listen"]')
 console.log((await p.innerText('main')).slice(0,310))
 assert.equal(await p.evaluate(async()=>(await fetch('/chapter-data')).status),200)
 await p.goto(origin+'/words.html')
 await p.getByText(/4,?114/).first().waitFor()
 await p.goto(origin+'/review.html')
 await p.click('[data-do="section:listen"]')
 await p.click('[data-do="kind:listen"]')
 await p.waitForSelector('audio',{state:'attached'})
 await p.evaluate(async()=>{const a=document.querySelector('audio');a.muted=true;await a.play()})
 await p.waitForFunction(()=>document.querySelector('audio').currentTime>0.3)
 console.log('PASS audio')
}finally{
 await b?.close()
 assert.ok(a.id&&a.code)
 assert.ok((await api('revoke',{id:a.id})).removed)
}
