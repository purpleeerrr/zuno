import { panel } from "./growth.js";
import { starter, targets } from "./scenarios.js";

const pages = { index: "首页 · 阅读测练", review: "全科复习", words: "词表", grow: "阅读练习" };
const kinds = {
  word: "词汇", listen: "听力", bank: "选词填空", match: "长篇匹配",
  read: "仔细阅读", translate: "翻译", write: "写作",
};
const kind = (k) => kinds[k] || k || "练习";
const target = (i) => targets[i]?.name || (i == null ? "阅读练" : "目标 " + (i + 1));

export function summary(lab, now = Date.now()) {
  const p = panel(lab, now);
  const s = lab.sprint || {};
  const pr = lab.practice || {};
  const screen = lab.growth?.screen || [];
  const results = s.results || [];
  const last = results.at(-1);
  const total = starter.length;
  let stage = "刚进入";
  if (s.exam) stage = "限时测验中";
  else if (lab.growth?.task) stage = lab.growth.deadline && now < lab.growth.deadline ? "阅读练习中" : "阅读练习暂停";
  else if (pr.task) stage = "全科练习中";
  else if (p.pre != null) stage = results.some((r) => r.post) ? "已复测" : "前测完成";
  else if (s.needHard) stage = "前测达标 · 待做难卷";
  else if (screen.length && screen.length < total) stage = "基础小测中";
  else if (screen.length >= total) stage = "基础小测完成";
  else if (pr.history?.length || lab.growth?.count) stage = "练过 · 未前测";
  return {
    stage,
    pre: p.pre ?? null,
    post: last?.post?.score ?? null,
    met: !!last?.met,
    independent: p.items.filter((x) => x.state === 0).length,
    passed: p.items.filter((x) => x.first).length,
    today: p.today,
    items: p.items.map((x) => ({ name: x.name, state: p.labels[x.state], first: !!x.first })),
    screen: { done: screen.length, ok: screen.filter((x) => x.ok).length, total },
    growMinutes: lab.growth?.minutes ?? null,
    growPaused: !!lab.growth?.task,
    groups: (s.steps || []).filter((x) => x.n >= 4).length,
    recalling: !!s.recalling,
    exam: !!s.exam,
    practice: {
      submissions: pr.history?.length ?? 0,
      today: pr.today?.ids?.length ?? 0,
      words: Object.keys(pr.words || {}).length,
      task: pr.task?.id ?? null,
      paused: Object.keys(pr.paused || {}).length,
    },
    rev: lab.rev,
  };
}

export function groupOf(type) {
  if (/^(login|logout)/.test(type)) return "auth";
  if (type === "page_view") return "view";
  if (/^test_/.test(type) || /^sprint_(pick|repair|advance|begin|resume|pause|recall|plan|select|replace)$/.test(type)) return "learn";
  if (type === "blocked") return "block";
  if (/^(word_lookup|pin|hint)$/.test(type)) return "tool";
  if (/^(grow_|practice_)/.test(type)) return "learn";
  return "other";
}

export function eventText(type, d = {}) {
  switch (type) {
    case "login_ok": return "登录";
    case "login_fail": return "试用码无效的登录尝试";
    case "logout": return "退出登录";
    case "page_view": return "打开" + (pages[String(d.page || "").replace(".html", "")] || d.page || "页面");
    case "grow_adaptive": return "动态探测 · "+d.id+" · "+d.outcome;
    case "grow_diagnose": return "开始基础小测";
    case "grow_screen_answer": return `基础小测 第 ${d.i} 题 · ${d.ok ? "答对" : "答错"}`;
    case "grow_start": return `开始阅读练习 · ${d.minutes} 分钟`;
    case "grow_answer":
      return `阅读练「${target(d.i)}」· ${d.ok ? "答对" : "答错"}${d.help ? ` · 用了 ${d.help} 级帮助` : ""}${d.outcome ? ` · ${d.outcome}` : ""}`;
    case "grow_hint": return `阅读练「${target(d.i)}」· 看线索（第 ${d.help} 级）`;
    case "grow_seen": return `阅读练「${target(d.i)}」· 标记见过这题`;
    case "grow_skip": return `阅读练「${target(d.i)}」· 跳过`;
    case "grow_reveal": return `阅读练「${target(d.i)}」· 看答案`;
    case "grow_next": return "下一题";
    case "grow_pause": return `暂停阅读练习（本次已练 ${d.answered ?? 0} 题）`;
    case "practice_open":
      return `打开全科练习 · ${kind(d.kind)}${d.title ? `「${d.title}」` : ""}${d.retry ? " · 错题重练" : ""}`;
    case "practice_resume": return `继续全科练习 · ${kind(d.kind)}`;
    case "practice_pause": return `暂停全科练习 · ${kind(d.kind)} · 已答 ${d.answered ?? 0} 题`;
    case "practice_grade":
      return d.total != null ? `交卷 ${kind(d.kind)} · ${d.right}/${d.total}` : `提交 ${kind(d.kind)}`;
    case "practice_next": return `接着练 · ${kind(d.nextKind)}${d.nextId ? ` ${d.nextId}` : ""}`;
    case "practice_done": return `结束全科练习 · ${kind(d.kind)}`;
    case "hint": return `${kind(d.kind)} 第 ${d.n} 题 · 看提示（第 ${d.level} 级）`;
    case "word_lookup": return `查词「${d.word}」${d.found === false ? " · 未收录" : ""}`;
    case "pin": return `${d.on ? "加入" : "撤销加入"}复习「${d.word}」`;
    case "test_start":
      return `${d.kind === "retest" ? "复测" : "限时测验"}开始 · ${d.minutes ?? "?"} 分钟 · ${d.papers ?? 0} 篇${d.hard ? " · 难卷" : ""}`;
    case "test_submit":
      return `交卷 · ${d.score ?? "?"}/10${d.spent != null ? ` · 用时 ${Math.max(1, Math.round(d.spent / 60000))} 分钟` : ""}${d.met ? " · 达标" : ""}${d.kind === "ceiling" ? " · 触及当前上限" : ""}${d.note ? ` · ${d.note}` : ""}`;
    case "sprint_begin": return `开始阅读技巧专项 · ${d.minutes} 分钟`;
    case "sprint_pick": return `专项「${d.name}」第 ${(d.n ?? 0) + 1} 步 · ${d.ok ? "答对" : "答错"}`;
    case "sprint_repair": return `专项「${d.name}」第 ${(d.n ?? 0) + 1} 步短练 · ${d.ok ? "通过" : "未通过"}`;
    case "sprint_advance": return `专项「${d.name}」第 ${d.n} 步完成`;
    case "sprint_pause": return "暂停专项";
    case "sprint_resume": return "继续专项";
    case "sprint_recall": return `隔日回忆「${d.name}」`;
    case "sprint_plan": return `设定计划 · ${d.when} · ${d.minutes} 分钟`;
    case "sprint_select": return `切换目标「${d.name}」`;
    case "sprint_replace": return `换卷（${d.papers ?? 0} 篇）`;
    case "records_withdraw": return `撤销记录 · ${d.label || d.key}`;
    case "records_restore": return `恢复记录 · ${d.label || d.key}`;
    case "blocked": return `操作未完成 · ${d.error || "被拦截"}`;
    case "lab_op": return `其他操作 · ${d.action || "?"}${d.op ? "/" + d.op : ""}`;
    default: return type;
  }
}

export function stats(events = []) {
  const n = (t) => events.filter((e) => e.type === t).length;
  const answers = events.filter((e) => e.type === "grow_answer");
  const last = events.at(-1);
  return {
    total: events.length,
    logins: n("login_ok"),
    views: n("page_view"),
    growAnswers: answers.length,
    growOk: answers.filter((e) => e.data?.ok).length,
    help: n("grow_hint") + n("hint"),
    lookups: n("word_lookup"),
    reveal: n("grow_reveal"),
    skip: n("grow_skip"),
    seen: n("grow_seen"),
    pauses: n("grow_pause") + n("practice_pause"),
    lastAt: last?.at ?? null,
  };
}

export function toCsv(rows) {
  const cell = (c) => {
    const s = String(c ?? "");
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  return "\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
