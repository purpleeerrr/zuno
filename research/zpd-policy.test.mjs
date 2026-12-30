import test from 'node:test'
import assert from 'node:assert/strict'
import {decide} from './zpd-policy.mjs'
const event=(result,i=1,band=2,role='probe')=>({article:'a'+i,family:'f'+i,band,result,role,at:0})
const bank=['probe','transfer','delay'].flatMap(role=>[1,2,3].map(b=>({...event(null,9,b,role),reviewed:true,id:role+b})))
const run=(h,t=0)=>decide(h,bank,t)
const w=event('wrong'), c=event('correct'), tr=event('correct',3,2,'transfer')
test('初测、升阶、上限转项',()=>{
 assert.equal(run([]).band,1)
 assert.equal(run([c]).band,3)
 assert.equal(run([event('correct',1,3),event('correct',2,3)]).action,'switch')
})
test('同为零分，超时和重复失误分流',()=>{
 assert.equal(run([w,event('timeout',2)]).action,'probe')
 assert.equal(run([w,event('wrong',2)]).action,'mediate')
 assert.equal(run([w,w]).action,'probe')
})
test('提示和示范不同，撤提示后隔日再验',()=>{
 assert.equal(run([event('demo')]).action,'teach')
 assert.equal(run([event('helped')]).action,'transfer')
 assert.equal(run([tr]).action,'switch')
 assert.equal(run([tr],86400000).action,'delay')
 assert.equal(run([event('wrong',4,2,'delay')]).action,'diagnose')
})
test('拒绝保留卷、同模板、同篇和未审核题，时间不足暂停',()=>{
 const t=bank[1]
 assert.equal(decide([w],[{...t,reserved:true},{...t,family:w.family},{...t,article:w.article},{...t,reviewed:false}],0).action,'unknown')
 assert.equal(decide([w],bank,0,0).action,'pause')
})
