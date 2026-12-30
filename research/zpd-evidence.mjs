// Read-only. No names, user IDs, answers, free text or timestamps in output.
import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {bank,skills} from '../adaptive-bank.js'
const day=86400000
const items=new Map(bank.map(q=>[q.id,q]))
export function report(snapshot,now=Date.now()){
  const labs=snapshot.students?snapshot.students.map(s=>JSON.parse(s.body)):[snapshot]
  const cutoff=snapshot.exportedAt?Date.parse(snapshot.exportedAt):now
  if(!Number.isFinite(cutoff))throw Error('缺少有效统计截止时间')
  return skills.map((能力,i)=>{
    const row={能力,有记录人数:0,独立初答:0,首次正确:0,线索后成功:0,加释义后成功:0,看示范:0,带练:0,带练答对:0,撤架尝试:0,撤架成功:0,到期:0,未到期:0,到期缺测:0,隔日有效:0,隔日通过:0,延期有效:0,延期通过:0,无效或重复:0}
    for(const lab of labs){
      const history=(lab.adaptive?.history||[]).filter(e=>items.get(e.id)?.skill===i&&e.at<=cutoff)
      if(history.length)row.有记录人数++
      const used=new Set(), pending=[]
      for(const e of history){
        const q=items.get(e.id), a=e.attempts?.[0]?.value
        const invalid=used.has(e.id)||![0,1,2].includes(a)||!q.options.includes(e.opts?.[a])
        used.add(e.id)
        if(invalid){row.无效或重复++;continue}
        const right=e.opts[a]===q.key
        if(q.use==='guided'){
          row.带练++
          if(right)row.带练答对++
        }else if(q.use==='probe'){
          row.独立初答++
          if(right)row.首次正确++
          if(e.hint){
            if(![0,1,2].includes(e.attempts.at(-1).value)){row.无效或重复++;continue}
            if(e.opts[e.attempts.at(-1).value]===q.key)row[e.gloss?'加释义后成功':'线索后成功']++
            else row.看示范++
          }
        }else if(q.use==='transfer' && !e.hint && !e.gloss && e.attempts.length===1){
          row.撤架尝试++
          if(right){
            row.撤架成功++
            if(e.at+day<=cutoff){row.到期++;pending.push({level:q.level,due:e.at+day})}
            else row.未到期++
          }
        }else if(q.use==='delay'&&!e.hint&&!e.gloss&&e.attempts.length===1){
          const n=pending.findIndex(p=>p.level===q.level&&p.due<=e.shown)
          if(n<0){row.无效或重复++;continue}
          if(e.at>=pending[n].due+day){
            row.延期有效++
            if(right)row.延期通过++
            // Keep the original 24–48 hour window missing.
            continue
          }
          pending.splice(n,1)
          row.隔日有效++
          if(right)row.隔日通过++
        }else row.无效或重复++
      }
      row.到期缺测+=pending.length
    }
    return row
  })
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('需要本地存档或 D1 备份文件')
  console.log(JSON.stringify(report(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2))
}
