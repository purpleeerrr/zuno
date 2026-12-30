import fs from 'node:fs'
import {pathToFileURL} from 'node:url'
import {pairedStats} from '../paired.js'
const day=86400000
function reading(lab,now){
  const s=lab.paired
  if(!s.finished||s.finished>now||s.ceiling)return null
  const pair=lab.sprint?.results?.find(x=>x.pre?.finishedAt===s.baseline&&x.post?.finishedAt>=s.finished)
  if(!pair)return null
  const {pre,post}=pair
  if(post.finishedAt>Math.min(now,s.baseline+7*day)||pre.score>=8||pre.hard!==post.hard||
     !pre.minutes||pre.minutes!==post.minutes)return null
  for(const t of [pre,post]){
    const n=Array.from({length:10},(_,k)=>t.answers?.[k]).filter(v=>[0,1,2,3].includes(v)).length
    if(t.ids?.length!==2||n<8||!Number.isInteger(t.score)||t.score<0||t.score>n)return null
  }
  if(new Set([...pre.ids,...post.ids]).size!==4)return null
  return {前测:pre.score,后测:post.score,达标:post.score>=8&&post.score-pre.score>=2}
}
function audit(lab,now){
  const s=lab.paired, stats=pairedStats(s,now)
  const why=[]
  const changes=s.rounds.filter(r=>{
    const [first,second]=r.adaptive
    const a=r.initial[first],b=r.initial[second]
    return r.chosen?.adaptive===second&&r.chosen?.fixed===r.fixed[0]&&
      b?.help?.status==='valid'&&b.help.ok&&!a?.help?.ok
  }).length
  if(s.phase!=='done'||!s.finished||s.finished>now||s.finished<s.baseline+6*day||
      s.finished>s.baseline+10*day||s.rounds.length!==5)why.push('五轮未按期完成')
  if(stats.matched!==5)why.push('等时轮次不足')
  if(stats.adaptive.valid<8||stats.fixed.valid<8)why.push('隔日有效题不足')
  if(!changes)why.push('未观察到线索后成功带来的改道')
  return {待核对:why,改道轮数:changes,等时轮数:stats.matched,按帮助反应:stats.adaptive,
    固定顺序:stats.fixed,有效差:stats.difference,缺测计错差:stats.conservative,
    量程上限:!!s.ceiling,长文:reading(lab,now)}
}
// Read-only. Group counts and within-person contrasts; no account identifiers.
export function summarize(snapshot,cutoff=Date.now()){
  const labs=snapshot.students?snapshot.students.map(s=>JSON.parse(s.body)):[snapshot]
  const now=snapshot.exportedAt?Date.parse(snapshot.exportedAt):cutoff
  if(!Number.isFinite(now))throw Error('统计截止时间无效')
  const enrolled=labs.filter(l=>l.paired?.version===1)
  const complete=enrolled.filter(l=>l.paired.finished&&l.paired.finished<=now)
  const rows=complete.map(l=>pairedStats(l.paired,now))
  const eligible=rows.filter(r=>r.difference!=null)
  const all=enrolled.map(l=>pairedStats(l.paired,now))
  const mean=k=>eligible.length?eligible.reduce((sum,r)=>sum+r[k],0)/eligible.length:null
  const totals=arm=>Object.fromEntries(['planned','due','valid','right','missing','seen','timeout','interrupted','ms'].map(k=>[k,all.reduce((sum,r)=>sum+r[arm][k],0)]))
  const records=enrolled.map(l=>audit(l,now))
  const comparable=records.map(r=>r.长文).filter(Boolean)
  const gaps=[]
  if(records.length!==2)gaps.push('须核对锁定的两份试用档')
  if(records.some(r=>r.待核对.length))gaps.push('存在未满足质量门槛的记录')
  if(!comparable.length)gaps.push('缺少合格的七日配对长文')
  const starts=enrolled.map(l=>l.paired.enrolled)
  if(starts.length===2&&(!starts.every(Number.isFinite)||new Set(starts).size!==2||Math.abs(starts[0]-starts[1])>7*day))
    gaps.push('核对重复档或入组间隔')
  const d=mean('difference'),c=mean('conservative')
  const direction=gaps.length?'证据不足':d>1e-10&&c>1e-10?'方向支持':d< -1e-10&&c< -1e-10?'反向':'无明确优势'
  return {入组:enrolled.length,完成:complete.length,可计算组内差:eligible.length,
    按帮助反应:totals('adaptive'),固定顺序:totals('fixed'),
    平均组内差:mean('difference'),缺测按未通过的平均组内差:mean('conservative'),
    同限时不同篇前后测:comparable.length,达到预设变化:comparable.filter(r=>r.达标).length,
    首轮核查:{记录:records,缺口:gaps,记录方向:direction,人工核验:'须另核真人、同意、版本、名单、计时和首访观察'}}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('需提供本地档案或 D1 备份路径')
  console.log(JSON.stringify(summarize(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2))
}
