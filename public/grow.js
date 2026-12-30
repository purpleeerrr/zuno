import { dashboard, shortReport, hasChapters } from "./panel.js";
const root = document.querySelector("main"),
  toast = document.querySelector("#toast");
let data,
  busy = false;
const btn = (op, t, cls = "", v = "") =>
  `<button class="${cls}" data-op="${op}" data-value="${v}">${t}</button>`;
function exploreView(){
  const a=data.panel.adaptive, q=data.explore, r=data.result
  const back='<a href="/">‹ 返回首页</a>'
  const go=a.next?btn("explore","继续 · "+a.next+" →","zprimary"):'<a class="zprimary" href="/review.html">继续全科备考 →</a>'
  if(q)return `<div class="zrow">${back}<b>原创诊断题 · ${q.phase}</b></div>
    <h2>${q.skill}</h2><div class="zline">${q.text}</div>
    ${q.guided?'<div class="zfeedback">'+q.guided+'</div>':''}
    ${q.hint?'<div class="zfeedback">'+q.hint+'</div>':''}
    ${q.hint?(q.gloss?'<p>'+q.gloss+'</p>':btn("clarify","有词没看懂","zquiet")):""}
    <h3>${q.q}</h3>${q.opts.map((x,i)=>btn("respond",x,"zopt",i)).join("")}
    <div class="zrow">${btn("respond","见过这题","zquiet",3)}${btn("respond","没把握","zquiet",4)}</div>`
  if(r){
    const t=a.tracks.find(t=>t.name===r.skill)
    const stop=t.done||t.due||r.status.includes("上限")||r.status.includes("隔日独立通过")||r.status.includes("待定")||r.status.includes("仍需帮助")
    const next=t.due?'下次验证 · '+new Date(t.due).toLocaleString("zh-CN",{month:"long",day:"numeric",hour:"2-digit",minute:"2-digit"})+' 起':
      r.status.includes('上限')?'本组综合题已连续通过，接下来用长文检验。':
      r.status.includes('待定')?'没有足够的新题，暂不判断。':''
    return `${back}<h2>${r.outcome}</h2>
      ${r.explanation?'<div class="zfeedback">'+r.explanation+'</div>':''}
      <h3>${r.skill}</h3>
      <p>${next||r.status}</p>
      ${r.method&&!t.due?'<div class="zfeedback">'+r.method.strategy+'</div>':''}
      ${stop?'<a class="zprimary" href="/">查看更新后的计划</a>':go}
      ${stop&&a.next?btn("explore","再练一项 · "+a.next,"zquiet"):''}`
  }
  return back
}
let pilotTimer
function pilotView(x){
  clearTimeout(pilotTimer)
  const home='<a href="/">‹ 返回首页</a>'
  const title='<div class="zrow">'+home+'<b>七日对照 · 原创短题</b></div>'
  const next=(label,op)=>btn(op,label,'zprimary')
  if(x.phase==='intro')return title+`<h2>两种选题方式，哪种更适合你？</h2><p>自愿参加。连续五轮，每轮先试四题，再学两段各 30 秒的讲解。24 小时后用四道新题检验，约需每天 5 分钟。记录答题、帮助和计时，可随时离开。离开讲解页会标记本轮中断。</p>`+(x.available?next('加入对照练习','joinPair'):'<a class="zprimary" href="/">先完成长文前测 →</a>')
  if(x.phase==='done'){
    const s=x.stats
    return title+'<h2>隔日陌生题表现</h2>'+['adaptive','fixed'].map((arm,i)=>{
      const a=s[arm]
      return `<h3>${i?'固定顺序':'按帮助反应选题'}</h3><p>${a.valid?a.right+' / '+a.valid+' 独立答对':'暂无有效作答'} · 缺测或排除 ${a.missing} / ${a.planned}</p><p>讲解 ${Math.round(a.ms/1000)} 秒 · 中断 ${a.interrupted} 次 · 见过 ${a.seen} 题 · 超时 ${a.timeout} 题</p>`
    }).join('')+`<p>${s.difference==null?'两组有效证据不足':'独立正确率差（按帮助反应组减固定组）'+(100*s.difference).toFixed(1)+' 个百分点。缺测按未通过计为 '+(100*s.conservative).toFixed(1)+' 个百分点。'}</p><p>等时完成 ${s.matched} / 5 轮。仅反映本次练习，不能据此判断提分。</p><a href="/">回到长文测练 →</a>`
  }
  if(x.due)return title+`<h2>第 ${x.day} 天 · ${x.phase==='rest'?'隔日新题':'首次练习'}</h2><p>${new Date(x.due).toLocaleString()} 起</p>`+next('检查是否到期','pairView')
  if(x.phase==='ready'||x.phase==='between')return title+'<h2>专注阅读 · 30 秒</h2>'+next(x.phase==='ready'?'开始第一段':'开始第二段','pairTeach')
  const until=performance.now()+Math.max(0,x.end-x.now)
  function countdown(){
    const el=document.querySelector('#pilot-clock')
    if(!el)return
    const left=until-performance.now()
    el.textContent=Math.max(0,Math.ceil(left/1000))+' 秒'
    if(left<=0&&!busy){send(x.phase==='lesson'?'pairView':'pairTimeout');return}
    pilotTimer=setTimeout(countdown,200)
  }
  pilotTimer=setTimeout(countdown,20)
  const timer='<span id="pilot-clock"></span>'
  if(x.phase==='lesson')return title+`<div class="zrow"><h2>第 ${x.number} 段</h2>${timer}</div><div class="zline">${x.teaching}</div>`+btn("pairHidden","中断本段","zquiet")
  return title+`<div class="zrow"><h3>第 ${x.day} 天 · ${x.phase==='delay'?'隔日验证':'初测'} ${x.number}/4</h3>${timer}</div><div class="zline">${x.text}</div>
  ${x.hint?'<div class="zfeedback">'+x.hint+'</div>':''}<h3>${x.q}</h3>
  ${x.opts.map((o,i)=>btn('pairAnswer',o,'zopt',i)).join('')}
  <div class="zrow">${btn('pairAnswer','见过这题','zquiet',3)}${btn('pairAnswer','没把握','zquiet',4)}</div>`
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&data?.pilot?.phase==='lesson'&&!busy)send('pairHidden')
})
function render() {
  if(data.pilot){
    root.innerHTML='<section class="zstudy">'+pilotView(data.pilot)+'</section>'
    window.scrollTo(0,0)
    return
  }
  if(data.explore||data.result||data.finished||location.hash==="#week"){
    root.innerHTML='<section class="zstudy">'+exploreView()+'</section>'
    window.scrollTo(0,0)
    return
  }
  const a = data.screening ? data : data.task,
    p = data.panel;
  if (!a || a.paused) {
    root.innerHTML = !p.active
      ? '<section class="zstudy"><h2>基础检查</h2>' +
        (p.screen.length === p.screenSize ? shortReport(p) : "还没完成") +
        '<a class="zprimary" href="/">回到阅读任务 →</a></section>'
      : '<div class="zstudy"><div class="zrow"><h2>' +
        (a?.paused ? "已保存进度" : "本次练习完成") +
        '</h2><a href="/">返回阅读 →</a></div></div>' +
        dashboard(p);
    return;
  }
  const screen = !!data.screening;
  const phase = a.probe ? "补基础" : a.help ? "给帮助" : a.phase;
  const wrong = !screen && !a.feedback && a.selected != null;
  const stages = [
    "自己试",
    a.probe ? "补基础" : "给帮助",
    "撤提示",
    "隔日验证",
  ];
  root.innerHTML = `<section class="zstudy">
 <div class="zrow">${screen ? "<b>短句检查　" + data.index + " / " + p.screenSize + "</b>" : "<b>第 " + (a.count + (a.feedback ? 0 : 1)) + ' 题　<span id="left"></span></b>'}${btn("pause", "暂停并保存", "zquiet")}</div>
 ${screen ? "<div class=screen-caption>Zuno 自编 · 答完看讲解</div>" : '<div class="zsteps">' + stages.map((t, k) => '<span class="' + (phase === t ? "here" : "") + '">' + (k + 1) + " " + t + "</span>").join("") + "</div>"}
 ${a.probe ? "<strong>基础探测 · " + a.name + "</strong>" : ""}<div class="zline">${a.line.replace(/\*([^*]+)\*/g, "<mark>$1</mark>")}</div>
 ${a.demo ? '<div class="zfeedback">' + a.demo + "</div>" : ""}
 <h3>${a.q}</h3>
 ${a.opts.map((t, k) => (a.feedback ? '<div class="zopt ' + (a.answer === t ? "correct" : k === a.selected ? "wrong" : "") + '">' + (a.answer === t ? "✓ " : "") + t + "</div>" : btn("answer", "AB"[k] + "　" + t, "zopt " + (a.selected === k ? "wrong" : ""), k))).join("")}
 ${screen ? btn("answer", "不确定", "zquiet", 2) : ""}
 ${
   a.feedback
     ? '<div class="zrow zverdict ok"><strong>' +
       a.feedback +
       "</strong>" +
       btn("next", "下一题 →", "zprimary") +
       "</div>"
     : wrong
       ? '<div class="zverdict"><strong>未答对 · 再看高亮线索</strong></div>'
       : ""
 }
 ${
   a.feedback || screen
     ? ""
     : '<div class="zrow zactions">' +
       (a.probe
         ? ""
         : a.help < 2
           ? btn("hint", a.help ? "看示范" : "给我线索")
           : btn("reveal", "看答案")) +
       btn("seen", "见过这题") +
       btn("skip", "跳过") +
       "</div>"
 }
</section>`;
  tick();
}
async function send(op, value) {
  if (busy) return;
  busy = true;
  toast.hidden = true;
  try {
    const r = await fetch("/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: op==="pairHidden",
      body: JSON.stringify({ action: "grow", op, rev: data?.rev, value }),
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    data = d;
    if (op === "answer" && !d.panel.active && !d.screening) {
      location.replace("/");
      return;
    }
    if (op === "pause") {
      const from = new URL(document.referrer || location.origin);
      location.replace(
        from.origin === location.origin && from.pathname === "/review.html"
          ? "/review.html"
          : "/",
      );
      return;
    }
    if (op !== "get") render();
  } catch (e) {
    toast.textContent = e.message;
    toast.hidden = false;
    if (!data) root.innerHTML = '<a href="/">返回阅读</a>';
  } finally {
    busy = false;
  }
}
function tick() {
  const el = document.querySelector("#left");
  if (!el) return;
  const n = Math.max(0, Math.ceil((data.task.deadline - Date.now()) / 1000));
  el.textContent = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  if (!n && !busy) send("pause");
}
root.onclick = (e) => {
  const b = e.target.closest("[data-op]");
  if (b)
    send(b.dataset.op, b.dataset.value === "" ? undefined : +b.dataset.value);
};
await send("get");
const arg = location.hash.slice(1);
if(arg==="week")location.replace("/")
else if(data&&arg==="pilot")await send("pairView")
else if(data&&["diagnose","explore"].includes(arg))await send("explore")
else if(data){
  if(+arg>0&&data.panel.active)await send("start",+arg)
  else render()
  history.replaceState(null,"","/grow.html")
}
setInterval(tick,500)
