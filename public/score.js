import {agenda,isoDay} from "./agenda.js";
import {
  dashboard,
  navigation,

  chapterProgress,
  hasChapters,
  chapterNames,
} from "./panel.js";
navigation("home");
const $ = (s) => document.querySelector(s),
  root = $("main"),
  modal = $("dialog");
const e = (s) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const b = (cmd, label, cls = "primary") =>
  `<button data-c="${cmd}" class="${cls}">${label}</button>`;
const href = (url, label) =>
  `<a href="${e(url)}" target="_blank" rel="noreferrer">${e(label)} ↗</a>`;
let d,
  view = "home",
  busy = false,
  part = 0,
  sessionOffset = 0,
  timer;
const date = (t) =>
  new Date(t).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const label = ["先试试", "跟着练", "独立做", "换题验证", "隔日回忆"];
const notice = (t) => {
  const el = $("#toast");
  (modal.open ? modal : document.body).append(el);
  clearTimeout(timer);
  el.textContent = t;
  el.hidden = false;
  timer = setTimeout(() => (el.hidden = true), 3500);
};
async function post(op, args = {}) {
  const r = await fetch("/lab", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "sprint", op, rev: d?.rev, ...args }),
  });
  const json = await r.json();
  if (!r.ok) throw Error(json.error);
  d = json;
  sessionOffset = d.now - Date.now();
}
function line(text, anchor) {
  if (anchor && text.includes(anchor))
    return e(text.replaceAll("*", "")).replace(
      e(anchor),
      "<mark>" + e(anchor) + "</mark>",
    );
  return e(text).replace(/\*([^*]+)\*/g, "<mark>$1</mark>");
}
function path(n) {
  return (
    '<div class="path">' +
    label
      .slice(0, 4)
      .map(
        (x, i) =>
          `<span class="${i < n ? "past" : i === n ? "here" : ""}"><i>${i < n ? "✓" : i + 1}</i>${x}</span>`,
      )
      .join("") +
    "</div>"
  );
}
const heading = (small, title, sub) =>
  `<div class="head"><div><div class="eyebrow">${small}</div><h1>${title}</h1><p>${sub}</p></div></div>`;
function lesson() {
  const { intro: u, active: i, n, card: c, pending: f } = d;
  if (!c) return home();
  const first = n === 0 && i === 0;
  const top =
    '<div class="focus"><b>' +
    u.skill +
    "　" +
    (n === 4 ? "隔日回忆" : n + 1 + " / 4") +
    '</b><span id="clock"></span>' +
    b("pause", n === 4 ? "返回" : "暂停 · 返回计划", "flat") +
    "</div>";
  const ticket = first
    ? `<div class="ticket"><div><small>家庭预算</small><strong>¥100</strong></div><div><small>门票降价</small><strong><del>¥120</del> → ¥80</strong></div><div class="rip"></div><div class="barcode"></div></div>`
    : "";
  const text = `<div class="example ${first ? "ticket-bg" : ""}"><div class="passage">${line(c.text, d.anchor)}</div>${ticket}</div>`;
  let body;
  if (!f) {
    body = `${text}<h2>${c.q}</h2><div class="opts ${n < 2 ? "short" : ""}">${c.opts.map((o, k) => b("pick:" + k, k === 2 && n === 0 ? o : "<i>" + "ABCD"[k] + "</i>" + e(o), k === 2 && n === 0 ? "unsure" : "opt")).join("")}</div>`;
  } else {
    const why =
      n === 0 ? (f.ok ? u.good : f.choice === 2 ? u.base : u.bad) : d.explain;
    body = `${text}<div class="response"><img src="/reader.svg" alt=""><div><h2>${f.ok ? "✓ " : ""}${e(why)}</h2></div></div>
 ${n === 0 ? '<div class="logic">' + u.formula.map(e).join("<span>→</span>") + "</div>" : '<div class="compare">' + (f.ok ? "" : "<del>" + e(c.opts[f.choice]) + "</del>") + "<strong>✓ " + e(f.answer) + "</strong></div>"}
 <div class="next">${n === 0 ? b("lookup", "查 " + u.word + " 的用法", "flat") : ""}${b("advance", ["跟着练", "独立做", "换题验证", nextLabel(), d.dueCount > 1 ? "下一题" : "完成回忆"][n] + "　→")}</div>`;
  }
  if (d.repair) {
    const h = d.repair;
    if (!h.rule)
      body =
        '<div class="note">刚才选了「' +
        e(c.opts[f.choice]) +
        '」　·　拆开试一次</div><div class="example"><div class="passage">' +
        e(h.scene) +
        "</div></div><h2>" +
        h.q +
        '</h2><div class="opts short">' +
        h.opts.map((o, k) => b("repair:" + k, e(o), "opt")).join("") +
        "</div>";
    else if (!f.repair.ok)
      body = '<div class="note">' + e(h.rule) + "</div>" + body;
  }
  return top + '<div class="board">' + (n < 4 ? path(n) : "") + body + "</div>";
}
let syncing = false,
  chosen = 0,
  limit = 15,
  newRound = false;
const remaining = () => d.order.filter(({ i }) => d.summaries[i].n < 4);
function nextLabel() {
  const next = remaining()[1];
  return next ? "下一组 · " + d.summaries[next.i].skill : "完成训练";
}
function clock(ms) {
  const n = Math.ceil(Math.max(0, ms) / 1000);
  return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
}
function track(index, z) {
  const done = d.order.filter((z) => d.summaries[z.i].n >= 4).length;
  return (
    '<div class="route">' +
    ["测水平", "练弱项", "复测"]
      .map(
        (t, j) =>
          '<div class="' +
          (j < index ? "complete" : j === index ? "current" : "") +
          '"><i>' +
          (j < index ? "✓" : j + 1) +
          "</i><div><b>" +
          t +
          "</b><small>" +
          [
            z
              ? z.pre + " / 10 题"
              : d.pre != null
                ? d.pre + " / 10 题"
                : "2 篇 · 10 题",
            z
              ? (z.groups ?? "—") + " / 5 组"
              : d.pre != null
                ? done + " / 5 组"
                : "个人练习",
            z
              ? z.post + " / 10 题"
              : d.limit
                ? d.limit + " 分钟"
                : "换卷 · 同限时",
          ][j] +
          "</small></div></div>",
      )
      .join("<span></span>") +
    "</div>"
  );
}
function banner(title, sub) {
  return (
    '<div class="land"><div class="eyebrow">CET-4　/　仔细阅读</div><h1>' +
    title +
    "</h1><div>" +
    sub +
    "</div></div>"
  );
}
let draft, saving=Promise.resolve()
const weekOrder=[1,2,3,4,5,6,0]
const weekName=n=>'日一二三四五六'[n]
function readPlan(){
  const fields=Object.fromEntries(new FormData($("#schedule")))
  return {...fields,weekdays:[...document.querySelectorAll('#schedule .weekdays input:checked')].map(el=>+el.value),minutes:+fields.minutes,amount:+fields.amount||0,
    offset:new Date(fields.date+'T'+fields.time).getTimezoneOffset()}
}
function scheduleRows(a,form,p){
  const start=new Date(form.date+'T00:00')
  const {rows,span,elapsed,primary}=agenda(p,form,hasChapters)
  const labels=rows.map(({date,name,link})=>{
    const stamp=new Date(date+'T00:00')
    const day=date===isoDay(p.now)?'今天':stamp.getMonth()+1+'月'+stamp.getDate()+'日'
    const row=`<time datetime="${date}">${day}</time><span>${name}</span>`
    return `<li>${link?`<a href="${link}">${row}</a>`:row}</li>`
  })
  if(!rows.length)labels.push('<li>本期已结束</li>')
  const milestones=[]
  if(span>elapsed+7&&span!==Infinity){
    const remaining=span-elapsed
    const last=new Date(start)
    last.setDate(start.getDate()+span-1)
    const end=(last.getMonth()+1)+'月'+last.getDate()+'日'
    if(remaining>14)milestones.push(['下周起',a.tracks.some(t=>t.method)?'针对需要帮助的能力练习':'分项练习与隔日验证'])
    milestones.push(['最后 7 天',hasChapters?'限时套卷与错题复盘':'限时阅读与错题复盘'])
    milestones.push([end,form.unit==='exam'?'考试日':'回顾备考目标'])
  }
  return {...primary,html:labels.join(''),later:milestones.map(([k,v])=>`<div><b>${k}</b><span>${v}</span></div>`).join('')}
}
function journey(p){
  const a=p.adaptive
  if(!a)return ''
  const saved=a.schedule
  const form=draft||{weekdays:saved?.weekdays||weekOrder,date:saved?.date||isoDay(p.now),time:saved?.time||'19:00',minutes:a.minutes,
    amount:saved?.amount??a.weeks,unit:saved?.unit||'weeks',exam:saved?.exam||'',goal:saved?.personal??''}
  const rows=scheduleRows(a,form,p)
  return `<section class="journey" aria-label="我的四级计划">
    <div class="agenda-head"><h1>我的四级计划</h1><span id="saved" role="status"></span></div>
    <form id="schedule">
      <label>开始日期<input name="date" type="date" required value="${form.date}"></label>
      <label>学习时间<input name="time" type="time" required value="${form.time}"></label>
      <label>每天学多久<span class="with-unit"><input name="minutes" type="number" inputmode="numeric" min="1" max="1440" required value="${form.minutes}"><span>分钟</span></span></label>
      <div class="period"><label for="period-unit">备考周期</label><div class="with-unit">
        <input aria-label="周期长度" type="number" name="amount" inputmode="numeric" min="1" required value="${form.amount}" ${['weeks','days'].includes(form.unit)?'':'disabled hidden'}>
        <select id="period-unit" name="unit">${[['weeks','周'],['days','天'],['exam','按考试日期'],['open','暂时未定']].map(([v,n])=>`<option value="${v}" ${form.unit===v?'selected':''}>${n}</option>`).join('')}</select></div></div>
      <label id="exam-date" ${form.unit==='exam'?'':'hidden'}>考试日期<input type="date" name="exam" min="${form.date}" required value="${form.exam}" ${form.unit==='exam'?'':'disabled'}></label>
      <div role="group" aria-label="学习日" class="weekdays"><b>学习日</b>
        <div>${weekOrder.map(n=>`<label><input type="checkbox" aria-label="周${weekName(n)}" value="${n}" ${form.weekdays.includes(n)?'checked':''}><span>${weekName(n)}</span></label>`).join('')}</div>
      </div>
      <label class="personal">我的目标<input name="goal" maxlength="120" placeholder="例如，先听懂短篇新闻" value="${e(form.goal)}"></label>
    </form>
    <div class="launch"><a class="primary" href="${rows.link}" id="begin-plan">${rows.label}</a></div>
    <div class="sequence"><h2>学习安排</h2><ol id="dates">${rows.html}</ol><div id="milestones">${rows.later||''}</div></div>
    ${p.pilot?.available?`<a class="shelf" href="/grow.html#pilot">${p.pilot.phase==='done'?'查看对照结果':p.pilot.phase?'七日对照 · 第 '+p.pilot.day+' 天':'参加七日对照'}</a>`:''}

    </section>`
}
async function savePlan(){
  const f=$("#schedule")
  if(!f||!f.reportValidity())return false
  const value=readPlan()
  draft=value
  const rows=scheduleRows(d.panel.adaptive,value,d.panel)
  $("#dates").innerHTML=rows.html
  $("#milestones").innerHTML=rows.later||""
  $("#begin-plan").href=rows.link
  $("#begin-plan").textContent=rows.label
  const status=$("#saved")
  status.textContent='保存中'
  saving=saving.then(async()=>{
    try{
      const res=await fetch('/lab',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'grow',op:'schedule',value,rev:d.rev})})
      const body=await res.json()
      if(!res.ok)throw Error(body.error)
      d.rev=body.rev
      d.panel=body.panel
      if(draft===value)status.textContent='已保存'
      return true
    }catch(err){status.textContent='未保存';notice(err.message);return false}
  })
  return saving
}
root.addEventListener('change',ev=>{
  const f=ev.target.form
  if(f?.id!=='schedule')return
  if(ev.target.closest('.weekdays')){
    const days=readPlan().weekdays
    if(!days.length){
      ev.target.checked=true
      $('#saved').textContent='至少保留一天'
      return
    }
  }
  const u=f.elements.unit.value
  const amount=f.elements.amount,exam=f.elements.exam
  amount.disabled=amount.hidden=['open','exam'].includes(u)
  exam.disabled=$('#exam-date').hidden=u!=='exam'
  exam.min=f.elements.date.value
  if(u==='exam'&&!exam.value){$('#saved').textContent='请选择考期';exam.focus();return}
  savePlan()
})
let launching=false
root.addEventListener('click',async ev=>{
  const link=ev.target.closest('#begin-plan,#dates a')
  if(!link||ev.metaKey||ev.ctrlKey)return
  ev.preventDefault()
  if(launching||busy)return
  launching=true
  try {
    if(!await savePlan())return
    if(link.hash==='#timed-reading'||link.hash==='#retest'){
      if(link.hash==='#timed-reading'&&$('.fast-track')){
        $('.fast-track').open=true
        const budget=readPlan().minutes
        const fit=[30,20,15].find(n=>n<=budget)
        if(fit&&!d.pendingPair)await action('limit:'+fit)
      }
      $(link.hash)?.scrollIntoView({block:'center'})
      return
    }
    const kind=link.hash.slice(1)
    if(link.pathname==='/review.html'&&['listen','translate','write','read','match','bank','word','task'].includes(kind)){
      const practice=d.panel.adaptive.practice
      if(practice.active&&kind!=='task'&&practice.active.kind!==kind){
        notice('先保存或完成当前练习，再切换科目')
        return
      }
      if(!practice.active){
        if(kind==='task')throw Error('进度已更新，请刷新计划')
        const request=practice.paused===kind?{op:'resume',id:practice.pausedId}:{op:'open',kind}
        const res=await fetch('/lab',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({action:'practice',rev:d.rev,...request})})
        const body=await res.json()
        if(!res.ok||!body.task)throw Error(body.error||'无法打开任务，请刷新计划')
      }
      location.assign('/review.html#scheduled')
      return
    }
    location.assign(link.href)
  }catch(err){notice(err.message)}
  finally{launching=false}
})
function startPage(){
  const folded=!d.pendingPair&&!newRound&&!d.needHard
  const range=d.needHard||d.pendingHard?'进阶卷':'前测'
  const timed=`<div class="test-choice">
  <p>2 篇 10 题 · 暂离也计时</p>
  ${d.pendingPair?'':`<div class="choice">${[15,20,30].map(t=>b("limit:"+t,t+" 分钟",limit===t?"on":"")).join("")}</div>`}
  <div class="launch">${d.remaining<4&&!d.pendingPair?'<a href="/review.html">新卷不足，去全科复习</a>':b("start","开始"+range+" · "+(d.limit||limit)+" 分钟","primary")}</div></div>`
  return `<section class="start-guide test-standalone" id="timed-reading">
    ${d.needHard?testBreakdown(d.reading):''}
    <details class="fast-track" ${folded?'':'open'}><summary>${d.needHard?'进阶长文测验':'长文限时测验'}</summary>${timed}</details>
    <details class="brief rules"><summary>测评规则</summary>
    <p>动态测评使用自编短题。答对后提高任务要求，失误后换材料确认。提示和重做不计为独立通过。</p>
    <p>长文测验单独计时。普通卷至少答对 8 题后换卷确认。结果只反映仔细阅读，不推算四级总分。</p></details>
    </section>`
}
const skillLabels = [
  "语境词义",
  "句子与条件",
  "观点与主旨",
  "细节定位",
  "推理判断",
];
const lessonFor = [0, 3, 4, 2, 1];
function testBreakdown(test, goal = "") {
  if (!test) return "";
  const { rows, spent } = test;
  return `<details class="brief"><summary>逐题分析 · ${clock(spent)}</summary>
  ${goal ? `<p><b>复测</b>　${goal}</p>` : ""}
  ${
    rows.some((x) => x.uncertain)
      ? `<p>第 ${rows
          .filter((x) => x.uncertain)
          .map((x) => x.number)
          .join(
            "、",
          )} 题标了没把握。答对仍计入卷面成绩，这些题还需要独立验证。</p>`
      : ""
  }
  <p>${test.original ? "Zuno 自编题" : "南京大学自测库 · 历年仔细阅读"}。未测题型不定级。</p>
  ${skillLabels
    .map((name, k) => {
      const group = rows.filter((x) => x.group === k),
        done = group.filter((x) => !x.blank);
      return `<div class="finding"><b>${name}</b>　${!done.length ? "未测" : "已答 " + done.length + " 题，答对 " + done.filter((x) => x.correct).length + " 题"}
    ${group.map((x) => `<p>第 ${x.number} 题 · ${x.blank ? "未答" : x.correct ? "答对" : "答错"}${x.uncertain ? " · 没把握" : ""}<br>${e(x.q)}<br>所选　${e(x.picked || "—")}${x.correct ? "" : "<br>参考　" + e(x.answer)}</p>`).join("")}</div>`;
    })
    .join("")}</details>`;
}
function direction() {
  const p = d.panel,
    test = d.reading;
  if (!test || !p.active) return "";
  const { rows, score } = test,
    blank = rows.filter((x) => x.blank),
    doubts = rows.filter((x) => x.uncertain);
  const focus = d.order.find((x) => x.miss.length || x.unsure?.length);
  const lead = focus?.i,
    numbers = focus && (focus.miss.length ? focus.miss : focus.unsure);
  const k = lessonFor[lead],
    progress = chapterProgress();
  const started = p.paused || p.canPost || p.change?.at >= test.finishedAt;
  const chapter =
    hasChapters && focus && !started && (!progress[k] || !progress[k + 5]);
  const studied =
    hasChapters && focus && !chapter && progress[k] && progress[k + 5];
  const name = skillLabels[lead];
  const evidence = focus
    ? `第 ${numbers.join("、")} 题${focus.miss.length ? "答错" : "答对但没把握"}，涉及「${name}」。`
    : "这次没有可判断的错题。先用短练找起点。";
  const goal =
    p.day >= 7 && p.canPost
      ? p.paused
        ? "先继续并完成暂停的短练，再回首页换卷复测。"
        : "已到复测时间，可以用同限时新卷复测。"
      : p.canPost
        ? "已可提前复测。建议第 7 天用两篇新文章对比。"
        : "独立答对一道短练新题或练完一组技巧专项后解锁复测，建议第 7 天做。";
  const status =
    blank.length === 10
      ? "还无法判断长文水平"
      : blank.length >= 5
        ? "先练一题，再回到整篇"
        : focus
          ? "先练" + name
          : "先做一次短练";
  const title =
    p.day >= 7 && p.canPost && !p.paused
      ? "用新卷检查进步"
      : started
        ? "接着上次的进度"
        : studied
          ? "第 " + (k + 1) + " 章已完成"
          : status;
  return `<section class="reading-plan">
  <div class="eyebrow">阅读前测 · 第 ${p.day} 天</div>
  <h1>${title}</h1>
  <div class="outcome"><b>答对 ${score} / 10</b><span>答错 ${10 - score - blank.length}</span><span>未答 ${blank.length}</span><span>没把握 ${doubts.length}</span></div>
  ${!started && !studied ? `<p class="reason">${evidence}</p>` : ""}
  ${blank.length >= 5 ? "<p>先圈题干关键词，回原文找对应句。</p>" : ""}
  ${chapter ? `<div class="next-study"><a class="primary" href="/chapters.html#lesson-${k}">学第 ${k + 1} 章 · ${chapterNames[k]} →</a></div>` : ""}
  ${studied && !started ? `<p>本章首答　${[k, k + 5].map((n) => "第 " + (n + 46) + " 题" + (n === 6 ? "仅辨析" : progress[n].pass ? "独立答对" : e(progress[n].reason))).join("，")}。</p>` : ""}
  <div class="plan-meta">${testBreakdown(test, goal)}<span>${p.day >= 7 && p.canPost ? "已解锁复测" : "建议第 7 天复测"}</span></div></section>`;
}
function home() {
  const z = d.results.at(-1);
  if (d.pre == null) {
    if (z && !newRound && !d.needHard) return report(z);
    return startPage();
  }
  const todo = remaining();
  const count = d.order.reduce(
    (n, z) => n + Math.min(4, d.summaries[z.i].n),
    0,
  );
  const time = d.session?.recall ? 0 : d.session?.left;
  const done = !todo.length;
  const title = done
    ? "练完了，换卷复测"
    : view === "scored"
      ? "前测答对 " + d.pre + " 题"
      : time
        ? "继续 · " + d.summaries[todo[0].i].skill
        : d.session?.left === 0
          ? "本次练习结束"
          : "这次想练多久？";

  const order = d.order
    .map(({ i, miss }, j) => {
      const u = d.summaries[i];
      return (
        '<div class="unit ' +
        (u.n >= 4 ? "finished" : todo[0]?.i === i ? "active" : "") +
        '"><i>' +
        (u.n >= 4 ? "✓" : j + 1) +
        "</i><b>" +
        u.skill +
        "</b><span>" +
        (u.n >= 4
          ? "独立答对 " + u.log.slice(2, 4).filter(Boolean).length + "/2"
          : miss.length
            ? "错 " + miss.length + " 题"
            : "巩固") +
        '</span><div class="ticks">' +
        [0, 1, 2, 3]
          .map((k) => '<em class="' + (k < u.n ? "done" : "") + '"></em>')
          .join("") +
        "</div></div>"
      );
    })
    .join("");
  const minutes = chosen || d.minutes;
  const actions = done
    ? '<div class="launch">' +
      (d.panel.day >= 7 && !d.panel.paused
        ? ""
        : b("start", "提前复测 · " + d.limit + " 分钟 →")) +
      "</div>"
    : '<div class="timepick"><div><strong>本次时长</strong><div class="choice">' +
      [3, 5, 15, 30]
        .map((t) => b("minutes:" + t, t + " 分", minutes === t ? "on" : ""))
        .join("") +
      '<input id="custom" type="number" min="1" max="120" aria-label="自定义分钟" placeholder="自定" value="' +
      (![3, 5, 15, 30].includes(minutes) ? minutes : "") +
      '"></div></div>' +
      b(
        time && !chosen ? "resume" : "begin",
        time && !chosen
          ? "接着练 · 剩 " + clock(time) + " →"
          : count
            ? "继续专项 →"
            : "开始专项 →",
      ) +
      "</div>";
  const doneGroups = d.order.filter((z) => d.summaries[z.i].n >= 4).length;
  const open = !!time || done;
  return (
    '<details class="board drill"' +
    (open ? " open" : "") +
    "><summary><h2>阅读技巧专项</h2><small>" +
    (open ? title : doneGroups + " / " + d.order.length + " 组") +
    "</small></summary>" +
    actions +
    '<div class="cap"><h2>训练顺序</h2><small>' +
    count +
    " / 20 步 · " +
    (d.skipped ? "前测未答 " + d.skipped + " 题" : "已保存") +
    "</small></div>" +
    order +
    '</details><div class="links" id="retest">' +
    recall() +
    (d.canRetest && !done && d.panel.day < 7
      ? b("start", "提前复测 · " + d.limit + " 分钟", "flat")
      : "") +
    "</div>"
  );
}
function recall() {
  return d.dueCount
    ? b("recall", "隔日回忆 · " + d.dueCount + " 题 →", "flat")
    : "";
}
function report(z) {
  return (
    banner(
      z.ceiling
        ? "难卷答对 " + z.pre + " / 10"
        : z.met
          ? "达到本轮目标"
          : "本轮已完成",
      z.ceiling
        ? "这组试卷暂时无法细分更高水平"
        : "每套 10 题　·　" +
            (z.post > z.pre
              ? "多答对 " + (z.post - z.pre) + " 题"
              : z.post === z.pre
                ? "正确数持平"
                : "少答对 " + (z.pre - z.post) + " 题"),
    ) +
    '<section class="board dashboard finish">' +
    (z.ceiling
      ? ""
      : track(3, z) +
        '<div class="scores"><div>前测<strong>' +
        z.pre +
        "/10</strong></div><span>→</span><div>复测<strong>" +
        (z.post ?? "—") +
        "/10</strong></div></div>") +
    '<div class="next">' +
    (z.ceiling ? "" : b("again", "开启新一轮", "flat")) +
    (z.ceiling && z.pre === 10 && !d.reading?.rows.some((x) => x.uncertain)
      ? ""
      : b("review", "回原文找证据 →")) +
    "</div></section>" +
    testBreakdown(d.reading) +
    (z.ceiling && hasChapters && Object.keys(chapterProgress()).length < 10
      ? '<section class="reading-plan"><h2>进阶 · 识别干扰项</h2><p>选出答案后多做一步，找出干扰项偷换的条件。结果单独记录。</p><a href="/chapters.html#challenge">开始排错训练 →</a></section>'
      : "") +
    recall()
  );
}
function popup(html) {
  modal.innerHTML = b("close", "×", "close") + html;
  if (!modal.open) modal.showModal();
}
let away = false;
function exam() {
  if (away)
    return `<section class="board exam-away"><h1>测验仍在计时</h1>
    <p>已保存 ${Object.keys(d.exam.answers).length} / 10 题 · 剩余 <strong id="timer"></strong></p>
    ${b("rejoin", "继续答题 →")} ${b("replace", "作废本卷并返回首页", "flat")}</section>`;
  const a = d.exam,
    p = a.parts[part];
  return `<div class="examtop">${b("away", "‹ 暂离", "flat")}<b>${d.retest ? "复测" : "前测"}</b>${[0, 1].map((i) => b("part:" + i, "文章 " + (i + 1), part === i ? "primary" : "flat")).join("")}<small>已答 ${Object.keys(a.answers).length}/10</small><strong id="timer"></strong></div><div class="paper"><div class="read"><div class="eyebrow">${e(p.origin)}　/　仔细阅读 · ${part + 1} / 2</div>${e(p.txt)}</div><div>${p.qs
    .map(({ q, opts }, j) => {
      const n = j + part * 5;
      return `<h3>${n + 1}. ${e(q)}</h3>${opts.map((v, k) => b("mark:" + n + ":" + k, "<i>" + "ABCD"[k] + "</i>" + e(v), "opt " + (a.answers[n] === k ? "chosen" : ""))).join("")}${a.answers[n] != null ? b("flag:" + n, a.uncertain[n] ? "✓ 已标没把握 · 取消" : "没把握，标记复查", "flat flag") : ""}`;
    })
    .join(
      "",
    )}</div></div><div class="next">${b("replace", "见过材料，作废换卷", "flat")}${part === 1 ? b("submit", "确认交卷") : b("part:1", "下一篇 →")}</div>`;
}
let at = 0;
function missed() {
  return d.review
    .flatMap((pair, t) =>
      pair.flatMap((p, j) =>
        p.qs.map((q, k) => ({
          ...q,
          txt: p.txt,
          pdf: p.pdf,
          label: (t ? "后测" : "前测") + " · 第 " + (j * 5 + k + 1) + " 题",
        })),
      ),
    )
    .filter((q) => q.uncertain || q.picked !== q.key);
}
function review() {
  const items = missed(),
    q = items[at];
  if (!q)
    return (
      heading(
        "本轮实测",
        "没有待复查的失分题",
        "再用新的限时卷检查能否保持。",
      ) + b("home", "返回实测")
    );

  return (
    heading(
      q.label + "　/　" + (at + 1) + " of " + items.length,
      "回原文，找一句能支持答案的话",
      "先点一句你认为有用的证据。想一想，哪个词能排除之前的选项？",
    ) +
    '<div class="board"><h2>' +
    e(q.q) +
    "</h2><small>当时的选择 · " +
    e(q.picked || "没有作答") +
    '</small><div class="readback">' +
    q.txt
      .split(/(?<=[.!?])\s+(?=[A-Z“"])/)
      .map((s, i) => b("sentence:" + i, e(s), "sentence"))
      .join(" ") +
    '</div><div id="bridge"></div><div class="next">' +
    b("home", "返回分数", "flat") +
    (at > 0 ? b("prev", "上一题", "flat") : "") +
    (at + 1 < items.length ? b("next", "下一题 →", "flat") : "") +
    "</div></div>"
  );
}
function contrast(num) {
  const q = missed()[at],
    nodes = [...document.querySelectorAll(".sentence")];
  nodes.forEach((el, i) => el.classList.toggle("chosen", i === num));
  const clue = q.anchor
    ? '<p>解析中也出现过这段原文</p><div class="passage"><mark>' +
      e(q.anchor) +
      "</mark></div>"
    : "";
  $("#bridge").innerHTML =
    clue +
    '<h3>选项对照</h3><div class="compare"><del>' +
    e(q.picked || "未答") +
    "</del><strong>" +
    e(q.key) +
    '</strong></div><div class="next">' +
    href(q.pdf, "核对完整解析") +
    "</div>";
  $("#bridge").scrollIntoView({ block: "nearest" });
}
function dictionary() {
  return `<form><input id="word" aria-label="查词" placeholder="输入英文单词，例如 afford" autocomplete="off"><button class="primary">查词</button></form><div id="entry"></div>`;
}
function entry() {
  const w = d.word;
  $("#entry").innerHTML = w
    ? `<h2>${e(w.word)}</h2><p>${e(w.meaning)}</p><small>ECDICT ${w.cet ? "· 带 CET4 标签" : ""} · 在 32 篇材料中有 ${w.n} 篇出现这一拼写</small><p>${href("https://dictionary.cambridge.org/dictionary/english/" + encodeURIComponent(w.word), "剑桥词典用法")}</p>`
    : "<p>本机词库未收录该拼写，请尝试原形。</p>";
}
function library() {
  return (
    b("home", "‹ 返回阅读测练", "flat") +
    heading(
      "四级阅读　/　资料库",
      "查一个词，或核对一道题",
      "词义、答案和训练建议分别标明来源。",
    ) +
    `<div class="board">${dictionary()}<small><a href="/words.html">大纲词表 ↗</a>　词典 ${d.lexSize.toLocaleString()} 词 · ${d.cet} 个带 CET4 标签　${href("https://github.com/skywind3000/ECDICT", "ECDICT")}</small><p>标签来自社区词典，不能代表官方大纲。查词显示原形或原拼写在样本中的篇数。</p><hr>
 <h2>历年仔细阅读</h2><p>南京大学自测库 · 16 套 / 32 篇 / 160 题。计分只用 22 篇、110 题。题干不一致的 2 篇和解析缺题干的 8 篇暂不计分。</p><div class="note">原卷与同站解析的答案字母 160 / 160 一致。下方数字为解析题干与网页相符数。其他网站另核对 39 题，38 题一致，1 题冲突已隔离。打开原卷可能看到未来考题。实测时请换掉见过的文章。</div>
 <details><summary>按年份查原卷和核对结果</summary><div class="sources">${d.source.map((z) => "<div><b>" + z.url.split("/").pop().slice(0, 8) + "</b>　" + z.match + "/10　" + href(z.url, "原卷") + "　" + href(z.pdf, "解析") + (z.link ? " " + href(z.link.url, "外部对照") : "") + "</div>").join("")}</div></details>
 <hr><h2>判断依据</h2>
 <p>${href("https://cet.neea.edu.cn/html1/report/16123/196-1.htm", "考试院 · 试卷结构")}　仔细阅读占全卷 20%。单独限时是练习设置。</p>
 <p>${href("https://cet.neea.edu.cn/xhtml1/folder/19081/5124-1.htm", "考试院 · 分数解释")}　10 道题的正确数不能直接换算成四级报道分。</p>
 <p>${href("https://pmc.ncbi.nlm.nih.gov/articles/PMC9798900/", "词汇与四级阅读研究")}　词汇是诊断线索之一。单题失误无法判断整体词汇水平。</p>
 <p>${href("https://benjamins.com/catalog/jsls.19013.yap", "二语阅读策略研究")}　策略练习的研究依据。具体提分效果需要另测。</p>
 <p>${href("https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/READING-COMPREHENSION-STRATEGIES", "示范与独立练习")}　教学设计参考。短练习均为原创示例。</p></div>`
  );
}
function render() {
  if (d.exam) view = "exam";
  else away = false;
  $("header").hidden = !!d.exam;
  root.className = d.exam ? "wide" : view === "learn" ? "focused" : "";
  root.innerHTML = {
    exam,
    learn: lesson,
    home,
    scored: home,
    source: library,
    review,
  }[view]();
  if (!d.exam && ["home", "scored"].includes(view)) {
    root.insertAdjacentHTML(
      root.querySelector(".start-guide,.land") ? "beforeend" : "afterbegin",
      direction() +
        dashboard(d.panel, false, newRound) +
        (view === "scored"
          ? b("leave", "今天只测，稍后再练", "flat leave")
          : ""),
    );
    if(view==="home")root.insertAdjacentHTML("afterbegin",journey(d.panel))
    else root.insertAdjacentHTML("beforeend",journey(d.panel))
    const plan = root.querySelector(".reading-plan");
    if (plan && d.panel.active) {
      const practice = root.querySelector(".zaction");
      if (plan.querySelector(".next-study")) {
        practice?.classList.add("alternate");
      }
    }
  }
  for (const link of document.querySelectorAll("nav [data-area]")) {
    if (link.dataset.area === (view === "source" ? "source" : "home"))
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  tick();
}
async function action(cmd) {
  const [k, a, m] = cmd.split(":");
  const num = Number(a);
  if (k === "close") return modal.close();

  if (k === "lookup") {
    modal.innerHTML = "";
    popup("<h2>查词</h2>" + dictionary());
    $("#word").value = d.intro.word;
    return action("word");
  }
  if (k === "word") {
    const previous = d;
    await post("word", { word: $("#word").value });
    entry();
    d = { ...previous, rev: d.rev };
    return;
  }

  if (k === "limit") {
    limit = num;
    render();
    if ($(".fast-track")) $(".fast-track").open = true;
    $(".test-choice").scrollIntoView({ block: "nearest" });
    return;
  }
  if (k === "minutes") chosen = num;
  if (k === "again") {
    newRound = true;
    view = "home";
  }
  if (k === "home" || k === "leave") {
    await post(view === "learn" ? "pause" : "get");
    view = "home";
    if (k === "leave") notice("已保存计划，下次打开直接继续");
  }
  if (k === "begin" || k === "resume") {
    const input = $("#custom").value;
    if (k === "resume" && (!$("#custom").dataset.edited || !input))
      await post("resume");
    else
      await post("begin", {
        minutes: input ? Number(input) : chosen || d.minutes,
      });
    chosen = 0;
    view = "learn";
  }
  if (k === "recall") {
    await post(k);
    view = "learn";
  }
  if (k === "pause") {
    if (view !== "learn") return;
    if (modal.open) modal.close();
    await post("pause");
    view = "home";
  }
  if (k === "pick" || k === "repair") await post(k, { value: num });
  if (k === "advance") {
    await post("advance");
    if (!d.session?.live || !d.card) view = "home";
  }
  if (k === "sentence") return contrast(num);
  if (k === "prev") at--;
  if (k === "next") at++;
  if (k === "source" || k === "review") {
    if (view === "learn") await post("pause");
    at = 0;
    await post(k);
    view = k;
  }
  if (k === "start") {
    chosen = 0;
    await post(k, { minutes: d.limit || limit });
    newRound = false;
    part = 0;
  }
  if (k === "away" || k === "rejoin") away = k === "away";
  if (k === "part") part = num;
  if (k === "mark" || k === "flag") {
    const top = $(".read").scrollTop;
    await post(k, k === "flag" ? { k: num } : { k: num, value: +m });
    if (!d.exam) view = d.pre != null ? "scored" : "home";
    render();
    if (d.exam) $(".read").scrollTop = top;
    return;
  }
  if (["submit", "replace", "timeout"].includes(k)) {
    if (
      k !== "timeout" &&
      !confirm(
        k === "replace"
          ? "本卷将作废，未用材料不足时会结束本组。"
          : "交卷后不能修改，空题计错。",
      )
    )
      return;
    await post(k === "timeout" ? "get" : k);
    view = d.pre != null ? "scored" : "home";
    part = 0;
  }
  if (view === "learn" && !d.session?.live) view = "home";
  if (!d.exam && view === "exam") view = d.pre != null ? "scored" : "home";
  render();
  if ((view === "source") !== (location.hash === "#source"))
    history.pushState(null, "", view === "source" ? "/#source" : "/");
  window.scrollTo(0, 0);
}
async function run(cmd) {
  if (busy) {
    if (cmd === "pause" || syncing) setTimeout(() => run(cmd), 50);
    return;
  }
  busy = true;
  try {
    await saving;
    await action(cmd);
  } catch (error) {
    notice(error.message);
  } finally {
    busy = false;
  }
}
function tick() {
  if (view === "learn" && $("#clock") && d.session && !d.session.recall) {
    const left =
      d.session.left -
      (d.session.live ? Date.now() + sessionOffset - d.session.tick : 0);
    $("#clock").textContent = "剩余 " + clock(left);
    if (left <= 0 && !busy) run("pause");
  }

  if (!d?.exam || !$("#timer")) return;
  const seconds = Math.max(
    0,
    Math.ceil((d.exam.end - Date.now() - sessionOffset) / 1000),
  );
  $("#timer").textContent =
    Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
  if (!seconds) run("timeout");
}
const sourceLink = $("nav [data-area=source]");
sourceLink.dataset.c = "source";
$("nav [data-area=home]").dataset.c = "home";
$(".brand").dataset.c = "home";
$("#lookup").onclick = () => {
  if (view !== "source") popup("<h2>查词</h2>" + dictionary());
  $("#word").focus();
};
window.addEventListener("hashchange", () => {
  if (!d?.exam) run(location.hash === "#source" ? "source" : "home");
});
document.onclick = (ev) => {
  const el = ev.target.closest("[data-c]");
  if (el?.matches("a")) {
    if (ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    ev.preventDefault();
  }
  if (el) run(el.dataset.c);
};
document.onsubmit = (ev) => {
  ev.preventDefault();
  if(ev.target.id==="schedule")return savePlan();
  run("word");
};
setInterval(tick, 500);
setInterval(async () => {
  if (view !== "learn" || busy || !d.session?.live || d.session.recall) return;
  busy = true;
  syncing = true;
  try {
    await post("pulse");
    if (!d.session?.live) {
      if (modal.open) modal.close();
      view = "home";
      render();
    }
  } catch (err) {
    notice(err.message);
  } finally {
    busy = false;
    syncing = false;
  }
}, 5000);
document.onvisibilitychange = () => {
  if (document.hidden && view === "learn") run("pause");
};
document.oninput = (ev) => {
  if (ev.target.id === "custom") {
    ev.target.dataset.edited = "1";
    const btn = $(".timepick .primary");
    btn.textContent = ev.target.value ? "开始专项 →" : "继续专项 →";
    document
      .querySelectorAll(".choice .on")
      .forEach((el) => el.classList.remove("on"));
  }
};

await post("get");
if (d.session?.live) await post("pause");
if (location.hash === "#source" && !d.exam) {
  await post("source");
  view = "source";
}
render();
modal.onclose = () => {
  const toast = $("#toast");
  if (toast) document.body.append(toast);
  modal.innerHTML = "";
};
