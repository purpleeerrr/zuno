import {
  dashboard,
  navigation,
  chapterNames,
  chapterProgress,
} from "./panel.js";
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
const cache = document.querySelector('meta[name="zuno-user"]')
  ? sessionStorage
  : localStorage;
const user = document.querySelector('meta[name="zuno-user"]')?.content;
if (user && cache.getItem("zunoUser") !== user) {
  cache.clear();
  cache.setItem("zunoUser", user);
}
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
function cumulative(m) {
  return state.report?.coverage.parts[m.kind] || m;
}
function meter(key) {
  const [title, types, unit, icon] = sections[key];
  const menus = state.menus.filter((m) => types.includes(m.kind));
  const sum = (prop) => menus.reduce((n, m) => n + cumulative(m)[prop], 0);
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
    ${n ? `<strong>${pct}</strong>` : ""}</span>
    <b>${title}<span aria-hidden="true"> ›</span></b>
    <span class="fraction">${n} / ${all} ${unit}</span>
    ${paused ? '<span class="unfinished">可继续</span>' : ""}`,
    "course " + key + "-course",
  );
}
const units = {
  listen: "段",
  read: "篇",
  match: "篇",
  bank: "篇",
  write: "篇",
  translate: "段",
};
function schedule() {
  const p = state.plan,
    last = p.tests.at(-1);
  const setting = (label, list, value, key) =>
    `<fieldset><legend>${label}</legend><div>${list.map((v) => `<label><input type="radio" name="${key}" value="${v}" ${v === value ? "checked" : ""}><span>${v}${key === "weeks" ? " 周" : ""}</span></label>`).join("")}</div></fieldset>`;
  const start = (id, text) =>
    id ? button("pickset:" + id, text + " →", "flat") : "";
  const listening =
    !p.reserved && !last
      ? '<a href="#listen">无陌生卷，去分段练习 →</a>'
      : p.inProgress
        ? button("resume:" + p.inProgress, "继续听力 →")
        : p.nextMeasure
          ? button(
              "explain:" + p.probe,
              (last ? "换卷复测" : "听力首测") + " · 25 分钟 →",
            )
          : last
            ? start(
                p.listenNext,
                p.listenNext?.endsWith("/all")
                  ? "练一整套"
                  : "练一段" + (p.topic || "听力"),
              )
            : state.task
              ? button(
                  "resume:" + state.task.taskId,
                  "先继续上次练习 →",
                  "flat",
                )
              : "";
  const listeningStep = {
    待测: p.reserved ? "" : "已有接触的录音只计练习。",
    补基础: "每天精听一小段。先记人和动作，再回听漏掉的词。",
    练稳定: "先听一遍作答。对照错项，标出原话和选项的同义替换。",
    攻难点: "整套只听一遍。复盘犹豫题，写出干扰项偷换的条件。",
  };
  const readingStep = {
    待测: p.read ? "本次作答不足 8 题，先练定位。" : "",
    补基础: "先拆主干，每题划出支持答案的原句。",
    练稳定: "每篇限时 9 分钟，复盘范围和因果。",
    攻难点: "每篇限时 8 分钟，专查推断过度与作者态度。",
  };
  const mark = (v) =>
    '<span class="prep-tag">' +
    (v === "待测" ? v : v === "练稳定" ? "建议练稳定性" : "建议" + v) +
    "</span>";
  const result = last
    ? '<div class="profile">' +
      last.sections
        .map(
          (v) => "<span>" + v.name + " " + v.right + "/" + v.total + "</span>",
        )
        .join("") +
      "</div>"
    : "";
  const gap = p.workload.filter((w) => w.shortfall);
  const compare =
    p.tests.length === 2
      ? "<p>陌生卷 " +
        p.tests[0].right +
        " → " +
        last.right +
        " / 25 · 仅比较答对数</p><p>" +
        p.review +
        "</p>"
      : "";
  const until =
    last && p.tests.length === 1 && p.reserved && (p.days || p.need)
      ? '<p class="unlock">复测还需 ' +
        [p.days ? p.days + " 天" : "", p.need ? p.need + " 段新听力" : ""]
          .filter(Boolean)
          .join(" · ") +
        "</p>"
      : "";
  return (
    '<a class="hub-back" href="/review.html">‹ 全科复习</a><div class="report-heading plan-head"><h1>我的备考计划</h1><a href="#records">看备考进度 ›</a></div>' +
    '<div class="targets">' +
    setting("练习强度", ["基础达标", "稳步提高", "冲高分"], p.goal, "goal") +
    `<fieldset><legend>备考周期</legend><div class="free-weeks"><input aria-label="备考周数" type="number" name="weeks" min="1" value="${p.weeks}"> 周</div></fieldset>` +
    "</div>" +
    '<div class="prep-pair"><section><h2>仔细阅读 ' +
    (p.read ? "上次 " + p.read.score + "/10" : "") +
    mark(p.rs) +
    "</h2>" +
    (readingStep[p.rs] ? "<p>" + readingStep[p.rs] + "</p>" : "") +
    (p.readyForHard
      ? '<a href="/">进阶卷再测 →</a>'
      : p.rs === "待测" || p.rs === "补基础" || state.panel?.retest
        ? '<a href="/">去阅读测练 →</a>'
        : start(p.readNext, "练一篇新题") || '<a href="/">回到阅读测练 →</a>') +
    "</section>" +
    "<section><h2>听力 " +
    (last ? "上次 " + last.right + "/25" : "") +
    mark(p.ls) +
    "</h2>" +
    result +
    compare +
    (listeningStep[p.ls]
      ? "<p>" +
        (p.topic ? "先补" + p.topic + "。" : "") +
        listeningStep[p.ls] +
        "</p>"
      : "") +
    until +
    listening +
    "</section></div>" +
    '<section class="targets-list"><h2>每周练习量 <small>近 7 天新题 / 建议量</small></h2>' +
    p.workload
      .map(
        (w) =>
          '<div class="prep-item"><b>' +
          name(w.kind) +
          "</b><span>" +
          (w.target
            ? w.count + " / " + w.target + " " + units[w.kind]
            : "先测再定") +
          "</span>" +
          button(
            "section:" + (["bank", "match"].includes(w.kind) ? "read" : w.kind),
            "选题 ›",
            "flat",
          ) +
          "</div>",
      )
      .join("") +
    (gap.length
      ? "<p>按当前计划，需另补 " +
        gap
          .map((w) => name(w.kind) + " " + w.shortfall + " " + units[w.kind])
          .join("、") +
        "。" +
        link("https://eol.nju.edu.cn/courses/cet-zhenti.html", "查历年卷") +
        "</p>"
      : "") +
    "<details><summary>怎么判断？</summary><p>阅读看最近一次限时卷，至少作答 8 题。听力只看新卷一遍完成的自测。按各科答对题数，低于六成补基础，六成到不足八成练稳定，八成起攻难点。只用于选练习。</p><p>听力优先补失分权重最大的题型。首测后至少隔 7 天，另练 8 段新题再复测。整套按 8 段计。计划统计首次交卷，重做和自测单列。写译每篇至少改一稿。</p><p>周量是试行建议。时间越短，越要留时间复盘。稳定做对两次新题再减少练习，分数波动就回看错因。</p></details></section>"
  );
}
function shelf(types) {
  if (!state.catalog) return "";
  return types
    .filter((k) => !["listen", "word"].includes(k))
    .map((k) => {
      const rows = state.catalog[k]
        .slice()
        .sort((a, b) => b.id.localeCompare(a.id));
      const entries = rows.map((r) => {
        const suffix = r.genre
          ? " · " + r.genre
          : k === "read"
            ? " · " + (r.id.endsWith("-0") ? "第一篇" : "第二篇")
            : "";
        const label = unfinished().includes(r.id)
          ? "继续"
          : r.done
            ? "重练"
            : r.seen
              ? "已见"
              : "未练";
        return button(
          "pickset:" + r.id,
          "<span>" + info(r.id) + suffix + "</span><b>" + label + " ›</b>",
          "paper",
        );
      });
      return (
        '<details class="shelf-list"><summary>' +
        name(k) +
        " · 按年份选题</summary><div>" +
        entries.join("") +
        "</div></details>"
      );
    })
    .join("");
}
function testDialog(code) {
  dialog.innerHTML =
    "<h2>听力自测 · 25 题</h2><p>" +
    info("listen/" + code) +
    "。准备好耳机，开始后立即播放。请在 25 分钟内听完一遍并交卷。</p><p>用过这套卷，或中途暂停、跳转、查词，结果只作练习。</p>" +
    button("measure:" + code, "没听过，开始自测 →") +
    button("familiar:" + code, "听过，换一套", "flat") +
    button("canceltest", "稍后再测", "flat");
  dialog.showModal();
}

function home() {
  const resume = unfinished()[0],
    id = resume || state.next;
  const due = state.wordDue || state.due.length;

  return `<div class="hub-head"><h1>今天练什么？</h1>${state.events.length ? `<span>今天已练 ${state.events.length} 组</span>` : ""}</div>
    <section class="return-strip">
      <div><b>${id.startsWith("word") ? "四级词汇" : name(id)}</b>${info(id) ? `<span>${info(id)}</span>` : ""}</div>
      ${button(resume ? "resume:" + id : "go", resume ? "继续练习 →" : id.startsWith("word") ? "练一组 →" : "开始练习 →")}
    </section>
    <section class="catalog">
    <div class="catalog-title"><h2>分科练习</h2>${button("coverage", "进度怎么算？", "metric")}</div>
    <div class="courses">${Object.keys(sections).map(meter).join("")}</div>
    </section>
    ${due ? `<a class="due-link" href="#due">今日待复习　${state.wordDue} 个生词 · ${state.due.length} 组错题 <span>去复习 ›</span></a>` : ""}
    ${state.plan ? '<a class="due-link plan-link" href="#plan"><b>我的备考计划</b><span>›</span></a>' : ""}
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
 <p>优先复习到期的错词和提示词。新词先练 21 个常用阅读词，再练带 CET 标签且在 32 篇样本中出现于至少 3 篇的大纲主词。各层按出现篇数排序。核心词是本练习的教学选择。</p>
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
      const { done, count } = cumulative(m);
      const label = `<span><b>${title}</b>　${cues[m.kind]}</span><span class="tally">${done} / ${count} ${unit}</span>`;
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
        `<span class="playmark">▶</span><span>${id.slice(0, 4)}.${id.slice(4, 6)}<small>第 ${id.at(-1)} 套${paused.includes("listen/" + id + "/all") ? " · 续听" : state.played?.[id] ? " · " + state.played[id] + "/8" : ""}</small></span>`,
        "album",
      ),
    )
    .join("");
  return (
    back(title) +
    (key === "word" ? wordShelf() : "") +
    budget() +
    `<section class="lesson-list">${tasks}</section>` +
    shelf(types) +
    (key === "listen"
      ? `<a href="#plan" class="due-link"><b>听力自测</b><span>${state.plan?.reserved || 0} 套保留卷 ›</span></a><div class="spread shelf"><h2>整套真题原声</h2><small>${state.records.length} 套 · 每套 25 题</small></div><div class="albums">${albums}</div>`
      : "") +
    (key === "read"
      ? '<a class="due-link" href="/">阅读前测与复测 <span>›</span></a>'
      : "") +
    (key === "word"
      ? '<a class="due-link" href="/words.html">大纲词表 <span>›</span></a>'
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
function nextStep() {
  const { report: r, plan: p, panel } = state;
  const m = r.mocks;
  const go = (href, label) =>
    '<a class="primary" href="' + href + '">' + label + " →</a>";
  if (m.ok) return ["两套整卷均达到练习目标", "", go("#plan", "查看计划")];
  if (m.recent) {
    const latest = m.rows[0];
    const pending = m.rows
      .slice(0, m.profile ? 2 : 1)
      .find(
        (v) =>
          v.solo &&
          v.timed &&
          v.gaps.some((g) => g.includes("批改") || g.includes("核对")),
      );
    if (pending)
      return [
        "整卷还缺批改结果",
        esc(pending.name) + " · " + pending.gaps.join(" · "),
        go("#mock-" + pending.key, "补充批改"),
      ];
    if (latest.gaps.length) {
      if (!latest.solo || !latest.timed)
        return [
          "需要再试一套新卷",
          "上次未独立限时完成，成绩只作记录。",
          go("#mock", "记录整卷"),
        ];
      const target =
        latest.listenPct < m.target
          ? "listen"
          : latest.readPct < m.target
            ? "read"
            : latest.writing !== "met"
              ? "write"
              : "translate";
      return [
        "先复盘上次整卷",
        "上次" + latest.gaps.join(" · "),
        go("#" + target, "练" + name(target)),
      ];
    }
    return [
      "一套整卷已达目标",
      "另选一天，换一套陌生卷验证。",
      go("#mock", "记录下一套"),
    ];
  }
  if (m.rows.length)
    return [
      "需要近期整卷结果",
      "近 30 天没有整卷记录。",
      go("#mock", "记录新卷"),
    ];
  const unknown = "全科水平待验证";
  if (!p.read) {
    return [unknown, "", go("/", "去备考计划")];
  }
  if (!r.listening.length && p.inProgress)
    return [unknown, "", button("resume:" + p.inProgress, "继续听力自测 →")];
  if (!r.listening.length && p.nextMeasure)
    return [
      unknown,
      p.read.answered < 10 ? "阅读未答完，可先测听力。" : "",
      button("explain:" + p.probe, "听力首测 · 25 分钟 →"),
    ];
  if (!r.listening.length && state.task)
    return [
      unknown,
      "完成或收起当前练习后，可测听力。",
      button("resume:" + state.task.taskId, "继续练习 →"),
    ];
  if (!r.listening.length)
    return [
      unknown,
      "尚无有效听力自测，可用整卷补充验证。",
      go("#mock", "记录整卷"),
    ];
  if (p.readyForHard)
    return [unknown, "常规卷表现较好，换进阶卷确认。", go("/", "去测进阶卷")];
  if (r.active && panel.canPost && panel.day >= 7)
    return [unknown, "已到阅读复测时间。", go("/", "去换卷复测")];
  if (p.nextMeasure)
    return [
      unknown,
      "已满足听力复测条件。",
      button("explain:" + p.probe, "听力复测 →"),
    ];
  if (p.rs === "补基础" || p.ls === "补基础")
    return [
      unknown,
      "先补" +
        (p.ls === "补基础" ? p.topic || "听力" : "仔细阅读") +
        "，再换题验证。",
      go(p.ls === "补基础" ? "#plan" : "/", "去补弱项"),
    ];
  return [
    unknown,
    "分科测验不能验证整卷用时和写译质量。",
    go("#mock", "记录整卷"),
  ];
}
function progressBlock() {
  const { report: r, plan: p, panel } = state;
  const { questions, drafts, parts } = r.coverage;
  const words = state.menus.find((v) => v.kind === "word");
  const passed =
    state.wordStats.find(([label]) => label === "独立通过")?.[1] ?? 0;
  const chapters = chapterProgress();
  const done = chapterNames.filter(
    (_, i) => chapters[i] && chapters[i + 5],
  ).length;
  const stats = p.workload.filter((w) => w.target);
  const metric = (label, n, max, unit) =>
    `<div><span>${label}</span><div><strong>${n.toLocaleString("zh-CN")}</strong> / ${max.toLocaleString("zh-CN")} ${unit}</div>
       <progress aria-label="${label}" value="${n}" max="${max}"></progress></div>`;
  const trained = panel.items.filter((v) => v.state === 0).length;
  const unseen = panel.items.filter((v) => v.state === 4).length;
  const checked = panel.screen.length;
  const progressNote =
    (questions.done || drafts.done
      ? `累计答了 ${questions.done} 道客观题，交了 ${drafts.done} 份写译。`
      : checked
        ? `已答 ${checked} 道短句，和题库进度分开记录。`
        : "交卷后，题库进度会从这里开始累计。") +
    (state.manageable.some((v) => v.withdrawn)
      ? "已撤销的记录不计入。"
      : "同题只记一次，跨周保留。");
  return `<section class="evidence lifetime">
    <div class="report-heading"><h2>累计进度</h2><a href="/chapters.html">阅读精讲 ›</a></div>
    <div class="run-bars totals">
      ${metric("客观题已答", questions.done, questions.total, "题")}
      ${metric("写译已交", drafts.done, drafts.total, "篇")}
      ${metric("精讲已学", done, chapterNames.length, "章")}
    </div>
    ${checked ? `<div class="evidence-line short-progress"><span>短句基础检查</span><b>已答 ${checked} / ${panel.screenSize} 题</b></div>` : ""}
    <a class="evidence-line mastery" href="/"><span>阅读短练掌握度</span><b>${unseen === panel.items.length ? unseen + " 项未测" : "独立通过 " + trained + " / " + panel.items.length + " 项"} ›</b></a>
    <details class="full-breakdown"><summary data-tour-note="${progressNote}">各题型与词汇进度</summary>
      ${Object.entries(parts)
        .map(
          ([k, v]) =>
            `<div class="evidence-line">${name(k)}<b>${v.answered} / ${v.total} ${["write", "translate"].includes(k) ? units[k] : "题"}</b></div>`,
        )
        .join("")}
      <div class="evidence-line">四级词汇<b>已练 ${words.done} / ${words.count} 词</b></div>
      <div class="evidence-line">词汇独立通过<b>${passed} 词</b></div>
      <p>含预留卷。交卷后按题去重，「不会」算已答，外部模考另记。</p>
      <p>精讲进度仅存于本浏览器。提示和重做不计独立通过。</p>
    </details>
    <details class="weekly"><summary>近 7 天练习计划</summary>
      <div class="run-bars">${stats.map((w) => `<div><progress aria-label="${name(w.kind)}" value="${Math.min(w.count, w.target)}" max="${w.target}"></progress><span>${name(w.kind)} ${w.count}/${w.target}${units[w.kind]}</span></div>`).join("")}</div>
      <p>只计首次提交的新练习，测验另记。<a href="#plan">调整计划 ›</a></p>
    </details>
  </section>`;
}
function assessmentBlock() {
  const { report: r, plan: p, panel } = state;
  const last = r.reading.at(-1),
    screen = panel.screen || [];
  const short =
    screen.length === panel.screenSize && screen.length
      ? "答对 " + screen.filter((x) => x[1]).length + "/" + screen.length
      : "未完成";
  const when = (at) => (at ? new Date(at).toLocaleDateString("zh-CN") : "");
  const result = (key, label, rows, n, href) => {
    const pair = r.comparisons[key];
    let status = rows.length ? "待复测" : "待测";
    let note = "";
    if (key === "read") {
      if (r.ceiling) note = "进阶卷已到上限";
      else if (p.readyForHard) note = "下一步测进阶卷";
      else if (last?.answered < 10) note = "未答完，暂不比较";
      else if (rows.length === 2) note = "缺少可比的完整记录";
    } else if (!rows.length && r.interrupted) note = "上次只计练习";
    if (pair) {
      status = pair.scores.join(" → ") + " / " + n;
      note = [
        key === "read" ? (pair.hard ? "进阶卷" : "常规卷") : "独立自测",
        key === "read" && last?.at !== pair.end ? "上轮答对数" : "两次答对数",
        pair.unsure ? pair.unsure + " 题没把握" : "",
      ]
        .filter(Boolean)
        .join(" · ");
    }
    return `<a href="${href}"><b>${label}</b><strong>${status}</strong>${note ? `<span>${note}</span>` : ""}${pair ? `<span>${when(pair.start)} – ${when(pair.end)}</span>` : ""}</a>`;
  };
  const detail = (title, rows, n) =>
    rows
      .map(
        (v) =>
          `<div class="evidence-line"><span>${title} · ${when(v.at)}</span><b>${v.score}/${n}${v.seconds != null ? " · " + mm(v.seconds) : ""}${v.answered < n ? " · 已答 " + v.answered + " 题" : ""}${v.unsure ? " · " + v.unsure + " 题没把握" : ""}</b></div>`,
      )
      .join("");
  const compared = [
    r.comparisons.read && "仔细阅读",
    r.comparisons.listen && "听力",
  ].filter(Boolean);
  const comparisonNote = compared.length
    ? compared.join("和") + "已有两次独立结果。答对数的变化只反映对应分项。"
    : last || r.listening.length
      ? (last ? "仔细阅读待复测" : "仔细阅读未测") +
        (r.listening.length ? "，听力待复测。" : "，听力未测。") +
        "单次成绩只用来选练习。"
      : "还没有独立测验。先测一次，再用陌生卷复测。";
  return `<section class="evidence">
    <div class="report-heading"><h2>分项复测</h2><a href="#plan">测评与计划 ›</a></div>
    <div class="result-pair">
      ${result("read", "仔细阅读", r.reading, 10, "/")}
      ${result("listen", "听力", r.listening, 25, "#plan")}
    </div>
    <details class="attempts"><summary data-tour-note="${comparisonNote}">单次成绩与复测条件</summary>
      ${detail("仔细阅读", r.reading, 10)}
      ${detail("听力", r.listening, 25)}
      <div class="evidence-line">动态测评<b>${panel.adaptive?.count?panel.adaptive.count+" 次作答":"未测"}</b></div>
      ${screen.length?`<div class="evidence-line">历史短句检查<b>${short}</b></div>`:""}
      ${r.active && !p.readyForHard ? '<div class="evidence-line">阅读复测<b>' + (panel.day >= 7 && panel.canPost ? "可换卷" : panel.canPost ? "建议第 7 天换卷" : "先完成一组阅读训练") + "</b></div>" : ""}
      ${p.tests.length === 1 && (p.days || p.need) ? '<div class="evidence-line">听力复测<b>还需 ' + [p.days ? p.days + " 天" : "", p.need ? p.need + " 段新听力" : ""].filter(Boolean).join(" · ") + "</b></div>" : ""}
      <p>阅读对照最近完成的同档、同限时前后测。听力对照两套一遍听完的独立自测。只反映这两份卷的表现。</p>
      ${["bank", "match", "write", "translate"]
        .map((k) => {
          const v = r.practice[k];
          return `<div class="evidence-line">${name(k)}<b>${["write", "translate"].includes(k) ? "已交 " + v.done + " · 已改 " + v.revised : v.latest != null ? "上次新题 " + v.latest + "/" + v.total : "暂无新题结果"}</b></div>`;
        })
        .join("")}
    </details>
  </section>`;
}
function mockProfile(m) {
  if (!m.profile) {
    const message = m.pair
      ? "有整卷未独立限时完成。"
      : m.recent === 2
        ? "两套在同一天完成，还需另一天的新卷。"
        : m.recent
          ? "只有一次记录，还需另一天的新卷。"
          : "还缺两套独立限时整卷和写译批改。";
    return `<p class="missing">${message}</p>`;
  }
  return `<div class="subject-grid">${[
    ["听力", "listenPct"],
    ["阅读", "readPct"],
    ["写作", "writing"],
    ["翻译", "translation"],
  ]
    .map(([label, key]) => {
      const v = m.profile[key];
      const note =
        v.low != null
          ? (v.low === v.high ? v.low : v.low + "–" + v.high) + "%"
          : v.pending
            ? v.pending + " 份待确认"
            : "均已批改";
      const count =
        v.pending === 2
          ? "待确认"
          : v.pending
            ? v.met
              ? "1 份达标"
              : "1 份需改进"
            : v.met + "/2 次达标";
      return `<div><span>${label}</span><b>${count}</b><span>${note}</span></div>`;
    })
    .join("")}</div>`;
}
function studyOverview() {
  const { report: r, plan: p } = state;
  const m = r.mocks;
  const [heading, note, cta] = nextStep();
  const whole = `    <section class="evidence mock-report">
      <div class="report-heading"><h2>全科整卷验证</h2><a href="#mock">＋ 记录模考</a></div>
      ${mockProfile(m)}
      ${m.rows.length ? `<details><summary>自报整卷记录 · ${m.rows.length} 套</summary>${m.rows.map((v) => `<a class="paper-proof" href="#mock-${v.key}"><b>${esc(v.name)} · ${v.date}</b><span>听力 ${v.listenPct}%　阅读 ${v.readPct}%</span><span>${v.recent ? "" : "不在近 30 天内 · "}${v.gaps.join(" · ") || "符合目标"} ›</span></a>`).join("")}</details>` : ""}
      <details class="mock-rules"><summary data-tour-note="${m.ok ? "两套自报整卷均达到练习目标。这个结果不能预测四级分数。" : "看近 30 天内不同日期的两套新卷，听读要达标，写译也要有批改结果。"}">怎样判断准备好了？</summary>
        <p>看近 30 天最近两份整卷。不同日期、不同新卷，独立按分项时限完成。每份听力与阅读加权正确率都达到 ${m.target}%，写作、翻译都经批改达到当前目标。</p>
        <p>按题型占比计算。听力篇章每题权重是新闻的两倍，仔细阅读每题权重是选词的四倍。基础达标、稳步提高、冲高分分别参考 60%、70%、80%。这些是 Zuno 试行标准，只反映自报模考，不能预测报道分或过级概率。</p>
      </details>
    </section>`;
  return `<div class="report-view">
    <section class="verdict ${m.ok ? "verified" : ""}">
      <div>${m.recent ? `<span>${p.goal} · 近 30 天自报 ${m.rows.filter((v) => v.recent).length} 套整卷</span>` : ""}
      <h2>${heading}</h2>${note ? `<p>${note}</p>` : ""}</div>${cta}
    </section>
    ${m.profile ? whole : ""}
    ${progressBlock()}
    ${assessmentBlock()}
    ${m.profile ? "" : whole}
  </div>`;
}
const scoreFields = [
  ["news", "短篇新闻", 7],
  ["talk", "长对话", 8],
  ["passages", "听力篇章", 10],
  ["bank", "选词填空", 10],
  ["match", "长篇匹配", 10],
  ["read", "仔细阅读", 10],
];
function mockForm() {
  const m = state.report.mocks;
  const current = m.rows.find((v) => "#mock-" + v.key === location.hash);
  const a = current || {};
  const rated = (key, text) =>
    `<label>${text}<select name="${key}">${[
      ["pending", "待批改"],
      ["revise", "需改进"],
      ["met", "批改达目标"],
    ]
      .map(
        ([id, v]) =>
          '<option value="' +
          id +
          '" ' +
          (a.goal === m.goal && a[key] === id ? "selected" : "") +
          ">" +
          v +
          "</option>",
      )
      .join("")}</select></label>`;
  return `<a class="hub-back" href="#records">‹ 学习记录</a><h1>${current ? "修改" : "记录"}整卷模考</h1>
  <form id="mock-form" class="evidence" data-key="${a.key || ""}">
    <div class="report-heading"><h2>自报成绩</h2><span>${m.goal} · ${m.target}%</span></div>
    <div class="mock-fields"><label>试卷名称<input name="name" maxlength="48" value="${esc(a.name)}" placeholder="填写年份和卷号" required></label>
    <label>考试日期<input name="date" type="date" required max="${m.today}" value="${a.date || m.today}"></label></div>
    <h3>答对题数</h3>
    <div class="mock-fields answers-count">${scoreFields.map(([key, n, max]) => `<label>${n} / ${max}<input name="${key}" type="number" min="0" max="${max}" inputmode="numeric" required value="${a[key] ?? ""}"></label>`).join("")}</div>
    <h3>写译批改</h3>
    ${a.goal && a.goal !== m.goal ? "<p>目标已更改，请按新目标核对批改结果。</p>" : ""}
    <div class="mock-fields">${rated("writing", "写作")}${rated("translation", "翻译")}</div>
    <label class="proof-check"><input name="solo" type="checkbox" ${a.solo ? "checked" : ""}>首次做这份卷，未查词、求助或重听</label>
    <label class="proof-check"><input name="timed" type="checkbox" ${a.timed ? "checked" : ""}>按时完成写作 30、听力 25、阅读 40、翻译 30 分钟</label>
    <button type="submit" class="primary">保存记录</button>
  </form>`;
}
root.addEventListener("submit", async (ev) => {
  const form = ev.target;
  if (form.id !== "mock-form") return;
  ev.preventDefault();
  if (busy) return;
  busy = true;
  const mock = Object.fromEntries(new FormData(form));
  for (const [key] of scoreFields) mock[key] = Number(mock[key]);
  for (const key of ["solo", "timed"]) mock[key] = mock[key] === "on";
  try {
    state = await request("recordMock", {
      mock,
      key: +form.dataset.key || undefined,
    });
    window.history.replaceState(null, "", "#records");
    paint();
    notify("模考记录已保存");
  } catch (err) {
    notify(err.message);
  } finally {
    busy = false;
  }
});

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
    (state.report
      ? '<div class="report-heading"><h1 class="record-title">学习记录</h1><a class="hub-back" href="/review.html">全科复习 ›</a></div>'
      : back("学习记录")) +
    (state.report ? studyOverview() : "") +
    (user
      ? '<form id="logout" method="post" action="/logout"><button class="flat">退出登录</button></form>'
      : "") +
    (state.pins?.length
      ? '<h2 class="shelf">手动加入复习</h2><section class="log">' +
        state.pins
          .map(
            (w) =>
              '<div class="entry-row">' +
              esc(w) +
              button("unpin:" + w, "撤销加入", "flat") +
              "</div>",
          )
          .join("") +
        "</section>"
      : "") +
    (rows.length
      ? '<h2 class="shelf">测练记录</h2><section class="log">' +
        rows.join("") +
        "</section>"
      : "") +
    (state.history.length
      ? '<h2 class="shelf">全科练习记录</h2><section class="log">' +
        history() +
        "</section>"
      : state.report
        ? ""
        : "<p>还没有交卷记录</p>")
  );
}
function browse() {
  const key = location.hash.slice(1);
  if (key === "plan" && state.plan) return schedule();
  if (state.report && /^mock(-\d+)?$/.test(key)) return mockForm();
  if (key === "records") return recordsPage();
  if (key === "due" && (state.wordDue || state.due.length)) return duePage();
  return Object.hasOwn(sections, key) ? section(key) : home();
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
    return markWords(a.text).replace(
      a.marked ? /\[(2[6-9]|3[0-5])\]/g : /\b(2[6-9]|3[0-5])\b/g,
      (_, n) =>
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
    (a.audio ? link(a.audio, "原始 MP3") : "") +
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
// Do not lock answer, pause or exit buttons while a newly requested range buffers.
function startPlayback(player) {
  player.play().catch((e) => {
    if (player.isConnected && e.name !== "AbortError")
      notify("播放未开始，请点播放重试");
  });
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
  const monitor = a.startedAt && !a.result;
  const interrupt = () => {
    if (!monitor || a.interrupted) return;
    a.interrupted = true;
    notify("本次只作练习，保留答题记录");
  };
  if (monitor) {
    if (a.pos > a.start + 0.5) a.interrupted = true;
    player.onseeking = () => {
      if (player.currentTime > a.start + 0.3 || player.played.length)
        interrupt();
    };
    player.onratechange = interrupt;
    player.onwaiting = () => {
      if (player.currentTime > a.start + 1) interrupt();
    };
  }
  player.onplay = () => (play.textContent = "Ⅱ");
  player.onpause = () => {
    if (player.currentTime < a.end - 1) interrupt();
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
    (r.measure
      ? '<div class="listen-out"><b>' +
        (r.measure.valid ? "一遍完成 · 新卷" : "只计练习 · 未满足自测条件") +
        "</b><p>" +
        r.measure.sections
          .map((v) => v.name + " " + v.right + "/" + v.total)
          .join("　") +
        "</p>" +
        (archive ? "" : button("toplan", "查看备考计划 →", "flat")) +
        "</div>"
      : "") +
    rows
      .map((q) => {
        const ok = q.key === a.answers[q.n];
        const replay = a.cues
          ? button("question:" + q.n, "↶ 重听提问", "flat hear")
          : "";
        const quote = a.kind === "match" ? a.paras[q.key] : q.anchor;
        const bank =
          a.kind === "bank"
            ? a.text.split(
                new RegExp(
                  a.marked ? "\\[" + q.n + "\\]" : "\\b" + q.n + "\\b",
                ),
              )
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
          (!ok && q.trap
            ? '<details class="wrong-reason"><summary>为什么选错？</summary><p>' +
              markWords(q.trap) +
              "</p></details>"
            : "") +
          (quote ? "<blockquote>" + markWords(quote) + "</blockquote>" : "") +
          (a.kind === "word"
            ? button(
                (state.pins?.includes(q.q) ? "unpin:" : "pin:") + q.q,
                state.pins?.includes(q.q) ? "撤销加入" : "今天再练",
                "flat",
              )
            : '<details class="analysis" ' +
              (ok ? "" : "open") +
              "><summary>考点与依据</summary><p>" +
              markWords(q.why) +
              "</p></details>") +
          "</article>"
        );
      })
      .join("")
  );
}
function essay(a) {
  const taskCheck = {
    新闻报道: "首段交代何人、何时、何地、何事。第二段补活动细节和影响。",
    活动报告: "写清项目目的、组织者和参与者。活动过程配一个具体结果。",
    申请信:
      "开头说明申请哪个岗位。用一次经历证明你能胜任，结尾说明可参与的时间。",
    提案: "圈出提案对象。每个问题配一项能执行的建议，交代谁来做。",
    调查回复: "分别写出好处和不足，再给出针对这项不足的改进建议。",
    变化说明: "用同一件事对比过去和现在，再解释变化带来的影响。",
    观点短文: "开头回应题目。用一个具体例子支持理由，结尾回到立场。",
  }[a.genre];
  const guide =
    a.kind === "translate"
      ? "按原句找出主谓，再核对时间、数字和专名。最后检查动词时态与单复数。"
      : taskCheck;
  const words = (a.draft.match(/[a-z]+(?:['-][a-z]+)*/gi) || []).length;
  return (
    '<section class="textwork"><div class="prompt">' +
    markWords(a.text) +
    "</div>" +
    (guide
      ? '<details class="writing-check"><summary>' +
        (a.genre || "翻译") +
        " · " +
        (a.result ? "改稿自查" : "审题提示") +
        "</summary><p>" +
        guide +
        "</p></details>"
      : "") +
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
  <div class="cue-row">${step} · ${q.band || "复习词"}${q.frequency != null ? " · 样本 " + q.frequency + "/32 篇" : ""}</div>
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
      ? button("done", fromPlan?"返回备考计划":"返回全科复习", "flat") +
        (clock?.left <= 0
          ? ""
          : button("next", "接着练 · " + name(state.next) + " →"))
      : button("grade", writing ? "对照参考 →" : "核对答案 →");
  return (
    '<div class="spread top"><div><b>' +
    name(a.kind) +
    "</b>　<small>" +
    info(a.taskId) +
    (a.startedAt && !scored
      ? " · 听力自测"
      : a.retry
        ? " · 错题重练"
        : a.seen
          ? " · 做过的材料"
          : "") +
    "</small></div>" +
    (!archive && !scored
      ? '<span id="clock"></span>' + button("pause", "保存并返回", "flat")
      : archive
        ? button("closepast", "‹ 学习记录", "flat")
        : button("done", fromPlan?"‹ 备考计划":"‹ 全科复习", "flat")) +
    "</div>" +
    '<section class="board lesson ' +
    (a.kind === "read" ? "reading" : a.kind) +
    '">' +
    (aside ? "<aside>" + aside + "</aside>" : "") +
    '<div class="right">' +
    (fromPlan&&writing&&!scored&&state.panel.adaptive.minutes<30?
      '<div class="zfeedback">'+(a.kind==='write'?'先写观点和两个理由，保存草稿后再扩写。':'先译第一句，保存草稿后再继续。')+'</div>':'')+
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
        (audio
          ? link(a.check, "听力原文与解析")
          : a.corrected
            ? link(a.check, "按卷面核对")
            : a.pdf !== a.url
              ? link(a.pdf, "参考解析")
              : "") +
        "</div>"
      : "") +
    "</div></section>"
  );
}
function paint() {
  // A detached HTMLMediaElement may keep an open range request while paused.
  const oldAudio = $("audio");
  if (oldAudio) {
    oldAudio.onplay =
      oldAudio.onpause =
      oldAudio.onwaiting =
      oldAudio.onseeking =
        null;
    oldAudio.onloadedmetadata = oldAudio.ontimeupdate = oldAudio.onerror = null;
    oldAudio.pause();
    oldAudio.removeAttribute("src");
    oldAudio.load();
  }
  const a = archive || (!landing && state.task);
  $("#toast").hidden = true;
  root.className = a ? "work" : "hub";
  const current = /^#(records|mock)/.test(location.hash) ? "records" : "review";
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
  const player = $("audio");
  return {
    interrupted: a.interrupted,
    played: !!(
      a.startedAt &&
      player &&
      player.played.length === 1 &&
      player.played.start(0) <= a.start + 0.4 &&
      player.played.end(0) >= a.end - 1
    ),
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
  const timed = state?.task?.startedAt;
  if (timed) {
    const left = Math.max(0, 1500 - Math.floor((Date.now() - timed) / 1000));
    $("#clock").textContent =
      state.task.interrupted || !left ? "只计练习" : mm(left);
    return;
  }
  if (sub && !document.hidden && !dialog.open && clock.left > 0) {
    clock.left--;
    cache.setItem("reviewClock", JSON.stringify(clock));
    if(fromPlan&&state.task)cache.setItem(planClockKey(state.task),String(clock.left))
  }
  $("#clock").textContent = clock.left ? mm(clock.left) : "时间到 · 可暂停";
}
async function act(cmd) {
  const [op, arg, val] = cmd.split(":");
  const a = state.task;
  const player = $("audio");
  if (op === "canceltest") return dialog.close();
  if (op === "explain") return testDialog(arg);
  if (op === "toplan") {
    player?.pause();
    state = await request("done", { id: a.taskId });
    landing = true;
    window.history.replaceState(null, "", "#plan");
    return paint();
  }
  if (op === "measure" || op === "familiar") {
    dialog.close();
    state = await request(op, { code: arg, unseen: op === "measure" });
    if (op === "measure") {
      clock = { left: 1500 };
      cache.setItem("reviewClock", JSON.stringify(clock));
      landing = false;
      window.history.pushState(null, "", "#task");
      paint();
      startPlayback($("audio"));
      return;
    }
    paint();
    if (state.plan.nextMeasure) testDialog(state.plan.probe);
    return;
  }
  if (op === "section") {
    location.hash = arg;
    return;
  }
  if (op === "coverage") {
    dialog.innerHTML =
      '<h2>已练比例怎么算？</h2><p>累计答完的材料数 ÷ 题库材料总数。预留卷计入总数，练习和测验重复只记一次。</p><p>听力按段，阅读按篇。只答了部分题，可在学习记录查看已答题数。收藏生词不计入已练。</p><p>独立掌握情况请看仔细阅读面板。</p><button class="primary">知道了</button>';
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
    return startPlayback(player);
  }
  if (op === "seek") {
    delete player.dataset.until;
    player.currentTime = Number(arg);
    $("#q" + val)?.scrollIntoView({ block: "start" });
    return startPlayback(player);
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
    if (op === "play" && !player.paused) {
      if (q.startedAt && !q.result) {
        q.interrupted = true;
        notify("已暂停，本次只计练习");
      }
      return player.pause();
    }
    if (
      op === "replay" ||
      player.currentTime < q.start ||
      player.currentTime >= q.end - 0.3
    )
      player.currentTime = q.start;
    return startPlayback(player);
  }
  if (op === "pin" || op === "unpin") {
    const result = await request(op, { word: arg });
    if (!result.word) throw Error("未找到这个词");
    state.pins = state.pins.filter((w) => w !== arg);
    if (result.pinned) state.pins.push(arg);
    if (landing && !archive) {
      state = await request("get");
      paint();
    }
    for (const el of document.querySelectorAll("[data-do]"))
      if (el.dataset.do === cmd) {
        el.dataset.do = (result.pinned ? "unpin:" : "pin:") + arg;
        el.textContent = result.pinned ? "撤销加入" : "加入复习";
      }
    notify(result.pinned ? "已加入，可在学习记录中撤销" : "已恢复原复习安排");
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
  if (
    ["kind", "track", "retry", "go", "resume", "core", "pickset"].includes(op)
  ) {
    wordIndex = undefined;
    const minutes = $("#budget")?.value;
    if (
      minutes &&
      (!Number.isInteger(+minutes) || +minutes < 1 || +minutes > 120)
    )
      throw Error("请填写 1 到 120 分钟");
    if (landing && state.task) {
      if ((op === "resume" || op === "pickset") && arg === state.task.taskId) {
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
          : op === "retry" || op === "pickset"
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
    if (
      op === "grade" &&
      a.startedAt &&
      !a.interrupted &&
      player.currentTime < a.end - 1 &&
      !confirm("录音还没听完。现在交卷只计练习，确认提交吗？")
    )
      return;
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
    if(fromPlan){
      const key=planClockKey(a)
      if(op==="pause"&&clock)cache.setItem(key,String(clock.left))
      else cache.removeItem(key)
      location.replace("/")
      return
    }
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
root.addEventListener("change", async (e) => {
  if (!e.target.matches(".targets input")||!e.target.reportValidity()) return;
  const key = e.target.name;
  const selected = () => {
    const goal = $(".targets [name=goal]:checked"),
      weeks = $(".targets [name=weeks]");
    return goal && weeks ? { goal: goal.value, weeks: +weeks.value } : null;
  };
  const choice = selected();
  try {
    const result = await request("plan", choice);
    const active = selected();
    if (!active || active.goal !== choice.goal || active.weeks !== choice.weeks)
      return;
    state = result;
    const y = window.scrollY;
    paint();
    window.scrollTo(0, y);
    $(".targets [name=" + key + "]"+(key==="weeks"?"":":checked"))?.focus({ preventScroll: true });
  } catch (err) {
    if (selected()) paint();
    notify(err.message);
  }
});
async function dictionary(w) {
  if (state.task?.startedAt && !state.task.result)
    state.task.interrupted = true;
  const { word, saved, pinned } = await request("dictionary", { word: w });
  $("#meaning").innerHTML = word
    ? "<h2>" +
      esc(word.word) +
      "</h2><p>" +
      esc(word.meaning) +
      "</p>" +
      button(
        (pinned ? "unpin:" : "pin:") + word.word,
        pinned ? "撤销加入" : saved ? "今天再练" : "加入复习",
      )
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
  } else if (!document.hidden && state) refreshRecords();
};
state = await request("get");
function planClockKey(task){
  return ["planClock",state.t,state.panel.adaptive.minutes,task.taskId].join(":")
}
const fromPlan=location.hash==="#scheduled"&&!!state.task
let landing = !fromPlan && location.hash !== "#task" && !state.task?.result
if(fromPlan&&!state.task.result&&!state.task.startedAt){
  const key=planClockKey(state.task)
  const minutes=state.panel.adaptive.minutes
  const left=Number(cache.getItem(key)??minutes*60)
  clock={left:Math.min(minutes*60,left)}
  cache.setItem("reviewClock",JSON.stringify(clock))
}
// A sibling tab can finish a test while review.html is still showing the
// previous revision. A hash change doesn't reload the document.
async function refreshRecords(entering = false) {
  if (busy || !landing || archive || location.hash !== "#records") return;
  busy = true;
  try {
    const latest = await request("get");
    const changed = state.rev !== latest.rev || state.t !== latest.t;
    state = latest;
    if (entering || changed) paint();
  } catch (err) {
    if (entering) paint();
    notify("记录未更新，请刷新重试");
  } finally {
    busy = false;
  }
}
window.addEventListener("pageshow", (event) => {
  if (event.persisted) refreshRecords();
});
window.addEventListener("hashchange", async () => {
  if (state.exam || busy) return;
  if (!landing && state.task && !["#task","#scheduled"].includes(location.hash)) {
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
  if (location.hash === "#records") return refreshRecords(true);
  paint();
});
paint();
