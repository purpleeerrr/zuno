import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from './lab.js'
import {grow,panel} from './growth.js'
import {agenda,isoDay} from './public/agenda.js'
import {bank} from './adaptive-bank.js'
const day=86400000
const now=+new Date('2027-02-27T18:30')
const form={date:isoDay(now),time:'18:30',minutes:17,amount:6,unit:'weeks',goal:'准备翻译'}
function profile(){
 const lab=fresh()
 const run=(op,value,when=now)=>grow(lab,{op,value},when)
 run('schedule',{...form,offset:new Date(now).getTimezoneOffset()})
 const reply=ok=>{
   const q=run('explore').explore
   const key=bank.find(b=>b.text===q.text).key
   return run('respond',q.opts.findIndex(o=>(o===key)===ok))
 }
 return {lab,run,reply,plan:(t=now,changes={},full=true)=>agenda(panel(lab,t),{...form,...changes},full)}
}
test('按原时段赴约，跨月第一项与预告一致，不因错过一天跳过待练科目',()=>{
 const {plan,reply}=profile()
 const days=plan().rows
 assert.equal(days[0].name,'动态测评')
 assert.equal(days[1].name,'翻译首句')
 for(let i=0;i<3;i++)reply(true)
 assert.equal(plan(now+day).primary.link,days[1].link)
 assert.equal(plan(now+2*day).primary.name,'长文前测')
 assert.equal(plan(now+3*day,{minutes:8}).primary.link,days[1].link)
 assert.equal(plan(now+day,{minutes:3}).primary.name,'语境词汇')
 assert.equal(plan(now+day,{minutes:37}).primary.name,'段落翻译')
})
test('隔日新题需满 24 小时，提前进入不可偷看；错过仍可验证',()=>{
 const {reply,run,plan}=profile()
 reply(false);reply(false);reply(true);reply(true)
 const promised=plan().rows[1]
 assert.equal(promised.name,'隔日验证')
 assert.equal(promised.link,'')
 assert.notEqual(plan(now+day-1).primary.name,'隔日验证')
 assert.equal(plan(now+day).primary.name,'隔日验证')
 assert.equal(plan(now+4*day).primary.name,'隔日验证')
 assert.equal(run('explore',null,now+4*day).explore.phase,'隔日验证')
})
test('保留进行中任务及已提交反馈，练习量不改写掌握结论',()=>{
 const {lab,plan}=profile()
 lab.practice.task={kind:'write',id:'write/abc'}
 assert.equal(plan().primary.name,'继续 · 写作表达')
 lab.practice.task.result={draft:'sample'}
 assert.equal(plan().primary.name,'查看反馈 · 写作表达')
 assert.ok(panel(lab,now).adaptive.tracks.every(t=>t.status==='未测'))
})
test('考期与精确天数限制计划，不把本机独有题材排入试用版',()=>{
 const {plan}=profile()
 const short={unit:'exam',exam:isoDay(now+2*day)}
 assert.equal(plan(now,short).rows.at(-1).name,'考试日')
 assert.equal(plan(now+3*day,short).rows.length,0)
 assert.ok(!plan(now,{},false).rows.some(r=>/听力|匹配|填空/.test(r.name)))
 assert.equal(plan(now,{amount:1,unit:'days'}).rows.length,1)
})
test('仅周一学习，周末休息，仍可完成到期验证',()=>{
 const {plan,reply,lab,run}=profile()
 const monday={weekdays:[1]}
 const week=plan(now,monday)
 assert.equal(week.rows[0].name,'休息')
 assert.equal(week.rows[2].name,'动态测评')
 assert.equal(week.rows.filter(r=>r.name==='休息').length,6)
 run('schedule',{...form,...monday,offset:0})
 assert.deepEqual(panel(lab,now).adaptive.schedule.weekdays,[1])
 for(const weekdays of [[],[1,1],[7],['1']])assert.throws(()=>run('schedule',{...form,weekdays,offset:0}))
 reply(false);reply(false);reply(true);reply(true)
 assert.equal(plan(now+day,monday).primary.name,'隔日验证')
})
