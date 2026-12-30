import {bank,skills,gloss} from './adaptive-bank.js'
const day=86400000
const blank=()=>({level:1,use:'probe',status:'未测'})
function state(lab){
  const s=lab.adaptive||{history:[],tracks:[]}
  return {...s,tracks:skills.map((_,i)=>{
    const t=s.tracks[i]||blank()
    return t.done&&t.level===1&&t.status==='基础仍需帮助'?beginRepair(t):t
  })}
}
const beginRepair=t=>({...t,level:0,use:'guided',done:false,status:'先跟着示范练一步'})
const find=id=>bank.find(t=>t.id===id)
const groupSkills=[[2],[3,0],[4],[5],[1]]
const starterSkills=[2,2,3,0]
const strategies=[
 ['把规则中的限制词圈出来，再核对有没有例外。','把必要条件逐条列出，逐一核对。'],
 ['先圈调查对象，判断证据覆盖谁。','把观察到的事实与可能的解释分两列。'],
 ['先看词的搭配对象，再代入候选词义。','用前后两句的不同动作区分同一个词的意思。'],
 ['找到动作，标出谁做、谁承受。','暂时遮住修饰语，找到主句后再放回细节。'],
 ['找表达态度的动词和形容词。','分别标出他人说法和作者的最终判断。'],
 ['先把题目里的时间、地点或动作与原文对齐。','先定位对象，再核对时间、地点或变更通知。']
]
function method(s,i){
  const t=s.tracks[i]
  const events=s.history.filter(e=>find(e.id)?.skill===i)
  const aided=events.findLast(e=>e.hint&&e.attempts.at(-1).value<3)
  if(!aided)return null
  const proof=events.findLast(e=>e.at>=aided.at&&['transfer','delay'].includes(find(e.id)?.use)&&e.attempts[0].value<3)
  const changed=proof?.outcome==='迁移未通过'
  const note=proof?.outcome==='延后独立通过'?'延期后独立通过，隔日表现未知':
    proof?.outcome==='隔日独立通过'?'隔日新题已独立通过':
    changed?(t.level===0?'基础迁移遇到困难，先拆开练习':'换题后仍有困难，退回单项'):
    proof?.outcome==='独立答对'?'当天换题已独立答对':'等待陌生题验证'
  const withWord=aided.gloss&&aided.outcome.includes('答对')&&!changed
  return {strategy:(withWord?'先确认关键词义，再试一次。':'')+strategies[i][Math.max(0,t.level-1)],
    note,observed:aided.outcome,at:proof?.at??aided.at}
}
function recommend(lab,s,now){
  if(s.current)return {q:find(s.current.id),reason:'上次作答已保存'}
  const a=lab.sprint
  const route=a?.pair?.route||[]
  const order=new Map()
  const put=(i,reason)=>{if(!order.has(i))order.set(i,reason)}
  const ids=skills.map((_,i)=>i)
  for(const i of ids.filter(i=>s.tracks[i].due<=now).sort((i,j)=>s.tracks[i].due-s.tracks[j].due))put(i,'上次撤掉提示后答对，已满 24 小时')
  for(const i of ids){
    const t=s.tracks[i]
    if(t.status?.includes('原任务待验证'))put(i,'用原难度的新题检查基础练习是否有用')
    if(t.use==='guided')put(i,'基础迁移遇到困难，先看示范再试一次')
    if(t.use==='transfer')put(i,'换一个情境，检验刚才的方法')
    if(t.miss)put(i,'上次失误，换一种结构确认')
  }
  for(const [key,label] of [['miss','失分'],['unsure','答对但没把握']])
    for(const r of route)if(r[key]?.length)
      for(const i of groupSkills[r.i]||[])put(i,'前测第 '+r[key].join('、')+' 题'+label+'，先核对相关能力')
  const preference=s.schedule?.personal||''
  const focus=[/条件|例外/,/推理|推断/,/单词|词义|词汇/,/长难句|句法|语法|主干/,/态度|观点|立场/,/定位|细节/]
  const wanted=focus.findIndex(re=>re.test(preference))
  if(wanted>=0)put(wanted,'按你的目标先探测这项能力')
  lab.growth?.screen?.forEach((e,k)=>{if(!e.ok&&starterSkills[k]!=null)put(starterSkills[k],'短句检查第 '+(k+1)+' 题需要复核')})
  for(const i of ids)if(s.tracks[i].level===2)put(i,'单项已答对，尝试综合判断')
  for(const i of ids)put(i,a?.needHard||a?.results?.at(-1)?.ceiling?'长文已达到本卷上限，继续探测未测能力':'这项能力还缺少独立证据')
  for(const [i,reason] of order){
    const t=s.tracks[i]
    if(t.done||t.due>now)continue
    const q=bank.find(q=>q.skill===i && q.level===t.level && q.use===t.use && !s.history.some(e=>e.id===q.id))
    if(q)return {q,reason}
  }
  return {}
}
// Practice volume influences coverage only. Never turn it into mastery.
export function rotation(history,now,full){
  const subjects=full?['listen','word','translate','read','write']:['word','translate','write']
  const counts=new Map(subjects.map(k=>[k,0]))
  const seen=new Set()
  for(const r of history){
    if(!Number.isFinite(r.at)||r.at>now||r.at<=now-7*day||r.retry||r.seen||!r.id||seen.has(r.id))continue
    const k=['bank','match'].includes(r.kind)?'read':r.kind
    if(!counts.has(k))continue
    counts.set(k,counts.get(k)+1)
    seen.add(r.id)
  }
  const coverage=Object.fromEntries(counts)
  const week=[]
  for(let i=0;i<6;i++){
    const choices=subjects.filter(k=>k!==week.at(-1))
    const next=choices.sort((a,b)=>counts.get(a)-counts.get(b))[0]
    week.push(next)
    counts.set(next,counts.get(next)+1)
  }
  return {coverage,week:[...week,'records']}
}
export function overview(lab,now){
  const s=state(lab), {q:next,reason}=recommend(lab,s,now)
  const plan=lab.practice?.plan
  const elapsed=Math.floor((now-(s.schedule?.at??s.started??now))/day)
  const history=lab.practice?.history||[]
  const task=lab.practice?.task
  const paused=Object.values(lab.practice?.paused||{}).at(-1)
  const practice={
    active:task?{kind:task.kind,result:!!task.result}:null,
    paused:paused?.kind,pausedId:paused?.id,
    last:history.at(-1)?.at,
    recent:history.filter(r=>!r.seen&&!r.retry&&r.at>now-7*day&&r.at<=now).map(({kind,id,at})=>({kind,id,at}))
  }
  return {practice,schedule:s.schedule,full:rotation(history,now,true),trial:rotation(history,now,false),elapsed,daysLeft:s.schedule?.unit==="open"?null:(s.schedule?.days??7*(plan?.weeks||6))-elapsed,goal:plan?.goal||'稳步提高',weeks:plan?.weeks||6,
    count:s.history.length, minutes:s.minutes||20,
    reason,next:next && skills[next.skill],resume:!!s.current,
    tracks:s.tracks.map((t,i)=>({name:skills[i],done:!!t.done,started:s.history.some(e=>find(e.id)?.skill===i),method:method(s,i),status:t.status,due:t.due,
      evidence:s.history.filter(e=>find(e.id).skill===i).map(e=>[e.id,e.outcome,e.at])}))}
}
export function adaptive(lab,op,value,now){
  const s=lab.adaptive=state(lab)
  s.started??=now
  if(op==='schedule'){
    const {date,time,minutes,amount,unit,goal,offset,exam,weekdays=[1,2,3,4,5,6,0]}=value||{}
    if(!Array.isArray(weekdays)||!weekdays.length||weekdays.length>7||new Set(weekdays).size!==weekdays.length||
       weekdays.some(n=>!Number.isInteger(n)||n<0||n>6))throw Error('请至少选择一个学习日')
    const wall=Date.parse(date+'T'+time+':00Z')
    const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
    if(!validDate(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||
       !Number.isInteger(offset)||Math.abs(offset)>840||!Number.isInteger(minutes)||minutes<1||minutes>1440||
       !['days','weeks','exam','open'].includes(unit)||typeof goal!=='string'||goal.length>120)
      throw Error('请检查日期、时间、每日分钟数和目标')
    if(unit==='exam'&&(!validDate(exam)||exam<date))throw Error('考试日期不能早于开始日期')
    const days=unit==='exam'?(Date.parse(exam)-Date.parse(date))/day+1:unit==='open'?null:amount*(unit==='weeks'?7:1)
    if(days!==null&&(!Number.isSafeInteger(days)||days<1||days>3652059||!Number.isInteger(amount)))
      throw Error('请填写有效的备考周期')
    s.schedule={date,time,weekdays,at:wall+offset*60000,unit,amount:unit==='days'||unit==='weeks'?amount:null,
      personal:goal.trim(),days,exam:unit==='exam'?exam:null}
    s.minutes=minutes
    const practice=lab.practice??={history:[],words:{},errors:{}}
    const plan=practice.plan??={goal:'稳步提高',weeks:6}
    if(['基础达标','稳步提高','冲高分'].includes(goal))plan.goal=goal
    if(days!==null)plan.weeks=Math.ceil(days/7)
    return {}
  }
  if(op==='span'||op==='aim'){
    const practice=lab.practice??={history:[],words:{},errors:{}}
    const plan=practice.plan??={goal:'稳步提高',weeks:6}
    if(op==='span' && [2,4,6,8].includes(value)){plan.weeks=value;s.started=now}
    else if(op==='aim' && [0,1,2].includes(value))plan.goal=['基础达标','稳步提高','冲高分'][value]
    else throw Error('计划选项无效')
    return {}
  }
  if(op==='pace'){
    if(![10,20,40].includes(value))throw Error('请选择可用时间')
    s.minutes=value
    return {}
  }
  if(op==='explore' && !s.current){
    const {q:lead}=recommend(lab,s,now)
    if(!lead)return {finished:true}
    const pool=bank.filter(t=>t.skill===lead.skill&&t.level===lead.level&&t.use===lead.use&&!s.history.some(e=>e.id===t.id))
    const q=pool[Math.floor(Math.random()*pool.length)]
    const opts=[...q.options]
    for(let i=2;i>0;i--){
      const j=Math.floor(Math.random()*(i+1))
      ;[opts[i],opts[j]]=[opts[j],opts[i]]
    }
    s.current={id:q.id,opts,at:now,attempts:[]}
  }
  const c=s.current
  if(!c)throw Error('请重新进入')
  const q=find(c.id),t=s.tracks[q.skill]
  const show=()=>({explore:{skill:skills[q.skill],text:q.text,q:q.q,opts:c.opts,
    guided:q.use==='guided'?q.hint:undefined,
    phase:q.use==='guided'?'跟着示范练':c.hint?'找线索':{probe:t.miss?'换材料确认':'独立尝试',transfer:'撤掉提示',delay:'隔日验证'}[q.use],
    hint:c.hint?q.hint:undefined,gloss:c.gloss?gloss[q.id]:undefined}})
  if(op==='explore')return show()
  if(op==='clarify' && c.hint && !c.gloss){
    c.gloss=now
    return show()
  }
  if(op!=='respond'||!Number.isInteger(value)||value<0||value>4)throw Error('无效选择')
  c.attempts.push({value,at:now})
  const correct=c.opts[value]===q.key
  if(value<3 && !correct && !c.hint && q.use==='probe' && t.miss){
    c.hint=true
    return show()
  }
  let outcome
  if(value>=3){
    if(!t.miss&&!t.confirm&&q.use==='probe'&&t.level===1)t.status='未测，待换题'
    outcome=value===3?'见过，未计入':'没把握，未计入'
  }else if(q.use==='guided'){
    outcome=correct?'带练完成':'带练后看解析'
    t.use='transfer'
    t.status='换一道新题独立试试'
  }else if(c.hint || (!correct && q.use!=='probe')){
    outcome=c.hint?(correct?(c.gloss?'线索和释义后答对':'提示后答对'):'看示范'):'迁移未通过'
    delete t.due
    if(q.use==='probe'){
      t.use='transfer'
      t.status=outcome+'，待撤提示'
    }else if(t.level===2){
      t.level=1
      t.use='transfer'
      t.status='先回到单项任务'
    }else if(t.level===1){
      Object.assign(t,beginRepair(t))
    }else{
      t.done=true
      t.status='基础仍需帮助'
    }
    t.miss=false
  }else if(!correct){
    t.confirm=false
    outcome='首次失误'
    t.miss=true
    t.status='待换材料复核'
  }else{
    outcome='独立答对'
    t.miss=false
    if(q.use==='delay'){
      t.done=true
      outcome=t.status=now>=t.due+day?'延后独立通过':'隔日独立通过'
      if(t.level===0){
        t.level=1
        t.use='probe'
        t.done=false
        t.status='基础步骤'+outcome+'，原任务待验证'
      }
      delete t.due
    }else if(q.use==='transfer'){
      t.due=now+day
      t.use='delay'
      t.status='撤提示后答对，待隔日验证'
    }else if(t.level===1){
      t.level=2
      t.status='单项通过，尝试综合判断'
    }else if(t.confirm){
      t.done=true
      t.status='达到本组上限，待长文验证'
    }else{
      t.confirm=true
      t.status='综合题答对，换结构确认'
    }
  }
  s.history.push({...c,at:now,shown:c.at,outcome})
  delete s.current
  if(!t.done && !bank.some(x=>x.skill===q.skill&&x.level===t.level&&x.use===t.use&&!s.history.some(e=>e.id===x.id))){
    t.done=true
    delete t.due
    t.status='新材料不足，结论待定'
  }
  return {result:{skill:skills[q.skill],method:method(s,q.skill),outcome,status:t.status,
    explanation:value<3 && outcome!=='首次失误'?q.explain:undefined}}
}
