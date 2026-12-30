import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from './lab.js'
import {grow,panel} from './growth.js'
import {bank} from './adaptive-bank.js'
function learner(){
 const lab=fresh()
 let now=100
 const run=(op,value)=>grow(lab,{op,value},now)
 return {lab,next:()=>run('explore').explore,wait:()=>now+=86400000,answer(ok){
 const c=lab.adaptive.current
 const key=bank.find(q=>q.id===c.id).key
 return run('respond',c.opts.findIndex(x=>(x===key)===ok))
 },skip:()=>run('respond',3),summary:()=>panel(lab,now).adaptive}
}
test('上限转项与未测隔离',()=>{
 const x=learner()
 assert.equal(x.summary().tracks.length,6)
 for(let i=0;i<18;i++){
 const q=x.next()
 assert.equal(q.skill,x.summary().tracks[Math.floor(i/3)].name)
 x.answer(true)
 }
 assert.equal(x.next(),undefined)
 assert.equal(x.summary().tracks.every(t=>t.status.includes('上限')),true)
 assert.deepEqual(x.lab.used,[])
})
test('两错才介入，恢复与隔日使用不同材料',()=>{
 const x=learner()
 x.next();x.answer(true);x.next();x.answer(false)
 assert.equal(x.next().phase,'换材料确认')
 const hint=x.answer(false).explore
 assert.ok(hint.hint)
 assert.deepEqual(x.next(),hint)
 assert.equal(x.answer(true).result.outcome,'提示后答对')
 assert.equal(x.next().phase,'撤掉提示')
 x.answer(true)
 assert.ok(x.summary().tracks[0].due)
 x.wait()
 assert.equal(x.next().phase,'隔日验证')
 assert.equal(x.answer(true).result.outcome,'隔日独立通过')
 assert.equal(new Set(x.lab.adaptive.history.map(e=>e.id)).size,5)
})
test('缺题未知、测验隔离、空答拒绝',()=>{
 const x=learner()
 for(let i=0;i<3;i++){x.next();x.skip()}
 assert.match(x.summary().tracks[0].status,/待定/)
 x.lab.sprint={exam:{}}
 assert.throws(x.next,/交卷/)
})
test('备考周期、目标与全科计划共用，进度按天更新',()=>{
 const lab=fresh()
 grow(lab,{op:'aim',value:2},10)
 grow(lab,{op:'span',value:2},20)
 assert.equal(lab.practice.plan.goal,'冲高分')
 assert.equal(panel(lab,86400020).adaptive.daysLeft,13)
})
test('滚动排程按新练习去重，旧题、重做和未测分开',()=>{
 const lab=fresh(),now=8*86400000
 lab.practice={history:[{id:'l',kind:'listen',at:now},{id:'l',kind:'listen',at:now},{id:'b',kind:'word',at:1},{id:'c',kind:'write',at:now,retry:true}]}
 const a=panel(lab,now).adaptive
 assert.equal(a.full.week[0],'word')
 assert.deepEqual(a.full.coverage,{listen:1,word:0,write:0,translate:0,read:0})
 assert.ok(a.tracks.every(t=>t.status==='未测'))
 assert.ok(!a.trial.week.includes('listen'))
})
test('额外词义帮助单列，不能转成独立表现',()=>{
 const x=learner()
 x.next();x.answer(false);x.next();x.answer(false)
 assert.ok(grow(x.lab,{op:'clarify'},100).explore.gloss)
 assert.equal(x.answer(true).result.outcome,'线索和释义后答对')
 assert.equal(x.next().phase,'撤掉提示')
})
import {report} from './research/zpd-evidence.mjs'
test('隔日分母包含缺测，不泄露备份个人字段',()=>{
 const x=learner()
 x.next();x.answer(false);x.next();x.answer(false);x.answer(true)
 x.next();x.answer(true)
 assert.equal(report(x.lab,101)[0].未到期,1)
 assert.equal(report(x.lab,86400101)[0].到期缺测,1)
 x.wait();x.next();x.answer(true)
 const out=report({students:[{label:'私人备注',body:JSON.stringify(x.lab)}]})
 assert.equal(out[0].隔日通过,1)
 assert.equal(out[0].首次正确,0)
 assert.equal(out[0].线索后成功,1)
 assert.equal(out[0].到期缺测,0)
 assert.ok(!JSON.stringify(out).includes('私人备注'))
})
test('已有两项能力存档扩展为六项，保留记录；长文错题优先于目标关键词',()=>{
 const lab=fresh()
 grow(lab,{op:'explore'},0)
 grow(lab,{op:'respond',value:3},1)
 lab.adaptive.tracks.length=2
 const original=structuredClone(lab.adaptive)
 assert.equal(panel(lab,2).adaptive.tracks.length,6)
 assert.deepEqual(lab.adaptive,original)
 lab.adaptive.schedule={personal:'复习长难句'}
 assert.equal(panel(lab,2).adaptive.next,'读出句子主干')
 lab.sprint={results:[],pair:{route:[{i:2,miss:[6]}]}}
 assert.equal(grow(lab,{op:'explore'},2).explore.skill,'分清作者立场')
 assert.equal(lab.adaptive.history[0].id,original.history[0].id)
})
test('自选计划支持整天、整周、考期与未定；私人目标不改变计分标准',()=>{
 const lab=fresh()
 const submit=(unit,amount,exam)=>grow(lab,{op:'schedule',value:{date:'2027-01-03',time:'15:39',offset:-480,minutes:37,unit,amount,exam,goal:'写作有话说'}},0)
 submit('weeks',11)
 assert.equal(lab.practice.plan.weeks,11)
 assert.equal(lab.adaptive.schedule.at,Date.parse('2027-01-03T07:39Z'))
 submit('days',23)
 assert.equal(lab.adaptive.schedule.days,23)
 assert.equal(lab.practice.plan.goal,'稳步提高')
 submit('exam',0,'2027-03-01')
 assert.equal(lab.adaptive.schedule.days,58)
 assert.throws(()=>submit('exam',0,'2027-01-01'))
 submit('open',0)
 assert.equal(panel(lab,0).adaptive.daysLeft,null)
})
test('六项探测各有独立换题、撤提示与隔日材料',()=>{
 assert.equal(new Set(bank.map(t=>t.text)).size,90)
 for(let i=0;i<6;i++)for(const level of [1,2]){
   const rows=bank.filter(q=>q.skill===i&&q.level===level)
   assert.ok(rows.filter(q=>q.use==='probe').length>=3)
   assert.ok(rows.some(q=>q.use==='delay')&&rows.some(q=>q.use==='transfer'))
   assert.ok(rows.every(q=>q.hint&&q.explain&&new Set(q.options).size===3))
 }
})
test('正确、失误、再正确不能冒充连续两次独立通过',()=>{
 const x=learner()
 for(const right of [true,true,false,true]){x.next();x.answer(right)}
 assert.equal(x.summary().tracks[0].done,false)
 assert.doesNotMatch(x.summary().tracks[0].status,/上限/)
})
test('失约后仍可作答，延期证据不能补入隔日通过率',()=>{
 const x=learner()
 for(const right of [false,false,true,true]){x.next();x.answer(right)}
 x.wait();x.wait()
 assert.equal(x.next().phase,'隔日验证')
 assert.equal(x.answer(true).result.outcome,'延后独立通过')
 const r=report(x.lab)[0]
 assert.equal(r.隔日有效,0)
 assert.equal(r.到期缺测,1)
 assert.equal(r.延期通过,1)
})
test('提示后跳过不能记为已看示范，未作答不能认定弱项',()=>{
 const x=learner()
 x.next();x.answer(false);x.next();x.answer(false);x.skip()
 assert.equal(report(x.lab)[0].看示范,0)
 assert.equal(report(x.lab)[0].无效或重复,1)
 assert.equal(x.summary().tracks[0].done,false)
})
test('六个单项均可补基础，带练不入独立，回放三类学习者各十二次',()=>{
 for(const mode of ['direct','hint','repair'])for(let run=0;run<12;run++){
   const x=learner(),i=run%6
   x.lab.adaptive={history:[],tracks:Array.from({length:i},()=>({done:true}))}
   const answer=ok=>{x.next();return x.answer(ok)}
   if(mode==='direct'){
     answer(true);answer(true);answer(true)
     assert.match(x.summary().tracks[i].status,/上限/)
     x.wait()
     assert.notEqual(x.next()?.skill,x.summary().tracks[i].name)
     continue
   }
   answer(false);answer(false);answer(true)
   if(mode==='repair'){
     answer(false)
     const q=x.next()
     assert.ok(q.guided)
     assert.deepEqual(x.next(),q)
     assert.match(x.answer(run<6).result.outcome,/带练/)
     const row=report(x.lab)[i]
     assert.equal(row.带练,1)
     assert.equal(row.撤架成功,0)
     assert.equal(row.首次正确,0)
   }
   const q=x.next()
   assert.equal(q.phase,'撤掉提示')
   assert.ok(!q.hint&&!q.guided)
   x.answer(true);x.wait()
   assert.equal(x.next().phase,'隔日验证')
   x.answer(true)
   assert.equal(report(x.lab)[i].隔日通过,1)
   if(mode==='repair'){
     assert.match(x.summary().tracks[i].status,/原任务待验证/)
     assert.equal(x.next().skill,x.summary().tracks[i].name)
     assert.equal(x.lab.adaptive.tracks[i].level,1)
     assert.ok(!x.lab.adaptive.history.some(e=>e.id===x.lab.adaptive.current.id))
   }
   assert.equal(new Set(x.lab.adaptive.history.map(e=>e.id)).size,x.lab.adaptive.history.length)
 }
})
