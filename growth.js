import {paired,pairedSummary,pairedRetest} from "./paired.js";
import {adaptive,overview} from "./adaptive.js";
import { lex } from "./lex.js";
import { targets, prerequisite, starter } from "./scenarios.js";
export const day = 86400000;
const ok = (v, msg = "进度有更新，请刷新") => {
  if (!v) throw Error(msg);
};
const base = () => ({
  version: 1,
  items: targets.map(() => ({ state: 4, seen: 0 })),
  log: [],
  screen: [],
});
const local = (t) => new Date(t).toDateString();
function next(lab, s, now) {
  const pre = lab.sprint?.pair?.pre;
  if (!pre) return null;
  if (s.task) return s.task.i;
  const route = lab.sprint.pair.route || [];
  const score = (i) => {
    const a = s.items[i],
      g = targets[i].group;
    if (a.seen >= targets[i].scenes.length || a.due > now) return Infinity;
    if (a.due) return a.due / day - now / day - 1000;
    return (
      (a.state === 4 ? 100 : 0) +
      (route[0]?.i === g && (route[0].miss.length || route[0].unsure?.length)
        ? -15
        : 0) +
      (s.screen.some((x, k) => !x.ok && starter[k][6] === g) ? -10 : 0) +
      route.findIndex((r) => r.i === g) * 2 +
      i / 10
    );
  };
  return (
    targets
      .map((_, i) => i)
      .filter((i) => isFinite(score(i)))
      .sort((a, b) => score(a) - score(b))[0] ?? null
  );
}
const labels = ["独立通过", "待验证", "需提示", "补基础", "未测"];
export function panel(lab, now = Date.now()) {
  const s = lab.growth || base(),
    z = lab.sprint,
    pre = z?.pair?.pre,
    last = z?.results.at(-1),
    i = next(lab, s, now);
  const items = s.items.map((a, k) => {
    const events = s.log.filter((e) => e.i === k),
      t = targets[k],
      entry = events.at(-1);
    return {
      ...a,
      name: t.name,
      group: t.group,
      word: t.word,
      source: lex[t.word === "linked" ? "link" : t.word].outline[0],
      last: entry?.at,
      help: events.some((e) => e.help),
      evidence: events
        .filter((e) => e.outcome)
        .slice(-4)
        .map((e) => [e.at, e.outcome, e.scene + 1]),
      empty: a.seen >= t.scenes.length && s.task?.i !== k,
    };
  });
  const change = s.log.findLast((e) => e.outcome);
  const lead = items[i];
  const reason =
    lead &&
    (s.task
      ? "暂停续练"
      : lead.due
        ? "隔日验证到期"
        : lead.state !== 4
          ? "上次" + (lead.gap || labels[lead.state])
          : s.screen.some((e, k) => !e.ok && starter[k][6] === lead.group)
            ? "基础小测未通过"
            : z.pair.route?.find((r) => r.i === lead.group)?.miss.length
              ? "前测同类失分"
              : "尚未测过");
  const start = pre?.finishedAt;
  return {
    pilot: pairedSummary(lab,now),
    adaptive: overview(lab, now),
    rev: lab.rev,
    items,
    labels,
    reason,
    change: change && {
      i: change.i,
      from: change.before,
      to: change.outcome === "待验证" ? "当天独立" : change.outcome,
      at: change.at,
    },
    now,
    today: items.filter((a) => a.first && local(a.first) === local(now)).length,
    pre: pre?.score ?? (z?.needHard ? null : last?.pre.score),
    post: !pre && !z?.needHard ? last?.post?.score : null,
    hard: z?.needHard,
    ceiling: !pre && last?.ceiling,
    active: !!pre,
    day: start ? Math.floor((now - start) / day) + 1 : 0,
    screen: s.screen.map((x, k) => [starter[k][0], x.ok, x.value]),
    screenSize: starter.length,
    suggested: starter[s.screen.findIndex((e) => !e.ok)]?.[0],
    i,
    mode:
      i === null
        ? null
        : s.task
          ? "继续"
          : items[i].due
            ? "隔日验证"
            : items[i].state === 4
              ? "先试"
              : "撤提示",
    minutes: s.minutes || 5,
    paused: !!s.task,
    canPost:
      !!pre &&
      (pairedRetest(lab) || s.trainedAt >= start ||
        z.steps?.some((step) => step.n >= 4 && step.at >= start)),
    limit: z?.pair?.minutes,
  };
}
function question(s) {
  const a = s.task,
    t = targets[a.i];
  if (a.probe != null) {
    const [name, line, q, l, r, key, demo] = prerequisite(
      a.i,
      a.scene,
      a.probe,
    );
    return { name, line, q, opts: [l, r], key, demo };
  }
  return { ...t.scenes[a.scene], name: t.name, demo: t.demo };
}
function expose(s, now) {
  if (s.screening && !s.task) {
    const [name, line, q, l, r] = starter[s.screen.length];
    return {
      screening: true,
      name,
      line,
      q,
      opts: [l, r],
      index: s.screen.length + 1,
    };
  }
  if (!s.task) return {};
  const a = s.task,
    { key, demo, line, ...safe } = question(s);
  return {
    task: {
      ...safe,
      line: a.help || a.feedback ? line : line.replaceAll("*", ""),
      help: a.help,
      probe: a.probe != null,
      phase: a.phase,
      feedback: a.feedback,
      demo: (a.help === 2 && a.probe == null) || a.feedback ? demo : null,
      answer: a.feedback ? safe.opts[key] : null,
      selected: a.selected,
      deadline: s.deadline,
      paused: !s.deadline || now >= s.deadline,
      count: s.count,
    },
  };
}
function launch(lab, s, now) {
  const i = next(lab, s, now);
  if (i === null) return;
  const a = s.items[i];
  s.task = {
    i,
    scene: a.seen++,
    phase: a.due ? "隔日验证" : a.state === 4 ? "自己试" : "撤提示",
    help: 0,
    shown: now,
  };
  s.log.push({ version: 1, at: now, i, scene: s.task.scene, op: "shown" });
}
export function grow(lab, x, now = Date.now()) {
  const s = (lab.growth ??= base());
  const { op, value } = x;
  ok(!lab.sprint?.exam, "请先交卷");
  if (["pairView","joinPair","pairAnswer","pairTeach","pairHidden","pairTimeout"].includes(op)) return paired(lab,op,value,now);
  if (["schedule","explore","respond","clarify","pace","span","aim"].includes(op)) return adaptive(lab,op,value,now);
  if (op === "diagnose") {
    ok(!lab.sprint?.pair?.pre && s.screen.length < starter.length);
    s.screening = true;
  } else if (s.screening && op === "answer") {
    ok([0, 1, 2].includes(value));
    s.screen.push({
      at: now,
      ok: value === starter[s.screen.length][5],
      value,
    });
    s.screening = s.screen.length < starter.length;
  } else if (op === "start") {
    ok(lab.sprint?.pair?.pre, "先做阅读前测");
    ok(
      Number.isInteger(value) && value >= 1 && value <= 120,
      "请选择 1–120 分钟",
    );
    if (s.task && !s.task.feedback && s.deadline && now >= s.deadline)
      grow(lab, { op: "skip" }, now);
    s.screening = false;
    s.count = 0;
    s.minutes = value;
    s.deadline = now + value * 60000;
    if (!s.task) launch(lab, s, now);
  } else if (op === "pause") {
    if (s.task && !s.task.feedback && s.deadline && now >= s.deadline)
      grow(lab, { op: "skip" }, now);
    if (s.task?.feedback) s.task = null;
    s.deadline = 0;
  } else if (op !== "get") {
    const a = s.task;
    ok(lab.sprint?.pair?.pre && a);
    const b = s.items[a.i],
      q = question(s);
    const event = {
      version: 1,
      at: now,
      i: a.i,
      scene: a.scene,
      op,
      help: a.help,
      probe: a.probe,
      phase: a.phase,
      before: labels[b.state],
      value,
    };
    const end = (outcome, feedback = outcome) => {
      a.feedback = feedback;
      event.outcome = outcome;
      s.count++;
    };
    if (op === "next") {
      ok(a.feedback);
      s.task = null;
      if (now < s.deadline) launch(lab, s, now);
    } else {
      ok(!a.feedback);
      if (
        now >= s.deadline ||
        ["seen", "skip", "reveal", "lookup"].includes(op)
      ) {
        const reason =
          now >= s.deadline
            ? "超时"
            : {
                seen: "已见过",
                skip: "跳过",
                reveal: "查看答案",
                lookup: "查词",
              }[op];
        event.invalid = reason;
        if (b.due) b.due = now;
        end(reason, reason + " · 不计独立");
      } else if (op === "hint") {
        ok(a.probe == null && a.help < 2);
        a.help++;
        event.help = a.help;
      } else {
        ok(op === "answer" && [0, 1].includes(value));
        const right = value === q.key;
        event.ok = right;
        a.selected = value;
        if (a.probe != null) {
          if (!right) {
            b.state = 3;
            b.gap = q.name;
            end("补基础", "补" + q.name);
          } else if (a.probe + 1 < 3) {
            a.probe++;
            delete a.selected;
          } else {
            b.state = 1;
            b.gap = "待定位";
            end("待定位", "基础探测通过 · 换情境再试");
          }
        } else if (!a.help) {
          event.first = true;
          const fresh =
            !s.log.some(
              (e) => e.i === a.i && e.scene === a.scene && e.op !== "shown",
            ) &&
            s.log.filter(
              (e) => e.i === a.i && e.scene === a.scene && e.op === "shown",
            ).length === 1;
          if (!fresh) {
            end("已见过", "重做 · 不计独立");
          } else if (right) {
            const verified =
              !!b.pass &&
              a.shown - b.pass.at >= day &&
              b.pass.scene !== a.scene;
            b.state = verified ? 0 : 1;
            b.pass = { at: now, scene: a.scene };
            b.due = now + (verified ? 3 : 1) * day;
            b.gap = null;
            s.trainedAt = now;
            if (verified) b.first ??= now;
            end(
              verified ? "独立通过" : "待验证",
              verified ? "隔日独立通过" : "独立答对 · 待隔日验证",
            );
          } else {
            delete b.pass;
            delete b.due;
            b.state = 1;
            b.gap = "待定位";
            a.help = 1;
            event.outcome = "待定位";
          }
        } else if (right) {
          delete b.pass;
          delete b.due;
          b.state = 2;
          b.gap = null;
          end("需提示", "提示后答对 · 换题撤提示");
        } else if (a.help === 1) a.help = 2;
        else {
          a.probe = 0;
          delete a.selected;
        }
      }
    }
    s.log.push(event);
  }
  return expose(s, now);
}
