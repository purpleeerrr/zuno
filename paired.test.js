import test from 'node:test'
import assert from 'node:assert/strict'
import {paired,pairedStats} from './paired.js'
import {pairs} from './paired-bank.js'
import {fresh,papers} from './lab.js'
import {sprint} from './sprint.js'
import {grow,panel} from './growth.js'
const day=86400000
function trial(seed=.2,shift=0){
  let time=1000+shift
  const lab=fresh()
  const exam=sprint(lab,{op:'start',minutes:15},time).exam
  let n=0
  for(const part of exam.parts){
    for(const item of papers.find(p=>p.txt===part.txt).qs)
      sprint(lab,{op:'mark',k:n++,value:(item.key+1)%4},time)
  }
  sprint(lab,{op:'submit'},time)
  const run=(op='pairView',value)=>paired(lab,op,value,time,()=>seed).pilot
  const wait=t=>time+=t
  run('joinPair')
  wait(day)
  const pick=(ok=true)=>{
    const q=run(),r=lab.paired.rounds[lab.paired.index]
    const key=pairs[lab.paired.index].find(row=>row[q.phase==='delay'?4:1].startsWith(q.text+'|'))[q.phase==='delay'?4:1].split('|')[2]
    return run('pairAnswer',q.opts.findIndex(x=>(x===key)===ok))
  }
  return {run,pick,lab,wait,now:()=>time}
}
test('原创材料隔离与试验加入门槛',()=>{
 const all=pairs.flat()
 assert.equal(all.length,20)
 assert.equal(new Set(all.flatMap(x=>[x[1],x[4]].map(y=>y.split('|')[0]))).size,40)
 for(const row of all)for(const k of [1,4])assert.equal(row[k].split('|').length,5)
 assert.throws(()=>grow(fresh(),{op:'joinPair'}))
})
test('五轮随机配对，顺序交替，隔日覆盖未教学项，前后测隔离',()=>{
 for(const seed of [.1,.8]){
  const {lab,run,wait,pick,now}=trial(seed)
  const before=structuredClone(lab.used)
  for(let i=0;i<5;i++){
    const r=lab.paired.rounds[i]
    assert.equal(run().day,i+2)
    assert.equal(new Set([...r.fixed,...r.adaptive]).size,4)
    if(i)assert.notEqual(r.order[0],lab.paired.rounds[i-1].order[0])
    for(const id of r.probe){
      if(id===r.adaptive[1]||id===r.fixed[1]){
        assert.ok(pick(false).hint)
        assert.ok(run().hint)
      }
      pick()
    }
    assert.equal(r.chosen.adaptive,r.adaptive[1])
    assert.equal(r.chosen.fixed,r.fixed[0])
    for(let k=0;k<2;k++){
      assert.equal(run('pairTeach').phase,'lesson')
      wait(30000);run()
    }
    wait(day-1)
    assert.equal(run().phase,'rest')
    wait(1)
    for(const id of r.delay){
      assert.equal(run().phase,'delay')
      assert.ok(!run().hint)
      pick(r.adaptive.includes(id))
    }
  }
  const out=run().stats
  assert.equal(out.matched,5)
  assert.equal(out.adaptive.ms,150000)
  assert.equal(out.fixed.valid,10)
  assert.equal(out.adaptive.right,10)
  assert.equal(out.fixed.right,0)
  assert.equal(out.difference,1)
  assert.deepEqual(before,lab.used)
  assert.equal(panel(lab,now()).pilot.phase,'done')
  assert.ok(panel(lab,now()).canPost)
  assert.equal(sprint(lab,{op:'start'},now()).exam.parts.length,2)
 }
})
test('中断、跳过、过期与缺席保留分母',()=>{
 const {lab,run,wait,pick}=trial()
 for(let i=0;i<4;i++)pick()
 run('pairTeach');wait(1000);run('pairHidden')
 run('pairTeach');wait(30000);run()
 wait(day)
 run();wait(91000);run('pairTimeout')
 run('pairAnswer',3);run('pairAnswer',4);pick()
 const s=pairedStats(lab.paired)
 assert.equal(s.matched,0)
 assert.equal(s.adaptive.missing+s.fixed.missing,4)
 assert.equal(s.adaptive.timeout+s.fixed.timeout,1)
 assert.equal(s.difference,null)
 for(let i=0;i<4;i++)pick()
 for(let i=0;i<2;i++){run('pairTeach');wait(30000);run()}
 wait(day*2);run()
 assert.equal(pairedStats(lab.paired).adaptive.missing,4)
})
import {summarize} from './research/paired-report.mjs'
test('未返场到期缺测，空报告无伪造的零效应',()=>{
 const {lab,run,wait,pick,now}=trial()
 for(let i=0;i<4;i++)pick()
 for(let i=0;i<2;i++){run('pairTeach');wait(30000);run()}
 wait(day*2)
 const out=summarize({students:[{body:JSON.stringify(lab),label:'隐私'}]},now())
 assert.equal(out.固定顺序.missing,2)
 assert.equal(out.完成,0)
 assert.equal(out.平均组内差,null)
 assert.ok(!JSON.stringify(out).includes('隐私'))
})
test('连续满分仍可参加，保留测量上限且不伪造配对复测',()=>{
 const lab=fresh()
 for(let i=0;i<2;i++){
   const exam=sprint(lab,{op:'start',minutes:15},10+i).exam
   let k=0
   for(const part of exam.parts)
     for(const q of papers.find(p=>p.txt===part.txt).qs)
       sprint(lab,{op:'mark',k:k++,value:q.key},10+i)
   sprint(lab,{op:'submit'},10+i)
 }
 assert.equal(panel(lab,12).pilot.available,true)
 assert.equal(grow(lab,{op:'joinPair'},12).pilot.phase,'wait')
 assert.ok(lab.paired.ceiling)
 assert.equal(panel(lab,12).canPost,false)
})
test('七日结项严格检查改道、独立样本、截止时间和长文，允许反向结果',()=>{
 const example=(seed,shift,change=true)=>{
   const {lab,run,wait,pick,now}=trial(seed,shift)
   for(const r of lab.paired.rounds){
     run()
     for(const id of r.probe){
       if(change&&id===r.adaptive[1])pick(false)
       pick()
     }
     for(let k=0;k<2;k++){run('pairTeach');wait(30000);run()}
     wait(day);run()
     for(const id of r.delay)pick(r.fixed.includes(id))
   }
   const exam=sprint(lab,{op:'start'},now()).exam
   let n=0
   for(const part of exam.parts)
     for(const item of papers.find(p=>p.txt===part.txt).qs)
       sprint(lab,{op:'mark',k:n++,value:item.key},now())
   sprint(lab,{op:'submit'},now())
   return lab
 }
 const a=example(.1,0),b=example(.8,1)
 const read=(...labs)=>summarize({students:labs.map(l=>({body:JSON.stringify(l)}))}).首轮核查
 assert.equal(read(a,a).记录方向,'证据不足')
 assert.equal(read(a,b).记录方向,'反向')
 assert.equal(read(a,b).记录[0].长文.达标,true)
 assert.equal(read(a,example(.8,2,false)).记录方向,'证据不足')
 for(const lab of [a,b])lab.sprint.results.at(-1).post.finishedAt+=day
 assert.equal(read(a,b).记录方向,'证据不足')
})
