import { dashboard, navigation } from "./panel.js";
navigation("review");
const $ = (q) => document.querySelector(q),
  root = $("main"),
  dialog = $("dialog");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const button = (cmd, text, cls = "primary") =>
  '<button data-do="' +
  esc(cmd) +
  '" class="' +
  cls +
  '">' +
  text +
  "</button>";
const link = (u, t) =>
  '<a target="_blank" rel="noreferrer" href="' + esc(u) + '">' + t + " ↗</a>";
const ABC = "ABCDEFGHIJKLMNOPQRST";
const name = (k) =>
  state.menus.find((x) => x.kind === k.split("/")[0])?.name || k;
const info = (id) => {
  if(!id.startsWith("word"))return "原创试题";
  if (id.startsWith("word")) return "";
  const [, code, n] = id.split("/");
  return code
    ? code.slice(0, 4) +
        "." +
        code.slice(4, 6) +
        " · 第 " +
        code[7] +
        " 套" +
        (n === "all" ? " · 全卷" : n != null ? " · 第 " + (+n + 1) + " 段" : "")
    : "";
};
const mm = (s) =>
  Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
const isEssay = (k) => k === "write" || k === "translate";
let state,
  rev,
  archive = null,
  revision = "",
  busy = false,
  saveTimer,
  toastTimer,
  chain = Promise.resolve(),
  invalid = false;
const cache=document.querySelector('meta[name="zuno-user"]')?sessionStorage:localStorage;
const user=document.querySelector('meta[name="zuno-user"]')?.content;
if(user && cache.getItem("zunoUser")!==user){cache.clear();cache.setItem("zunoUser",user)}
let chosen = Number(cache.getItem("reviewMinutes")) || 15;
let clock = JSON.parse(cache.getItem("reviewClock") || "null");
function notify(t) {
  const el = $("#toast");
  el.hidden = false;
  el.textContent = t;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3100);
}
function request(op, props = {}) {
  const send = async () => {
    if (invalid) throw Error("另一个窗口更新了进度，请刷新");
    const resp = await fetch("/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: ["withdraw", "restore"].includes(op) ? "records" : "practice",
        op,
        rev,
        ...props,
      }),
      keepalive: op === "save",
    });
    const json = await resp.json();
    if (!resp.ok) {
      if (json.error?.includes("窗口")) invalid = true;
      throw Error(json.error);
    }
    rev = json.rev;
    return json;
  };
  const r = chain.then(send);
  chain = r.catch(() => {});
  return r;
}
function history() {
  return state.history
    .map((r) =>
      button(
        "past:" + r.index,
        "<span>" +
          name(r.kind) +
          "　" +
          info(r.id) +
          "</span><small>" +
          (r.day === state.t ? "今天" : state.t - r.day + " 天前") +
          (r.retry ? " · 重练" : "") +
          "</small><strong>" +
          (r.total
            ? r.right + " / " + r.total
            : r.revised
              ? "已修改"
              : "已写") +
          " ›</strong>",
        "record",
      ),
    )
    .join("");
}
const sections = {
  word: [
    "词汇",
    ["word"],
    "词",
    '<rect x="8" y="8" width="29" height="31" rx="4" transform="rotate(-11 23 23)"/><rect x="15" y="10" width="28" height="32" rx="4" fill="white"/><path d="M22 34l7-17 7 17m-11-5h8"/>',
  ],
  listen: [
    "听力",
    ["listen"],
    "段",
    '<path d="M6 29v-6a18 18 0 0136 0v6" fill="none"/><rect x="4" y="22" width="12" height="18" rx="5"/><rect x="32" y="22" width="12" height="18" rx="5"/><path d="M21 26v5m5-9v13"/>',
  ],
  read: [
    "阅读",
    ["bank", "match", "read"],
    "篇",
    '<path d="M3 10q11-4 21 2 10-6 21-2v28q-11-4-21 2-10-6-21-2z"/><path d="M24 12v28M9 18l9 1m-9 6 9 1m11-7 10-1m-10 8 10-1"/>',
  ],
  translate: [
    "翻译",
    ["translate"],
    "题",
    '<path d="M5 7h27v24H14l-9 7z"/><path d="M11 15h14m-7-4v4m-5 1q3 7 11 10m-2-10q-3 7-10 10"/><circle cx="33" cy="32" r="13" fill="white"/><path d="M28 38l5-13 5 13m-8-4h6"/>',
  ],
  write: [
    "写作",
    ["write"],
    "篇",
    '<path d="M7 33L33 7q3-3 6 0l3 3q3 3 0 6L16 42l-11 2z"/><path d="M7 33l9 9M29 11l9 9M25 42h17M6 40l3 3"/>',
  ],
};
const cues = {
  word: "每组 5 词",
  listen: "每次 1 段",
  bank: "每篇 10 题",
  match: "每篇 10 题",
  read: "每篇 5 题",
  translate: "每次 1 段",
  write: "120–180 词",
};
function unfinished() {
  return state.task ? [state.task.taskId, ...state.paused] : state.paused;
}
function meter(key) {
  const [title, types, unit, icon] = sections[key];
  const menus = state.menus.filter((m) => types.includes(m.kind));
  const sum = (prop) => menus.reduce((n, m) => n + m[prop], 0);
  const n = sum("done"),
    all = sum("count");
  const pct = !all
    ? "—"
    : n > 0 && n * 100 < all
      ? "&lt;1%"
      : Math.floor((n * 100) / all) + "%";
  const paused = unfinished().some((id) => types.includes(id.split("/")[0]));
  return button(
    "section:" + key,
    `<span class="dial">
    <svg class="arc" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="46" pathLength="100" stroke-dasharray="${all ? (n * 100) / all : 0} 100"/>
    </svg>
    <svg class="symbol" viewBox="0 0 48 48" aria-hidden="true">${icon}</svg>
    <strong>${pct}</strong></span>
    <b>${title}<span aria-hidden="true"> ›</span></b>
    <span class="fraction">${n} / ${all} ${unit}</span>
    ${paused ? '<span class="unfinished">可继续</span>' : ""}`,
    "course " + key + "-course",
  );
}
function home() {
  const resume = unfinished()[0],
    id = resume || state.next;
  const due = state.wordDue || state.due.length;
  const caption = resume ? "Zumi 陪你接着练" : due ? "Zumi 陪你复习" : "Zumi 推荐";
  return `<div class="hub-head"><h1>今天练什么？</h1><span>今日完成 ${state.events.length} 组</span></div>
    <section class="catalog">
    <div class="catalog-title"><h2>选择板块</h2>${button("coverage", "已练比例 ⓘ", "metric")}</div>
    <div class="courses">${["word","translate","write"].map(meter).join("")}</div>
    </section>
    <a class="due-link" href="/">原创阅读 · 小测与前测 <span>去测练 ›</span></a><section class="return-strip">
      <img src="/reader.svg" alt=""><div><span>${caption}</span><b>${name(id)} · ${info(id) || cues[id.split("/")[0]]}</b></div>
      ${button(resume ? "resume:" + id : "go", resume ? "继续练习 →" : "开始练习 →")}
    </section>
    ${due ? `<a class="due-link" href="#due">今日待复习　${state.wordDue} 个生词 · ${state.due.length} 组错题 <span>去复习 ›</span></a>` : ""}
    ${dashboard(state.panel, true)}`;
}
function back(title) {
  return `<a class="hub-back" href="/review.html">‹ 全科复习</a><h1>${title}</h1>`;
}
function budget() {
  return `<div class="duration"><h2>本次练习时长</h2><div class="choice">
    ${[5, 15, 30, 60].map((n) => button("time:" + n, n + " 分", chosen === n ? "on" : "")).join("")}
    <input id="budget" type="number" min="1" max="120" placeholder="自定" aria-label="自定复习分钟" value="${[5, 15, 30, 60].includes(chosen) ? "" : chosen}">
    </div></div>`;
}
function wordShelf() {
  const stats = state.wordStats
    .filter(([, n]) => n)
    .map(([label, n]) => `<span>${label} <b>${n}</b></span>`)
    .join("");
  return `<section class="vocab-plan"><h2>核心词优先</h2>
 ${stats ? `<div class="word-stats">${stats}</div>` : ""}
 <details><summary>选词与独立验证规则</summary>
 <p>优先复习到期的错词和提示词。新词先练 21 个阅读核心词。</p>
 <p>先独立选词义。卡住时可缩到两项，再看示范。至少相隔 24 小时，在两个不同的新句子中首次无帮助答对，才记为独立通过。没有新例句时只练识义。</p></details></section>`;
}
function section(key) {
  const [title, types, unit] = sections[key];
  const paused = unfinished().filter((id) => types.includes(id.split("/")[0]));
  const tasks = state.menus
    .filter((m) => types.includes(m.kind))
    .map((m) => {
      const saved = paused.find(
        (id) => id.split("/")[0] === m.kind && !id.endsWith("/all"),
      );
      if (m.kind === "word" && state.olderWord)
        return (
          button(
            paused.includes("word/core") ? "resume:word/core" : "core",
            "<b>核心词练习</b><strong>" +
              (paused.includes("word/core") ? "继续" : "开始") +
              " →</strong>",
            "lesson-row",
          ) +
          button(
            "resume:word",
            "<b>上次的词组</b><strong>继续 →</strong>",
            "lesson-row",
          )
        );
      const title = m.kind === "listen" ? "分段精听" : m.name;
      const label = `<span><b>${title}</b>　${cues[m.kind]}</span><span class="tally">${m.done} / ${m.count} ${unit}</span>`;
      if (!m.count && !saved)
        return `<div class="lesson-row">${label}<span>试卷已预留</span></div>`;
      return button(
        saved ? "resume:" + saved : "kind:" + m.kind,
        label + "<strong>" + (saved ? "继续" : "开始") + " →</strong>",
        "lesson-row",
      );
    })
    .join("");
  const albums = state.records
    .map((id) =>
      button(
        "track:" + id,
        `<span class="playmark">▶</span><span>${id.slice(0, 4)}.${id.slice(4, 6)}<small>第 ${id.at(-1)} 套${paused.includes("listen/" + id + "/all") ? " · 续听" : ""}</small></span>`,
        "album",
      ),
    )
    .join("");
  return (
    back(title) +
    (key === "word" ? wordShelf() : "") +
    budget() +
    `<section class="lesson-list">${tasks}</section>` +
    (key === "listen"
      ? `<div class="spread shelf"><h2>整套真题原声</h2><small>每套 25 题</small></div><div class="albums">${albums}</div>`
      : "") +
    (key === "read"
      ? '<a class="due-link" href="/">阅读前测与复测 <span>去测练 ›</span></a>'
      : "") +
    (key === "word"
      ? '<a class="due-link" href="/words.html">试用词表 <span>查词与收藏 ›</span></a>'
      : "")
  );
}
function duePage() {
  return (
    back("今日待复习") +
    budget() +
    (state.wordDue
      ? button(
          "kind:word",
          "到期生词 · " + state.wordDue + " 词　→",
          "lesson-row",
        )
      : "") +
    state.due
      .map((id) =>
        button(
          "retry:" + id,
          "重练 · " + name(id) + "　" + info(id) + " →",
          "lesson-row",
        ),
      )
      .join("")
  );
}
function recordsPage() {
  const rows = state.manageable.map((r) => {
    const label = (r.withdrawn ? "已撤销 · " : "") + r.label;
    const date = r.at ? new Date(r.at).toLocaleDateString("zh-CN") : "";
    const action = r.locked
      ? "已有新进度"
      : button(
          (r.withdrawn ? "restore:" : "withdraw:") + r.key,
          r.withdrawn ? "恢复" : "撤销",
          "flat",
        );
    return `<div class="entry-row"><span>${label}<small>${date}</small></span>${action}</div>`;
  });
  return (
    back("学习记录") +
    (user?'<form id="logout" method="post" action="/logout"><button class="flat">退出登录</button></form>':"")+
    (state.pins?.length?'<h2 class="shelf">手动加入复习</h2><section class="log">'+state.pins.map(w=>'<div class="entry-row">'+esc(w)+button("unpin:"+w,"撤销加入","flat")+'</div>').join("")+'</section>':"")+
    (rows.length
      ? '<h2 class="shelf">测练记录</h2><section class="log">' +
        rows.join("") +
        "</section>"
      : "") +
    '<h2 class="shelf">全科练习 · 今日完成 ' +
    state.events.length +
    " 组</h2>" +
    (state.history.length
      ? '<section class="log">' + history() + "</section>"
      : "<p>还没有交卷记录</p>")
  );
}
function browse() {
  const key = location.hash.slice(1);
  if (key === "records") return recordsPage();
  if (key === "due" && (state.wordDue || state.due.length)) return duePage();
  return ["word","translate","write"].includes(key) ? section(key) : home();
}
function markWords(text) {
  return esc(text).replace(
    /[A-Za-z][a-zA-Z'-]*/g,
    (w) => '<span data-en="' + w + '">' + w + "</span>",
  );
}
function passage(a) {
  if (a.kind === "match")
    return Object.entries(a.paras)
      .map(
        ([k, p]) =>
          '<p id="para-' + k + '"><b>' + k + "</b> " + markWords(p) + "</p>",
      )
      .join("");
  if (a.kind === "bank")
    return markWords(a.text).replace(/\b(2[6-9]|3[0-5])\b/g, (_, n) =>
      button(
        "jump:" + n,
        n + " " + esc(a.opts[ABC.indexOf(a.answers[n])] || "____"),
        "gap",
      ),
    );
  return markWords(a.text);
}
function choices(a, q) {
  const selected = a.answers[q.n];
  let opts = q.opts || a.opts;
  if (a.kind === "match") opts = Object.keys(a.paras);
  return (
    '<article id="q' +
    q.n +
    '"><h3><b>' +
    q.n +
    "</b> " +
    (q.q ? esc(q.q) : a.kind === "bank" ? "选出填入空格的词" : "") +
    '</h3><div class="answers ' +
    (a.kind === "match" ? "letters" : "") +
    '">' +
    opts
      .map((v, j) =>
        button(
          "pick:" + q.n + ":" + ABC[j],
          (a.kind === "match" ? "" : "<i>" + ABC[j] + "</i>") + esc(v),
          "opt " + (selected === ABC[j] ? "chosen" : ""),
        ),
      )
      .join("") +
    button(
      "pick:" + q.n + ":?",
      "不会",
      selected === "?" ? "chosen unsure" : "unsure",
    ) +
    "</div></article>"
  );
}
function sound(a) {
  return (
    '<div class="player"><div class="spread"><b>' +
    (a.taskId.endsWith("all")
      ? "整套原声"
      : a.qs[0].n < 8
        ? "短篇新闻"
        : a.qs[0].n < 16
          ? "长对话"
          : "听力篇章") +
    "</b><small>第 " +
    a.qs[0].n +
    "–" +
    a.qs.at(-1).n +
    " 题</small></div>" +
    '<audio preload="metadata" src="/recording/' +
    a.id +
    '.mp3"></audio><div class="controls">' +
    button("play", "▶", "round") +
    '<input type="range" min="0" max="' +
    (a.end - a.start) +
    '" value="0" step=".1" aria-label="播放位置"><time></time></div><div class="spread">' +
    button("back", "↶ 退 5 秒", "flat") +
    button("replay", "从头听", "flat") +
    link(a.audio, "原始 MP3") +
    "</div>" +
    (a.segments.length > 1
      ? '<div class="seek">' +
        a.segments
          .map((x) =>
            button(
              "seek:" + x.start + ":" + x.from,
              x.from + "–" + x.to,
              "seekto",
            ),
          )
          .join("") +
        "</div>" +
        (a.result
          ? button(archive ? "closepast" : "done", "返回复习", "flat soundexit")
          : button("pause", "保存进度并退出", "flat soundexit"))
      : "") +
    "</div>"
  );
}
function setupSound(a) {
  const player = $("audio");
  if (!player) return;
  const range = $(".controls input"),
    play = $('[data-do="play"]');
  const update = () => {
    if (!player.isConnected) return;
    const buttons = document.querySelectorAll(".seekto");
    if (buttons.length) {
      const active = a.segments.findLastIndex(
        (x) => x.start <= player.currentTime + 0.01,
      );
      buttons.forEach((el, i) => el.classList.toggle("now", i === active));
    }
    const pos = Math.max(0, Math.min(a.end, player.currentTime) - a.start);
    range.value = pos;
    $("time").textContent = mm(pos) + " / " + mm(a.end - a.start);
  };
  function ready() {
    if (!player.isConnected) return;
    const pos =
      archive || a.result || a.pos >= a.end - 0.4
        ? a.start
        : Math.max(a.start, a.pos);
    player.currentTime = pos;
    update();
  }
  if (player.readyState) ready();
  else player.onloadedmetadata = ready;
  player.ontimeupdate = () => {
    if (player.currentTime >= Number(player.dataset.until || a.end)) {
      player.pause();
      delete player.dataset.until;
    }
    update();
  };
  player.onplay = () => (play.textContent = "Ⅱ");
  player.onpause = () => {
    play.textContent = "▶";
    if (!busy && !archive && !a.result && player.isConnected) saveSoon();
  };
  player.onerror = () => notify("录音加载失败，请检查本地原文件");
  range.oninput = () => {
    delete player.dataset.until;
    player.currentTime = a.start + Number(range.value);
    update();
  };
  update();
}
function keyText(a, q, k) {
  if (k === "?") return "不会";
  if (a.kind === "match") return k + " 段";
  return k + "　" + (q.opts || a.opts)[ABC.indexOf(k)];
}
function feedback(a) {
  const r = a.result;
  const rows = [...a.qs].sort(
    (l, h) =>
      Number(l.key === a.answers[l.n]) - Number(h.key === a.answers[h.n]),
  );
  return (
    '<div class="resulthead"><strong>' +
    r.right +
    " / " +
    r.total +
    "</strong><span>" +
    (a.kind === "word"
      ? "答对词数 · 独立情况见每词结果"
      : r.wrong.length
        ? "明天再练 " + r.wrong.length + " 题"
        : "这组全部答对") +
    "</span></div>" +
    rows
      .map((q) => {
        const ok = q.key === a.answers[q.n];
        const replay = a.cues
          ? button("question:" + q.n, "↶ 重听提问", "flat hear")
          : "";
        const quote = a.kind === "match" ? a.paras[q.key] : q.anchor;
        const bank =
          a.kind === "bank"
            ? a.text.split(new RegExp("\\b" + q.n + "\\b"))
            : null;
        const context = bank
          ? "<p>…" +
            markWords(bank[0].slice(-72)) +
            " <mark>" +
            esc(a.opts[ABC.indexOf(q.key)]) +
            "</mark> " +
            markWords(bank[1]?.slice(0, 75)) +
            "…</p>"
          : "";
        return (
          '<article class="feedback" id="q' +
          q.n +
          '"><h3><b>' +
          q.n +
          "</b> " +
          markWords(q.q || "") +
          "</h3>" +
          (q.outcome ? "<strong>" + q.outcome + "</strong>" : "") +
          replay +
          context +
          (ok ? "" : "<del>" + esc(keyText(a, q, a.answers[q.n])) + "</del>") +
          "<strong>✓ " +
          esc(keyText(a, q, q.key)) +
          "</strong>" +
          (quote ? "<blockquote>" + markWords(quote) + "</blockquote>" : "") +
          (a.kind === "word"
            ? button((state.pins?.includes(q.q)?"unpin:":"pin:") + q.q,state.pins?.includes(q.q)?"撤销加入":"今天再练","flat")
            : "<p>" + markWords(q.why) + "</p>") +
          "</article>"
        );
      })
      .join("")
  );
}
function essay(a) {
  const words = (a.draft.match(/[a-z]+(?:['-][a-z]+)*/gi) || []).length;
  return (
    '<section class="textwork"><div class="prompt">' +
    markWords(a.text) +
    "</div>" +
    (!a.result
      ? '<div class="spread"><h3>我的答案</h3><span id="wc">' +
        words +
        ' 词</span></div><textarea maxlength="6000" id="answer" lang="en" placeholder="在这里写英文，草稿会自动保存">' +
        esc(a.draft) +
        "</textarea>"
      : "<h3>我的答案 · " +
        words +
        " 词" +
        (a.kind === "write"
          ? words < 120
            ? " · 距 120 词还差 " + (120 - words) + " 词"
            : words > 180
              ? " · 超出 " + (words - 180) + " 词"
              : " · 字数达标"
          : "") +
        '</h3><p class="draft">' +
        esc(a.draft) +
        '</p><h3>对照参考 · 自评</h3><div class="reference">' +
        markWords(a.ref) +
        "</div><h3>修改稿</h3>" +
        (archive
          ? '<p class="draft">' + esc(revision || "未修改") + "</p>"
          : '<textarea id="revision" lang="en" maxlength="6000">' +
            esc(cache.getItem("revision:" + a.taskId) ?? a.draft) +
            "</textarea>")) +
    "</section>"
  );
}
let wordIndex;
function wordCard(a) {
  if (wordIndex == null) {
    const open = a.qs.findIndex((q) => !a.answers[q.n]);
    wordIndex = open < 0 ? a.qs.length - 1 : open;
  }
  const q = a.qs[wordIndex],
    last = wordIndex === a.qs.length - 1;
  const step =
    q.help === 2 ? "对照示范" : q.help ? "缩小范围" : q.stage || "识义练习";
  const context = q.scene
    ? '<p class="word-context">' + esc(q.scene) + "</p>"
    : "";
  const support =
    q.cue && !q.model
      ? '<p class="word-model">' + esc(q.cue) + "</p>"
      : q.model
        ? '<p class="word-model">' + esc(q.model.split(" · ")[0]) + "</p>"
        : "";
  return `<div class="spread meter"><strong id="answered">第 ${wordIndex + 1} / ${a.qs.length} 词</strong><span id="status">自动保存</span></div>
  <div class="word-track">${a.qs.map((v, i) => button("jumpword:" + i, i + 1, i === wordIndex ? "here" : a.answers[v.n] ? "filled" : "blank")).join("")}</div>
  <div class="cue-row">${step} · ${q.band || "复习词"}${false ? " · 样本 " + q.frequency + "/32 篇" : ""}</div>
  <article id="q${q.n}"><h3>${esc(q.q)}</h3>${context}${support}
  <div class="word-question">${q.scene ? "这个词在句中是什么意思？" : "选出对应的词义"}</div><div class="answers">${q.opts.map((opt, i) => (q.keep && !q.keep.includes(ABC[i]) ? "" : button("pick:" + q.n + ":" + ABC[i], "<i>" + ABC[i] + "</i>" + esc(opt), "opt " + (a.answers[q.n] === ABC[i] ? "chosen" : "")))).join("")}</div>
  <div class="word-actions">${q.model ? "" : button("hint:" + q.n, q.help ? "看词义示范" : "给我提示", "flat")}
   ${button("pick:" + q.n + ":?", "不会", a.answers[q.n] === "?" ? "flat chosen" : "flat")}
   ${last ? button("grade", "核对答案 →") : button("jumpword:" + (wordIndex + 1), "下一词 →")}</div></article>`;
}
function work(a) {
  const scored = !!a.result,
    writing = isEssay(a.kind),
    audio = a.kind === "listen";
  const count = Object.keys(a.answers).length;
  const aside = audio
    ? sound(a)
    : !writing && a.kind !== "word"
      ? '<div class="passagearea">' + passage(a) + "</div>"
      : "";
  const last = archive
    ? button("closepast", "返回学习记录")
    : scored
      ? button("done", "返回全科复习", "flat") +
        (clock?.left <= 0
          ? ""
          : button("next", "接着练 · " + name(state.next) + " →"))
      : button("grade", writing ? "对照参考 →" : "核对答案 →");
  return (
    '<div class="spread top"><div><b>' +
    name(a.kind) +
    "</b>　<small>" +
    info(a.taskId) +
    (a.retry ? " · 错题重练" : a.seen ? " · 做过的材料" : "") +
    "</small></div>" +
    (!archive && !scored
      ? '<span id="clock"></span>' + button("pause", "保存并返回", "flat")
      : archive ? button("closepast","‹ 学习记录","flat") : button("done","‹ 全科复习","flat")) +
    "</div>" +
    '<section class="board lesson ' +
    (a.kind === "read" ? "reading" : a.kind) +
    '">' +
    (aside ? "<aside>" + aside + "</aside>" : "") +
    '<div class="right">' +
    (writing
      ? essay(a)
      : a.kind === "word" && !scored
        ? wordCard(a)
        : scored
          ? feedback(a)
          : '<div class="spread meter"><strong id="answered">已答 ' +
            count +
            " / " +
            a.qs.length +
            '</strong><span id="status">自动保存</span></div>' +
            a.qs.map((q) => choices(a, q)).join("")) +
    '<div class="finish">' +
    (a.kind === "word" && !scored ? "" : last) +
    "</div>" +
    (scored && a.url
      ? '<div class="citations">' +
        link(a.url, "原卷") +
        "　" +
        (audio ? link(a.check, "听力原文与解析") : link(a.pdf, "参考解析")) +
        "</div>"
      : "") +
    "</div></section>"
  );
}
function paint() {
  const a = archive || (!landing && state.task);
  $("#toast").hidden = true;
  root.className = a ? "work" : "hub";
  const current = location.hash === "#records" ? "records" : "review";
  for (const link of document.querySelectorAll("nav [data-area]")) {
    if (link.dataset.area === current)
      link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  }
  root.innerHTML = state.exam
    ? '<a href="/">返回进行中的限时测验 →</a>'
    : a
      ? work(a)
      : browse();
  if (a?.kind === "listen") setupSound(a);
  window.scrollTo(0, 0);
  if (
    a?.kind === "listen" &&
    !a.result &&
    a.pos > a.start + 10 &&
    a.segments.length > 1
  ) {
    const group = a.segments.findLast((seg) => seg.start <= a.pos);
    if (group) $("#q" + group.from)?.scrollIntoView({ block: "start" });
  }
  tick(false);
}
function payload() {
  const a = state.task;
  return {
    id: a.taskId,
    answers: { ...a.answers },
    draft: $("#answer")?.value,
    seconds: clock?.left,
    pos: $("audio")?.currentTime,
  };
}
function saveSoon() {
  clearTimeout(saveTimer);
  if (landing || archive || !state?.task || state.task.result) return;
  saveTimer = setTimeout(
    () => saveNow().catch((err) => notify(err.message)),
    190,
  );
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (landing || archive || !state?.task || state.task.result) return;
  const snap = payload();
  await request("save", snap);
  if ($("#status")) $("#status").textContent = "已保存";
}
function startClock() {
  const v = $("#budget")?.value ? Number($("#budget").value) : chosen;
  if (!Number.isInteger(v) || v < 1 || v > 120)
    throw Error("请填写 1 到 120 分钟");
  chosen = v;
  cache.setItem("reviewMinutes", v);
  clock = { left: v * 60 };
  cache.setItem("reviewClock", JSON.stringify(clock));
}
function tick(sub = true) {
  if (!$("#clock") || !clock) return;
  if (sub && !document.hidden && !dialog.open && clock.left > 0) {
    clock.left--;
    cache.setItem("reviewClock", JSON.stringify(clock));
  }
  $("#clock").textContent = clock.left ? mm(clock.left) : "时间到 · 可暂停";
}
async function act(cmd) {
  const [op, arg, val] = cmd.split(":");
  const a = state.task;
  const player = $("audio");
  if (op === "section") {
    location.hash = arg;
    return;
  }
  if (op === "coverage") {
    dialog.innerHTML =
      '<h2>已练比例怎么算？</h2><p>已交卷的材料数 ÷ 当前可练材料总数。相同材料只计一次，答错也计入已练。</p><p>收藏生词不计入已练。阅读请从阅读测练进入。</p><p>独立掌握情况请看下方的仔细阅读面板。</p><button class="primary">知道了</button>';
    dialog.querySelector("button").onclick = () => dialog.close();
    return dialog.showModal();
  }
  if (op === "withdraw" || op === "restore") {
    const r = state.manageable.find(
      (row) => row.key === arg && !!row.withdrawn === (op === "restore"),
    );
    if (!r || r.locked) return;
    if (
      !confirm(
        (r.withdrawn ? "恢复" : "撤销") +
          "「" +
          r.label +
          "」？其他练习与已见试卷记录会保留。",
      )
    )
      return;
    state = await request(op, { key: arg });
    paint();
    notify(r.withdrawn ? "记录已恢复" : "已撤销，可在学习记录中恢复");
    return;
  }
  if (op === "question") {
    const [start, end] = (archive || a).cues[+arg - 1];
    player.dataset.until = end;
    player.currentTime = start;
    return player.play();
  }
  if (op === "seek") {
    delete player.dataset.until;
    player.currentTime = Number(arg);
    $("#q" + val)?.scrollIntoView({ block: "start" });
    return player.play();
  }
  if (op === "time") {
    chosen = +arg;
    $("#budget").value = "";
    document
      .querySelectorAll(".choice button")
      .forEach((b) => b.classList.toggle("on", b.dataset.do === cmd));
    return;
  }
  if (op === "play" || op === "replay" || op === "back") {
    const q = archive || a;
    delete player.dataset.until;
    if (op === "back") {
      player.currentTime = Math.max(q.start, player.currentTime - 5);
      return;
    }
    if (op === "play" && !player.paused) return player.pause();
    if (
      op === "replay" ||
      player.currentTime < q.start ||
      player.currentTime >= q.end - 0.3
    )
      player.currentTime = q.start;
    return player.play();
  }
  if (op === "pin" || op==="unpin") {
    const result = await request(op, {word:arg});
    if(!result.word) throw Error("未找到这个词");
    state.pins=state.pins.filter(w=>w!==arg);
    if(result.pinned)state.pins.push(arg);
    if(landing && !archive){state=await request("get");paint();}
    for(const el of document.querySelectorAll("[data-do]")) if(el.dataset.do===cmd){
      el.dataset.do=(result.pinned?"unpin:":"pin:")+arg;
      el.textContent=result.pinned?"撤销加入":"加入复习";
    }
    notify(result.pinned?"已加入，可在学习记录中撤销":"已恢复原复习安排");
    return;
  }
  if (op === "jump") {
    const q = $("#q" + arg);
    if (q) q.scrollIntoView({ block: "start" });
    else notify("这次只重练错题");
    return;
  }
  if (op === "jumpword") {
    wordIndex = +arg;
    paint();
    return;
  }
  if (op === "hint") {
    state = await request("hint", { id: a.taskId, n: +arg });
    paint();
    return;
  }
  if (op === "pick") {
    a.answers[arg] = val;
    const el = $("#q" + arg);
    el.querySelectorAll("button").forEach((b) =>
      b.classList.toggle("chosen", b.dataset.do === cmd),
    );
    if (a.kind === "word") {
      $("#status").textContent = "保存中";
      await saveNow();
      return;
    }
    $("#answered").textContent =
      "已答 " + Object.keys(a.answers).length + " / " + a.qs.length;
    if (a.kind === "bank") {
      const target = $(".passagearea"),
        top = target.scrollTop;
      target.innerHTML = passage(a);
      target.scrollTop = top;
      el.querySelectorAll(".chosen").forEach((x) =>
        x.setAttribute("aria-pressed", "true"),
      );
    }
    $("#status").textContent = "保存中";
    saveSoon();
    return;
  }
  if (op === "past") {
    const res = await request("past", { index: +arg });
    archive = res.past;
    revision = res.revision;
    paint();
    return;
  }
  if (op === "closepast") {
    player?.pause();
    archive = null;
    paint();
    return;
  }
  clearTimeout(saveTimer);
  if (["kind", "track", "retry", "go", "resume", "core"].includes(op)) {
    wordIndex = undefined;
    const minutes = $("#budget")?.value;
    if (
      minutes &&
      (!Number.isInteger(+minutes) || +minutes < 1 || +minutes > 120)
    )
      throw Error("请填写 1 到 120 分钟");
    if (landing && state.task) {
      if (op === "resume" && arg === state.task.taskId) {
        startClock();
        landing = false;
        window.history.pushState(null, "", "#task");
        paint();
        return;
      }
      state = await request("pause", payload());
    }
    startClock();
    const id =
      op === "core"
        ? "word/core"
        : op === "track"
          ? "listen/" + arg + "/all"
          : op === "retry"
            ? arg
            : undefined;
    state = await request(
      op === "resume" ? "resume" : "open",
      op === "resume"
        ? { id: arg }
        : { id, kind: op === "kind" ? arg : undefined, retry: op === "retry" },
    );
    landing = false;
    window.history.pushState(null, "", "#task");
  } else if (op === "grade" || op === "pause") {
    if (op === "grade" && a.qs) {
      const missing = a.qs.find((q) => !a.answers[q.n]);
      if (missing) {
        if (a.kind === "word") {
          wordIndex = a.qs.indexOf(missing);
          paint();
        }
        $("#q" + missing.n).scrollIntoView({ block: "center" });
        saveSoon();
        notify("第 " + missing.n + " 题还没答，也可以选「不会」");
        return;
      }
    }
    player?.pause();
    clearTimeout(saveTimer);
    state = await request(op, payload());
  } else if (op === "next" || op === "done") {
    player?.pause();
    wordIndex = undefined;
    const revision = $("#revision")?.value;
    state = await request(op, {
      id: a.taskId,
      revision: revision === a.draft ? "" : revision,
      seconds: clock?.left,
    });
    cache.removeItem("revision:" + a.taskId);
  }
  if (op === "done" || op === "pause") {
    window.history.replaceState(null, "", "/review.html");
    landing = true;
  }
  paint();
}
document.onclick = async (ev) => {
  const cmd = ev.target.closest("[data-do]")?.dataset.do;
  if (!cmd || busy) return;
  busy = true;
  try {
    await act(cmd);
  } catch (err) {
    notify(err.message);
  } finally {
    busy = false;
  }
};
document.oninput = (ev) => {
  if (ev.target.id === "answer") {
    $("#wc").textContent =
      (ev.target.value.match(/[a-z]+(?:['-][a-z]+)*/gi) || []).length + " 词";
    saveSoon();
  }
  if (ev.target.id === "revision")
    cache.setItem("revision:" + state.task.taskId, ev.target.value);
  if (ev.target.id === "budget")
    document
      .querySelectorAll(".choice button")
      .forEach((b) => b.classList.remove("on"));
};
async function dictionary(w) {
  const { word, saved, pinned } = await request("dictionary", { word: w });
  $("#meaning").innerHTML = word
    ? "<h2>" +
      esc(word.word) +
      "</h2><p>" +
      esc(word.meaning) +
      "</p>" +
      button((pinned?"unpin:":"pin:") + word.word,pinned?"撤销加入":saved ? "今天再练" : "加入复习")
    : "暂未收录，请试试原形";
}
function showDict(w = "") {
  dialog.innerHTML =
    '<form><input id="search" placeholder="英文单词" maxlength="48" value="' +
    esc(w) +
    '"><button class="primary">查词</button></form><div id="meaning"></div><button id="close" class="flat">关闭</button>';
  dialog.showModal();
  $("#close").onclick = () => dialog.close();
  $("dialog form").onsubmit = (e) => {
    e.preventDefault();
    dictionary($("#search").value).catch((err) => notify(err.message));
  };
  if (w) dictionary(w).catch((err) => notify(err.message));
}
$("#lookup").onclick = () => showDict();
root.addEventListener("click", (e) => {
  if (e.target.dataset.en) showDict(e.target.dataset.en);
});
setInterval(() => tick(), 1000);
setInterval(() => {
  if ($("audio") && !$("audio").paused && !busy) saveSoon();
}, 5000);
window.onpagehide = () => {
  if (!busy && state?.task && !state.task.result && !archive)
    saveNow().catch(() => {});
};
document.onvisibilitychange = () => {
  if (document.hidden && !busy) {
    $("audio")?.pause();
    saveSoon();
  }
};
state = await request("get");
let landing = location.hash !== "#task" && !state.task?.result;
window.addEventListener("hashchange", async () => {
  if (state.exam || busy) return;
  if (!landing && state.task && location.hash !== "#task") {
    if (state.task.result) {
      window.history.replaceState(null, "", "#task");
      return;
    }
    busy = true;
    try {
      $("audio")?.pause();
      clearTimeout(saveTimer);
      state = await request("pause", payload());
    } catch (err) {
      window.history.replaceState(null, "", "#task");
      notify(err.message);
      return;
    } finally {
      busy = false;
    }
  }
  archive = null;
  landing = location.hash !== "#task" || !state.task;
  paint();
});
paint();
