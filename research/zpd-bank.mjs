import {papers} from '../lab.js'
import {approved} from '../standards.js'
import {questionType} from '../flow.js'
const pool=papers.filter(approved)
console.log('审核通过篇数',pool.length)
for(const [i,name] of ['语境词义','句子结构','转折与立场','细节定位','推断边界'].entries()){
  const hits=pool.map(p=>p.qs.filter(x=>questionType(x.q)===i).length)
  console.log(name,hits.reduce((a,b)=>a+b,0),'题',hits.filter(Boolean).length,'篇')
}
