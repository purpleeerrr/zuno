// Offline prototype. Input is chronological, reviewed evidence for one skill.
// A band is an ordered task demand within this skill only.
export function decide(history, bank, now, budget=6) {
  const last=history.at(-1)
  const seen=new Set(history.flatMap(e=>[e.article,e.family].map((x,i)=>i+':'+x)))
  function draw(role,band,why) {
    if (!budget || budget<0) return {action:'pause',why}
    const item=bank.find(t=>t.reviewed && !t.reserved && t.role===role &&
      t.band===band && t.article && t.family &&
      !seen.has('0:'+t.article) && !seen.has('1:'+t.family))
    return item ? {action:role,id:item.id,band,why} : {action:'unknown',band,why:'缺少独立材料'}
  }
  if(!last) return draw('probe',1,'从基础任务开始')
  const {band:b,result:r,role}=last
  if(['timeout','guess','familiar','skip'].includes(r))
    return draw(role,b,'替换无效样本，保留原验证目的')
  if(r==='demo') return {action:'teach',why:'示范不计通过，拆解前置能力'}
  if(r==='helped') return draw('transfer',b,'撤提示换情境')
  if(r==='correct'){
    if(role==='transfer') return now-last.at<86400000 ?
      {action:'switch',due:last.at+86400000,why:'当天迁移，换能力'} :
      draw('delay',b,'隔日先验证再教学')
    if(role==='delay') return {action:'maintain',why:'本次隔日独立通过'}
    if(b<3) return draw('probe',b+1,'提高一项任务要求')
    const prior=history.filter(e=>e.role==='probe' && e.band===b && e.result==='correct')
    return new Set(prior.map(e=>e.family)).size>=2 ?
      {action:'switch',why:'当前材料上限，转未测能力'} : draw('probe',b,'换结构确认上限')
  }
  if(r!=='wrong') throw Error('未知证据')
  if(role!=='probe') return {action:'diagnose',why:'迁移未通过，检查前置能力'}
  const valid=history.slice(0,-1).findLast(e=>e.band===b && e.role==='probe' &&
    ['wrong','correct','helped','demo'].includes(e.result))
  if(valid?.result==='wrong' && valid.family!==last.family && valid.article!==last.article)
    return {action:'mediate',why:'两份独立材料失误，探测最少帮助'}
  return draw('probe',b,'同要求异结构复核')
}
