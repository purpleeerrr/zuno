// Dates use the learner's local calendar. A delay still requires 24 actual hours.
export const isoDay=t=>{
  const v=new Date(t)
  return new Date(+v-v.getTimezoneOffset()*60000).toISOString().slice(0,10)
}
const days=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/86400000)
const titles={listen:'原声听力',word:'语境词汇',translate:'段落翻译',write:'写作表达',read:'仔细阅读',match:'长篇匹配',bank:'选词填空'}
const cost={listen:4,word:1,translate:5,write:5,read:9,match:12,bank:5}
const preference={listen:/听力|听懂|精听/,word:/词汇|单词/,translate:/翻译/,write:/写作|作文/,read:/阅读/,match:/匹配/,bank:/选词/}
const task=(name,link,label)=>({name,link,label:label||'开始'+name})
const subject=(k,minutes)=>{
  const title=minutes<30&&k==='translate'?'翻译首句':minutes<30&&k==='write'?'写作提纲':titles[k]
  return task(title,'/review.html#'+k)
}
const review=task('本周回顾','/review.html#records','查看本周记录')
function subjects(a,form,full,start){
  const pool=Object.keys(titles).filter(k=>(full||['word','translate','write'].includes(k))&&cost[k]<=form.minutes)
  const counts=Object.fromEntries(pool.map(k=>[k,0]))
  const seen=new Set()
  for(const item of a.practice.recent){
    if(!pool.includes(item.kind)||seen.has(item.id)||item.at<start)continue
    counts[item.kind]++
    seen.add(item.id)
  }
  const preferred=pool.find(k=>preference[k].test(form.goal))
  // The same queue drives future suggestions and today's real launch. Moving
  // the clock alone must not consume a task the learner hasn't done.
  return ()=>{
    const k=[...pool].sort((l,r)=>counts[l]-counts[r]||
      Number(r===preferred)-Number(l===preferred))[0]
    counts[k]++
    return subject(k,form.minutes)
  }
}
export function agenda(p,form,full){
  const a=p.adaptive
  const today=isoDay(p.now)
  const start=new Date(form.date+'T00:00')
  const elapsed=Math.max(0,days(form.date,today))
  const span=form.unit==='exam'?days(form.date,form.exam)+1:
    form.unit==='open'?Infinity:form.amount*(form.unit==='weeks'?7:1)
  const first=new Date(start)
  first.setDate(first.getDate()+elapsed)
  const due=a.tracks.filter(t=>t.due).sort((x,y)=>x.due-y.due)
  const incomplete=a.tracks.find(t=>t.name===a.next&&t.started&&!t.done&&!t.due)
  const evidence=a.tracks.flatMap(t=>t.evidence)
  const latest=evidence.length?Math.max(...evidence.map(e=>e[2])):0
  const take=subjects(a,form,full,+start)
  const rows=[]
  const finishedToday=a.practice.last && isoDay(a.practice.last)===today
  let pilot=p.pilot?.phase&&p.pilot.phase!=='done'?p.pilot:null
  let needTest=!p.active&&!p.ceiling&&p.post==null&&form.minutes>=15
  let nextProbe=!!a.next && !due.some(t=>t.name===a.next)
  const max=Math.min(7,span-elapsed)
  const daily=!form.weekdays||form.weekdays.length===7
  let firstStudy=true
  for(let i=0;i<max;i++){
    const stamp=new Date(first)
    stamp.setDate(first.getDate()+i)
    const date=isoDay(stamp)
    const when=+new Date(date+'T'+form.time)
    const day=elapsed+i
    const current=i===0
    const rest=form.weekdays && !form.weekdays.includes(stamp.getDay())
    let entry
    if(day===span-1&&form.unit==='exam'){
      entry=task('考试日','/review.html#records','查看备考记录')
    }else if(current&&a.resume){
      entry=task('继续作答','/grow.html#explore','继续作答')
      nextProbe=false
      const index=due.findIndex(t=>t.name===a.next)
      if(index>=0)due.splice(index,1)
    }else if(current&&a.practice.active){
      const {kind,result}=a.practice.active
      const name=(result?'查看反馈':'继续')+' · '+titles[kind]
      entry=task(name,'/review.html#task',name)
    }else if(pilot&&(pilot.ready||pilot.due<=when)){
      const ready=pilot.ready||pilot.due<=p.now
      if(!current||ready){
        entry=task('七日对照',ready?'/grow.html#pilot':'','继续七日对照')
        pilot=null
      }
    }
    if(!entry&&due[0]&&due[0].due<=(current?p.now:when)){
      const t=due.shift()
      entry=task('隔日验证',t.due<=p.now?'/grow.html#explore':'','验证 · '+t.name)
    }
    if(!entry&&current&&a.practice.paused){
      const name='继续 · '+titles[a.practice.paused]
      entry=task(name,'/review.html#'+a.practice.paused,name)
    }
    if(!entry&&rest){
      rows.push({date,name:'休息',link:'',label:'查看学习记录'})
      continue
    }
    if(!entry&&firstStudy&&nextProbe&&(!a.count||incomplete)){
      entry=task(a.count?a.next:'动态测评','/grow.html#explore')
      nextProbe=false
    }
    if(!entry&&current&&finishedToday){
      entry=task('今日练习完成','/review.html#records','查看今日记录')
    }
    if(!entry&&day===span-1&&span>1&&!p.canPost)entry=review
    if(!entry&&p.canPost&&p.day+i>=7&&form.minutes>=p.limit&&(day%7===6||day===span-1))entry=task('换卷复测','#retest')
    if(!entry&&daily&&day%7===6)entry=review
    if(!entry&&needTest&&day>=2&&(!latest||isoDay(latest)!==date)){
      entry=task(p.hard?'进阶长文':'长文前测','#timed-reading','选择测验时限')
      needTest=false
    }
    if(!entry&&nextProbe&&latest&&days(isoDay(latest),date)>=7){
      entry=task('动态测评','/grow.html#explore')
      nextProbe=false
    }
    if(!entry)entry=take()
    firstStudy=false
    rows.push({...entry,date})
  }
  const primary=rows[0]?.name==='休息'
    ?task('休息','/review.html#records','今天休息，查看学习记录'):rows[0]
  return {rows,span,elapsed,primary:primary||task('本期已结束','/review.html#records','回顾学习记录')}
}
