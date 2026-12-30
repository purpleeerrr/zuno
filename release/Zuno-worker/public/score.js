import { dashboard, navigation } from "./panel.js";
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
    '<div class="land"><div class="eyebrow">邀请试用　/　原创阅读</div><h1>' +
    title +
    "</h1><div>" +
    sub +
    "</div></div>"
  );
}
function home() {
  const z = d.results.at(-1);
  if (d.pre == null) {
    if (z && !newRound && !d.needHard) return report(z);
    const { screen, screenSize } = d.panel;
    const sample = !d.needHard && screen.length < screenSize
      ? `<a href="/grow.html#diagnose">${screen.length ? "继续小测" : "先体验小测"} · ${screenSize} 题</a>`
      : "";
    return (
      '<section class="start-guide">' + banner(
        d.needHard ? "换一套新题" : newRound && z?.ceiling ? "换一套新卷再测" : "先测阅读水平",
        d.needHard
          ? "上次答对 " + d.screen + " 题，重新确定起点"
          : newRound && z?.ceiling
            ? "上一轮已到难卷上限，换卷复核起点。"
            : "交卷后练弱项，<wbr>第 7 天换卷复测。",
      ) +
      '<section class="board dashboard">' +
      '<div class="task"><div><h2>选一个连续时段</h2></div><div class="choice">' +
      [15, 20, 30]
        .map((t) => b("limit:" + t, t + " 分钟", limit === t ? "on" : ""))
        .join("") +
      '</div></div><div class="launch">' +
      b("start", "开始前测 · 2 篇 10 题　→") + sample +
      "</div></section></section>" +
      (d.summaries.some((x) => x.n)
        ? '<div class="saved">✓　上次练习进度已保留</div>'
        : "")
    );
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
      b("start", "开始复测 · " + d.limit + " 分钟 →") +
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
    '><summary><h2>阅读技巧专项</h2><small>' +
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
      z.ceiling ? "已达到难卷上限" : z.met ? "达到本轮目标" : "本轮已完成",
      z.ceiling
        ? "换一套新卷继续验证"
        : "每套 10 题　·　" +
            (z.post > z.pre
              ? "多答对 " + (z.post - z.pre) + " 题"
              : z.post === z.pre
                ? "正确数持平"
                : "少答对 " + (z.pre - z.post) + " 题"),
    ) +
    '<section class="board dashboard">' +
    (z.ceiling ? "" : track(3, z)) +
    '<div class="scores"><div>前测<strong>' +
    z.pre +
    "/10</strong></div><span>→</span><div>复测<strong>" +
    (z.post ?? "—") +
    '/10</strong></div></div><div class="next">' +
    b("again", "开启新一轮", "flat") +
    b("review", "回原文找证据 →") +
    "</div></section>" +
    recall()
  );
}
function popup(html) {
  modal.innerHTML = b("close", "×", "close") + html;
  if (!modal.open) modal.showModal();
}
let away = false;
function exam() {
  if (away) return `<section class="board exam-away"><h1>测验仍在计时</h1>
    <p>已保存 ${Object.keys(d.exam.answers).length} / 10 题 · 剩余 <strong id="timer"></strong></p>
    ${b("rejoin","继续答题 →")} ${b("replace","作废本卷并返回首页","flat")}</section>`;
  const a = d.exam,
    p = a.parts[part];
  return `<div class="examtop">${b("away","‹ 暂离","flat")}<b>${d.retest ? "复测" : "前测"}</b>${[0, 1].map((i) => b("part:" + i, "文章 " + (i + 1), part === i ? "primary" : "flat")).join("")}<small>已答 ${Object.keys(a.answers).length}/10</small><strong id="timer"></strong></div><div class="paper"><div class="read">${e(p.txt)}</div><div>${p.qs.map(({ q, opts }, j) => `<h3>${j + part * 5 + 1}. ${e(q)}</h3>${opts.map((v, k) => b("mark:" + (j + part * 5) + ":" + k, "<i>" + "ABCD"[k] + "</i>" + e(v), "opt " + (a.answers[j + part * 5] === k ? "chosen" : ""))).join("")}`).join("")}</div></div><div class="next">${b("replace", "见过材料，作废换卷", "flat")}${part === 1 ? b("submit", "确认交卷") : b("part:1", "下一篇 →")}</div>`;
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
    .filter((q) => q.picked !== q.key);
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
    ? '<p>原文线索</p><div class="passage"><mark>' +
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
    "" +
    "</div>";
  $("#bridge").scrollIntoView({ block: "nearest" });
}
function dictionary() {
  return `<form><input id="word" aria-label="查词" placeholder="输入英文单词，例如 afford" autocomplete="off"><button class="primary">查词</button></form><div id="entry"></div>`;
}
function entry(){
 const w=d.word;
 $("#entry").innerHTML=w?'<h2>'+e(w.word)+'</h2><p>'+e(w.meaning)+'</p>':"试用词表暂无此词";
}
function library(){
 return b("home","‹ 返回阅读测练","flat")+ '<section class="board"><h1>试用词表</h1>'+dictionary()+'<a href="/words.html">全部试用词 ›</a></section>';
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
      root.querySelector(".start-guide") ? "beforeend" : "afterbegin",
      dashboard(d.panel, false, newRound) +
        (view === "scored"
          ? b("leave", "今天只测，稍后再练", "flat leave")
          : ""),
    );
    root.insertAdjacentHTML(
      "beforeend",
      '<a class="morestudy" href="/review.html"><img alt="" src="/reader.svg"><div><strong>全科复习</strong></div><span>去练习 →</span></a>',
    );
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

  if (k === "limit") limit = num;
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
  if (k === "mark") {
    const top = $(".read").scrollTop;
    await post(k, { k: num, value: +m });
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
