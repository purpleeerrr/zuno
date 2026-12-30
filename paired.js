import {pairs} from './paired-bank.js'
const day=86400000, slot=30000, limit=90000
const arms=['adaptive','fixed']
const check=x=>{if(!x)throw Error('当前步骤已更改，请重新进入对照练习')}
function shuffled(values,random){
  const out=[...values]
  for(let i=out.length-1;i>0;i--){
    const k=Math.floor(random()*(i+1))
    ;[out[k],out[i]]=[out[i],out[k]]
  }
  return out
}
// Assignment is frozen before any responses. Randomize side within each pair,
// the order of teaching blocks, and option positions independently.
function assign(start,random){
  const first=random()<.5?0:1
  return {version:1,start,index:0,phase:'wait',due:start+day,
    rounds:pairs.map((rows,i)=>{
      const adaptive=[0,2].map(k=>k+Math.floor(random()*2))
      const fixed=[0,1,2,3].filter(k=>!adaptive.includes(k))
      const coin=shuffled([0,1],random)
      return {adaptive:coin.map(j=>adaptive[j]),fixed:coin.map(j=>fixed[j]),
        order:(first+i)%2?[...arms].reverse():[...arms],
        probe:shuffled([0,1,2,3],random),delay:shuffled([0,1,2,3],random),
        offsets:Array.from({length:8},()=>Math.floor(random()*3)),initial:{},tests:{},lessons:[]}
    })}
}
export function pairedStats(s,cutoff=Date.now()){
  const stats=Object.fromEntries(arms.map(k=>[k,{planned:10,due:0,valid:0,right:0,seen:0,timeout:0,ms:0,interrupted:0}]))
  let matched=0
  for(const r of s.rounds){
    const expired=r.lessons.length===2&&r.lessons[1].ended+2*day<=cutoff
    const closed=!!r.closed||expired
    const equal=r.lessons.length===2&&r.lessons.every(l=>l.ms===slot&&!l.interrupted)
    if(equal&&closed)matched++
    for(const arm of arms){
      const a=stats[arm],lesson=r.lessons.find(l=>l.arm===arm)
      a.ms+=lesson?.ms||0
      if(lesson?.interrupted)a.interrupted++
      if(!closed)continue
      for(const id of r[arm]){
        a.due++
        const response=r.tests[id]
        if(!response)continue
        if(response.status==='seen'){a.seen++;continue}
        if(response.status==='timeout'){a.timeout++;continue}
        if(!equal||r.initial[id]?.status==='seen'||response.status!=='valid')continue
        a.valid++
        if(response.ok)a.right++
      }
    }
  }
  for(const a of Object.values(stats))a.missing=a.due-a.valid
  const {adaptive:a,fixed:f}=stats
  return {...stats,matched,conservative:a.due&&f.due?a.right/a.due-f.right/f.due:null,difference:a.valid&&f.valid?a.right/a.valid-f.right/f.valid:null}
}
function baseline(lab){
  const z=lab.sprint
  if(z?.pair?.pre)return z.pair.pre
  const last=z?.results?.at(-1)
  if(!z?.needHard&&last?.ceiling)return last.pre
}
export function pairedSummary(lab,now){
  const s=lab.paired
  if(!s)return {available:!!baseline(lab)}
  return {available:true,phase:s.phase,ready:s.phase!=='done'&&(!s.due||s.due<=now),due:s.due,
    day:Math.min(7,s.index+2+(s.phase==='delay'||s.phase==='rest'?1:0))}
}
function beginQuestion(s,phase,now){
  s.phase=phase
  s.shown=now
  delete s.due
}
function finishRound(s,r,now){
  r.closed=now
  s.index++
  delete s.due
  if(s.index===pairs.length){s.phase='done';s.finished=now}
  else beginQuestion(s,'probe',now)
}
function lessonEnd(s,r,now,hidden){
  const l=r.lessons.at(-1)
  l.ended=now
  l.ms=Math.max(0,Math.min(slot,now-l.at))
  l.interrupted=hidden||l.ms<slot||now>l.at+slot+5000||l.at-r.lessons[0].at>10*60000
  if(r.lessons.length===1)s.phase='between'
  else {s.phase='rest';s.due=now+day}
}
export function paired(lab,op,value,now=Date.now(),random=Math.random){
  check(!lab.sprint?.exam)
  if(op==='joinPair'){
    const pre=baseline(lab)
    check(!lab.paired&&pre)
    lab.paired=assign(pre.finishedAt,random)
    lab.paired.enrolled=now
    lab.paired.baseline=pre.finishedAt
    lab.paired.ceiling=!lab.sprint?.pair?.pre
  }
  const s=lab.paired
  if(!s){check(op==='pairView');return {pilot:{phase:'intro',available:!!baseline(lab)}}}
  let r=s.rounds[s.index]
  if((s.phase==='rest'||s.phase==='wait')&&now>=s.due){
    check(op==='pairView'||op==='joinPair')
    // Preserve the planned denominator if a whole day is missed.
    if(s.phase==='rest' && now>=s.due+day){
      r.absent=true
      finishRound(s,r,now)
    }else{
      if(s.phase==='rest')s.delayUntil=s.due+day
      beginQuestion(s,s.phase==='rest'?'delay':'probe',now)
    }
    r=s.rounds[s.index]
  }
  if(s.phase==='delay'&&now>=s.delayUntil){
    r.absent=true
    finishRound(s,r,now)
    r=s.rounds[s.index]
    op='pairView'
  }
  if(s.phase==='lesson'){
    const end=r.lessons.at(-1).at+slot
    if(op==='pairHidden'||now>=end)lessonEnd(s,r,now,op==='pairHidden'&&now<end)
    else check(op==='pairView')
  }else if(op==='pairTeach'){
    check(['between','ready'].includes(s.phase))
    const arm=r.order[r.lessons.length]
    const id=r.chosen[arm]
    r.lessons.push({arm,id,at:now})
    s.phase='lesson'
  }else if(op==='pairAnswer'||op==='pairTimeout'){
    check(['probe','delay'].includes(s.phase))
    const initial=s.phase==='probe'
    const res=initial?r.initial:r.tests
    const n=Object.keys(res).length
    const id=r[s.phase][n]
    const expired=now>=s.shown+limit
    check(expired||(op==='pairAnswer'&&Number.isInteger(value)&&value>=0&&value<=4))
    const key=r.offsets[id+(initial?0:4)]
    const status=expired?'timeout':value===3?'seen':value===4?'unsure':'valid'
    const event={at:now,shown:s.shown,status,ok:status==='valid'&&value===key}
    if(initial&&!s.retry&&status==='valid'&&!event.ok){
      s.retry=event
    }else{
      res[id]=s.retry?{...s.retry,help:event,status:status==='seen'?'seen':s.retry.status}:event
      delete s.retry
      s.shown=now
      if(n===3){
        if(initial){
          const priority=i=>r.initial[i].help?.ok?0:r.initial[i].help?1:r.initial[i].ok?2:3
          r.chosen={adaptive:[...r.adaptive].sort((a,b)=>priority(a)-priority(b))[0],fixed:r.fixed[0]}
          s.phase='ready'
        }else finishRound(s,r,now)
      }
    }
  }else check(['pairView','joinPair'].includes(op))
  const dto={phase:s.phase,...pairedSummary(lab,now),now}
  r=s.rounds[s.index]
  if(s.phase==='done')dto.stats=pairedStats(s,now)
  if(s.phase==='lesson'){
    const l=r.lessons.at(-1)
    dto.end=l.at+slot
    dto.teaching=pairs[s.index][l.id][3]
    dto.number=r.lessons.length
  }
  if(['probe','delay'].includes(s.phase)){
    const initial=s.phase==='probe'
    const n=Object.keys(initial?r.initial:r.tests).length
    const id=r[s.phase][n],row=pairs[s.index][id]
    const [text,q,...opts]=row[initial?1:4].split('|')
    opts.splice(r.offsets[id+(initial?0:4)],0,opts.shift())
    Object.assign(dto,{text,q,opts,hint:s.retry?row[2]:undefined,number:n+1,end:s.shown+limit})
  }
  return {pilot:dto}
}
// Unlock only the same assessment pair, never change the mastery ledger.
export function pairedRetest(lab){
  const s=lab.paired,pre=lab.sprint?.pair?.pre
  return !!(s?.finished && pre && pre.finishedAt===s.baseline &&
    s.finished>=s.baseline+6*day && pairedStats(s).matched>0)
}
