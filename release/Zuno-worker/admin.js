import { eventText, groupOf } from "./insight.js";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const tf = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false });
const df = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });
const hf = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", hour12: false });
const fmtT = (t) => (t ? tf.format(new Date(t)) : "—");
const fmtD = (t) => df.format(new Date(t));
const fmtH = (t) => hf.format(new Date(t));
function ago(t, now) {
  if (!t) return "从未";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return "刚刚";
  if (s < 3600) return Math.floor(s / 60) + " 分钟前";
  if (s < 86400) return Math.floor(s / 3600) + " 小时前";
  return Math.floor(s / 86400) + " 天前";
}

function page(title, body, { nav = "", refresh = false } = {}) {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${refresh ? '<meta http-equiv="refresh" content="30">' : ""}<title>${esc(title)} · Zuno 内测后台</title>
<link rel="icon" type="image/svg+xml" href="/reader.svg"><link rel="stylesheet" href="/admin.css"></head>
<body class="admin"><header class="abar"><a class="brand" href="/admin"><img src="/reader.svg" width="28" height="28" alt="">Zuno 内测后台</a>
<span class="tag">只读 · 北京时间</span>${nav ? `<div class="anav">${nav}</div>` : ""}</header>
<main class="awrap">${body}</main></body></html>`;
}
const logout = '<form method="post" action="/admin/logout"><button type="submit" class="abtn">退出</button></form>';

export function loginPage(error) {
  const msg = { invalid: "管理口令不对，请重新输入。", missing: "服务端没有配置 ADMIN_TOKEN，后台暂不可登录。" }[error] || "";
  return page("登录", `<section class="acard login">
<h1>看试用过程</h1>
<p class="lead">这里显示每位试用者的进度摘要和操作时间线，只读，不能代改答案或进度。把每个想回答的问题写下来，复盘时对照时间线。</p>
<form method="post" action="/admin/login">
<label for="token">管理口令（部署时设置的 ADMIN_TOKEN）</label>
<input id="token" name="token" type="password" required autocomplete="current-password" placeholder="输入管理口令">
${msg ? `<p class="err" role="alert">${esc(msg)}</p>` : ""}
<button class="aprimary" type="submit">进入后台 →</button>
</form></section>`);
}

const stateTone = (stage) => {
  if (/练习中|测验中|小测中|暂停/.test(stage)) return "live";
  if (/前测完成|已复测/.test(stage)) return "done";
  if (/达标/.test(stage)) return "warn";
  return "idle";
};

export function listPage(people, now) {
  const activeToday = people.filter((p) => p.lastAt && fmtD(p.lastAt) === fmtD(now)).length;
  const totalEvents = people.reduce((n, p) => n + p.eventCount, 0);
  const nav = `<a class="alink" href="/admin/users.csv">导出用户 CSV</a>${logout}`;
  const rows = people
    .map((p) => {
      const s = p.summary;
      return `<tr>
<td><a class="who" href="/admin/user?id=${encodeURIComponent(p.id)}">${esc(p.label || "未命名试用者")}</a><small>${esc(p.batch || "未分批次")}</small></td>
<td><code>…${esc(p.tail || "????")}</code></td>
<td><span class="pill s-${stateTone(s.stage)}">${esc(s.stage)}</span></td>
<td>${fmtT(p.lastAt)}<small>${ago(p.lastAt, now)}</small></td>
<td>${s.pre ?? "—"}${s.post != null ? ` → ${s.post}${s.met ? " 达标" : ""}` : ""}</td>
<td>${s.independent} / 10</td>
<td>${s.practice.submissions}<small>词 ${s.practice.words}</small></td>
<td>${p.stats.logins}<small>${p.eventCount} 条事件</small></td>
<td><a class="go" href="/admin/user?id=${encodeURIComponent(p.id)}">看过程 →</a></td>
</tr>`;
    })
    .join("");
  const body = people.length
    ? `<div class="ahead"><div><h1>试用者</h1><p class="lead">${people.length} 位 · 今天活跃 ${activeToday} 位 · 事件 ${totalEvents} 条 · 每 30 秒刷新</p></div></div>
<section class="acard"><div class="twrap"><table class="atable">
<thead><tr><th>试用者</th><th>码尾号</th><th>当前阶段</th><th>最近活跃</th><th>前测 → 复测</th><th>独立通过</th><th>全科交卷</th><th>登录</th><th></th></tr></thead>
<tbody>${rows}</tbody></table></div>
<p class="hint mobhint">手机上表格可左右滑动，点姓名看完整过程。</p>
<p class="hint">点姓名进入个人时间线。码尾号用于对照发给了谁，完整试用码不入库也不显示。</p></section>`
    : `<section class="acard empty"><h1>还没有试用者</h1><p class="lead">在服务器终端运行下面两条命令，各生成一个试用码：</p>
<pre>node invite.js add "我自己" "第一批"
node invite.js add "四级备考" "第一批"</pre>
<p class="hint">把输出的 code 私聊发给对应的人。刷新本页即可看到账号。</p></section>`;
  return page("试用者", body, { nav, refresh: true });
}

function itemPills(items) {
  return `<div class="pills">${items
    .map((x) => {
      const tone = x.state === "独立通过" ? "ok" : x.state === "待验证" ? "mid" : x.state === "未测" ? "off" : "warn";
      return `<span class="pill p-${tone}" title="${esc(x.state)}">${esc(x.name)}<i>${esc(x.state)}</i></span>`;
    })
    .join("")}</div>`;
}

function eventList(events) {
  if (!events.length) return '<p class="hint">还没有事件记录。对方登录后的页面打开、练习与暂停都会出现在这里。</p>';
  let out = "", lastDay = "";
  for (const e of events) {
    const day = fmtD(e.at);
    if (day !== lastDay) {
      out += `<li class="evday"><b>${day}</b></li>`;
      lastDay = day;
    }
    out += `<li class="ev g-${groupOf(e.type)}"><time>${fmtH(e.at)}</time><span class="dot"></span><span class="et" title="${esc(e.type)}">${esc(eventText(e.type, e.data || {}))}</span></li>`;
  }
  return `<ol class="timeline">${out}</ol>`;
}

export function userPage({ person, s, stats, events, now }) {
  const name = person.label || "未命名试用者";
  const nav = `<a class="alink" href="/admin">← 全部试用者</a><a class="alink" href="/admin/events.csv?id=${encodeURIComponent(person.id)}">导出时间线 CSV</a>${logout}`;
  const examLine = s.pre == null
    ? "还没有完成前测"
    : `前测 ${s.pre}/10${s.post != null ? ` · 复测 ${s.post}/10${s.met ? " · 达标" : " · 未达标"}` : ""}`;
  const practiceLine = `已练词汇 ${s.practice.words} 个 · 今日 ${s.practice.today} 项${s.practice.paused ? ` · 暂停 ${s.practice.paused} 个` : ""}${s.practice.task ? ` · 进行中 ${esc(s.practice.task)}` : ""}`;
  const body = `<div class="ahead"><div><a class="crumb" href="/admin">← 试用者</a><h1>${esc(name)} <small>${esc(person.batch || "未分批次")}</small></h1>
<p class="meta">码尾 <code>…${esc(person.tail || "????")}</code> · 建档 ${fmtT(person.created)} · 最近登录 ${fmtT(person.lastLogin)} · 最近活跃 ${fmtT(stats.lastAt)}（${ago(stats.lastAt, now)}）</p></div></div>

<section class="kpis">
<article class="acard kpi"><small>当前阶段</small><strong>${esc(s.stage)}</strong><span>${esc(examLine)}</span></article>
<article class="acard kpi"><small>阅读独立通过</small><strong>${s.independent} <i>/ 10</i></strong><span>首次独立通过 ${s.passed}/10 · 今天 ${s.today}</span></article>
<article class="acard kpi"><small>基础小测</small><strong>${s.screen.done} <i>/ ${s.screen.total} 题</i></strong><span>${s.screen.done ? `答对 ${s.screen.ok} 题` : "尚未开始"}</span></article>
<article class="acard kpi"><small>全科练习</small><strong>${s.practice.submissions} <i>次交卷</i></strong><span>${esc(practiceLine)}</span></article>
</section>

<section class="acard">
<h2>阅读掌握度（10 项）</h2>
${itemPills(s.items)}
<p class="hint">${s.growPaused ? `阅读练习暂停中${s.growMinutes ? ` · 本轮选 ${s.growMinutes} 分钟` : ""} · ` : ""}专项完成 ${s.groups} 组${s.recalling ? " · 隔日回忆中" : ""}${s.exam ? " · 限时测验进行中" : ""}。分数只是 10 题正确数，不能换算成四级总分。</p>
</section>

<section class="acard">
<h2>使用过程摘要</h2>
<div class="facts">
<div><b>${stats.logins}</b><span>登录</span></div>
<div><b>${stats.views}</b><span>打开页面</span></div>
<div><b>${stats.growAnswers}</b><span>阅读练答（对 ${stats.growOk}）</span></div>
<div><b>${stats.help}</b><span>线索 / 提示</span></div>
<div><b>${stats.lookups}</b><span>查词</span></div>
<div><b>${stats.skip + stats.seen + stats.reveal}</b><span>跳过 / 见过 / 看答案</span></div>
<div><b>${stats.pauses}</b><span>暂停</span></div>
<div><b>${stats.total}</b><span>事件总数</span></div>
</div>
</section>

<section class="acard">
<h2>学习时间线 <small>最近在前 · ${events.length < stats.total ? `显示最近 ${events.length} 条，共 ${stats.total} 条` : `${events.length} 条`}</small></h2>
${eventList(events)}
</section>`;
  return page(name, body, { nav });
}
