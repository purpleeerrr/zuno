import {pairedRetest} from "./paired.js";
import {
  readingEvidence,
  route,
  remaining,
  updateClock,
  begin,
} from "./flow.js";
import { units, repairs } from "./course.js";
import { papers } from "./lab.js";
import { lex } from "./lex.js";
import { approved, source, hintFromExplanation } from "./standards.js";
const usable = papers.filter(approved);
const byId = (id) => papers.find((x) => x.id === id);
const check = (x, err = "进度有变化，请刷新后再试") => {
  if (!x) throw Error(err);
};
const due = 86400000;
function showMethod(n, p) {
  return (n === 0 && p.pending) || n >= 4;
}
function queue(s, now) {
  const scores = units.map((u, i) => {
    const p = s.steps[i];
    return p.n === 4 && now >= p.at + due
      ? 0
      : p.n > 0 && p.n < 4
        ? 1
        : p.n === 0
          ? 2
          : p.n === 5 && !p.log[4]?.ok
            ? 3
            : 4;
  });
  return scores.indexOf(Math.min(...scores));
}
function card(s, i) {
  const p = s.steps[i],
    u = units[i],
    n = p.n;
  if (n === 0)
    return {
      text: u.scene,
      q: u.ask,
      opts: i % 2 ? [u.choices[1], u.choices[0], u.choices[2]] : u.choices,
      key: i % 2,
    };
  const [text, q, key, ...rest] = n === 1 ? u.guide : u.tests[n - 2];
  const opts = rest.slice(0, n === 1 ? 1 : 3);
  const k = (i * 3 + n + 1) % (opts.length + 1);
  opts.splice(k, 0, key);
  return { text, q, opts, key: k };
}
function finish(s, now) {
  const { ids, answers, start, end, hard } = s.exam;
  const rows = ids.flatMap((id) => byId(id).qs);
  const score = rows.filter((x, i) => answers[i] === x.key).length;
  const pre = !s.pair.pre;
  const record = {
    ids,
    answers,
    score,
    hard,
    minutes: s.pair.minutes,
    uncertain: s.exam.uncertain || {},
    spent: Math.min(end, now) - start,
    finishedAt: now,
  };
  s.exam = null;
  if (pre && score >= 8) {
    if (hard) {
      s.results.push({ ceiling: true, pre: record });
      s.pair = null;
    } else {
      s.screen = score;
      if (s.qualifier) (s.earlierScreens ??= []).push(s.qualifier);
      s.qualifier = record;
      s.pair = null;
      s.needHard = true;
    }
  } else if (pre) {
    s.pair.pre = record;
    if (s.results.length || s.steps.every((x) => x.n >= 4)) {
      (s.pastSteps ??= []).push(s.steps);
      s.steps = units.map(() => ({ n: 0, log: [] }));
    }
    s.pair.route = route(record, byId, s.steps);
    s.session = null;
    s.next = -1;
  } else {
    s.results.push({
      pre: s.pair.pre,
      post: record,
      groups: s.steps.filter((x) => x.n >= 4).length,
      met: score >= 8 && score - s.pair.pre.score >= 2,
    });
    s.pair = null;
  }
}
export function sprint(lab, x, now = Date.now()) {
  const last = lab.events.findLast((e) => !e.ok);
  const prior = last?.i === 0 && last.j === 0 && last.answer === "比较价格";
  const s = (lab.sprint ??= {
    active: last?.i ?? 0,
    steps: units.map(() => ({ n: 0, log: [] })),
    next: -1,
    results: [],
    when: "明天",
    minutes: 15,
  });
  const old = lab.runs.at(-1);
  const reserved =
    old && !["closed", "done", "ceiling"].includes(old.phase)
      ? Object.values(old.pool).flat()
      : [];
  const free = () =>
    usable.filter(
      (p) =>
        !lab.used.includes(p.id) &&
        !reserved.includes(p.id) &&
        !s.pair?.ids.includes(p.id),
    );
  const op = x.op;
  const recalls = () =>
    s.steps
      .map((p, i) => ({ p, i }))
      .filter(({ p }) => p.n === 4 && now >= p.at + due);
  if (s.pair?.pre && !s.pair.route)
    s.pair.route = route(s.pair.pre, byId, s.steps);
  updateClock(s, op, now);
  if (s.exam && now >= s.exam.end) finish(s, now);
  else if (s.exam) {
    if (op === "mark") {
      check(
        Number.isInteger(x.k) &&
          x.k >= 0 &&
          x.k < 10 &&
          [0, 1, 2, 3].includes(x.value),
      );
      s.exam.answers[x.k] = x.value;
    }
    if (op === "flag") {
      check(
        Number.isInteger(x.k) &&
          x.k >= 0 &&
          x.k < 10 &&
          s.exam.answers[x.k] != null,
      );
      const flags = (s.exam.uncertain ??= {});
      if (flags[x.k]) delete flags[x.k];
      else flags[x.k] = true;
    }
    if (op === "submit") finish(s, now);
    if (op === "replace") {
      const left = free();
      if (left.length >= 2) {
        const ids = s.exam.ids.map((id) => {
          left.sort(
            (a, b) => Math.abs(a.d - byId(id).d) - Math.abs(b.d - byId(id).d),
          );
          return left.shift().id;
        });
        s.pair.ids.splice(s.pair.pre ? 2 : 0, 2, ...ids);
      } else {
        if (s.pair.pre) (s.earlierScreens ??= []).push(s.pair.pre);
        s.pair = null;
      }
      s.exam = null;
    }
  } else if (op === "recall") {
    check(recalls().length && (s.pair?.pre || s.results.length));
    s.active = recalls()[0].i;
    s.recalling = true;
  } else if (op === "pause" && s.recalling) {
    s.recalling = false;
    s.active = remaining(s)[0]?.i ?? s.active;
  } else if (op === "begin") {
    begin(s, x.minutes, now);
  } else if (op === "resume") {
    check(s.session?.left > 0 && remaining(s).length);
    s.session.live = true;
    s.session.tick = now;
  } else if (op === "start") {
    if (s.pair?.pre) {
      if (lab.growth?.task) {
        const a = lab.growth.task;
        lab.growth.log.push({
          at: now,
          version: 1,
          i: a.i,
          scene: a.scene,
          op: "endCycle",
        });
        lab.growth.task = null;
      }
      check(
        pairedRetest(lab) || lab.growth?.trainedAt >= s.pair.pre.finishedAt ||
          s.pair.route.some(
            ({ i }) =>
              s.steps[i].n >= 4 &&
              s.steps[i].at >= (s.pair.pre.finishedAt ?? 0),
          ),
        "先完成一组练习，再复测",
      );
      s.session = null;
    }
    if (!s.pair) {
      check([15, 20, 30].includes(x.minutes));
      const pool = free();
      check(pool.length >= 4, "未用且核对过的材料不足，暂时不能配卷。");
      const group = s.needHard ? pool.slice(-4) : pool.slice(0, 4);
      s.pair = {
        ids: [0, 3, 1, 2].map((k) => group[k].id),
        hard: !!s.needHard,
        minutes: x.minutes,
      };
      s.needHard = false;
    }
    const ids = s.pair.pre ? s.pair.ids.slice(2) : s.pair.ids.slice(0, 2);
    check(ids.every((id) => !lab.used.includes(id)));
    lab.used.push(...ids);
    s.exam = {
      ids,
      answers: {},
      start: now,
      end: now + s.pair.minutes * 60000,
      hard: s.pair.hard,
    };
  } else if (op === "plan") {
    check(
      Number.isInteger(x.next) &&
        x.next >= -1 &&
        x.next < units.length &&
        ["今天", "明天", "后天"].includes(x.when),
    );
    check(
      Number.isInteger(x.minutes) && x.minutes > 0 && x.minutes <= 180,
      "请填 1–180 分钟",
    );
    Object.assign(s, {
      when: x.when,
      next: x.next,
      minutes: x.minutes,
      planned: now,
      scheduled: now + ["今天", "明天", "后天"].indexOf(x.when) * due,
    });
  } else if (op === "select") {
    check(Number.isInteger(x.index) && units[x.index]);
    s.active = x.index;
    if (x.index === s.next) {
      s.next = -1;
      s.scheduled = null;
    }
  } else if (op === "pick") {
    const p = s.steps[s.active];
    check(!p.pending && p.n < 5 && (p.n < 4 || now >= p.at + due));
    const { opts, key } = card(s, s.active);
    check(Number.isInteger(x.value) && opts[x.value]);
    const ok = x.value === key;
    p.pending = { ok, choice: x.value, answer: opts[key], at: now };
  } else if (op === "repair") {
    const p = s.steps[s.active];
    check(
      p.pending &&
        !p.pending.ok &&
        !p.pending.repair &&
        p.n > 0 &&
        [0, 1].includes(x.value),
    );
    p.pending.repair = { ok: x.value === (s.active + p.n) % 2 };
  } else if (op === "advance") {
    const p = s.steps[s.active];
    check(p.pending);
    p.log.push(p.pending);
    p.pending = null;
    p.n++;
    p.at = now;
    if (s.recalling && p.n === 5) {
      s.recalling = !!recalls().length;
      s.active = s.recalling
        ? recalls()[0].i
        : (remaining(s)[0]?.i ?? s.active);
    }
    if (s.session && p.n === 4) {
      const next = remaining(s)[0];
      if (next) s.active = next.i;
      else s.session = null;
    }
  }
  if (
    op === "get" &&
    !s.pair?.pre &&
    !s.recalling &&
    s.scheduled &&
    now >= s.scheduled &&
    !s.steps[s.active].pending &&
    !s.exam &&
    s.next >= 0 &&
    s.steps[s.next].n < 4
  ) {
    s.active = s.next;
    s.next = -1;
    s.scheduled = null;
  }
  const i = s.active,
    p = s.steps[i],
    u = units[i],
    n = p.n;
  const out = {
    dueCount: recalls().length,
    order: s.pair?.route || [],
    session: s.recalling
      ? { recall: true, live: true }
      : s.pair?.pre
        ? s.session
        : null,
    canRetest:
      pairedRetest(lab) || lab.growth?.trainedAt >= s.pair?.pre?.finishedAt ||
      s.pair?.route?.some(
        ({ i }) =>
          s.steps[i].n >= 4 && s.steps[i].at >= (s.pair.pre.finishedAt ?? 0),
      ),
    prior,
    active: i,
    now,
    next: s.next,
    minutes: s.minutes,
    when: s.when,
    scheduled: s.scheduled,
    recommend: queue(s, now),
    summaries: s.steps.map((v, k) => ({
      n: v.n,
      name: units[k].short,
      skill: units[k].skill,
      log: v.log.map((e) => e.ok),
      at: v.at,
    })),
    intro: {
      title: u.title,
      skill: u.skill,
      word: u.word,
      why: u.why,
      intro: u.intro,
      tip: showMethod(n, p) ? u.tip : undefined,
      ...(n === 0 && p.pending
        ? { good: u.good, bad: u.bad, base: u.base, formula: u.formula }
        : {}),
    },
    n,
    pending: p.pending,
    due: p.at + due,
    results: s.results.map((z) => ({
      pre: z.pre.score,
      post: z.post?.score,
      groups: z.groups,
      met: z.met,
      ceiling: z.ceiling,
    })),
    pendingPair: !!s.pair && !s.pair.pre,
    pendingHard: !!s.pair?.hard && !s.pair.pre,
    needHard: s.needHard,
    screen: s.screen,
    pre: s.pair?.pre?.score,
    limit: s.pair?.minutes,
    skipped: s.pair?.pre ? 10 - Object.keys(s.pair.pre.answers).length : 0,
    remaining: free().length,
  };
  if (s.exam) {
    const { ids, end, answers } = s.exam;
    return {
      now,
      retest: !!s.pair?.pre,
      exam: {
        end,
        answers,
        uncertain: s.exam.uncertain || {},
        parts: ids.map((id) => {
          const { txt, qs } = byId(id);
          return {
            txt,
            origin:
              byId(id).source === "original"
                ? "Zuno 自编"
                : id.slice(0, 4) +
                  " 年 " +
                  Number(id.slice(4, 6)) +
                  " 月 · 第 " +
                  id[7] +
                  " 套",
            qs: qs.map(({ q, opts }) => ({ q, opts })),
          };
        }),
      },
    };
  }
  const lastTest = s.results.at(-1);
  const observed =
    s.pair?.pre ??
    (s.needHard ? s.qualifier : (lastTest?.post ?? lastTest?.pre));
  if (observed?.ids)
    out.reading = {
      rows: readingEvidence(observed, byId),
      score: observed.score,
      spent: observed.spent,
      finishedAt: observed.finishedAt,
      original: byId(observed.ids[0]).source === "original",
    };
  if (n < 4 || (n === 4 && now >= p.at + due)) {
    const { text, q, opts } = card(s, i);
    out.card = { text, q, opts };
    if (p.pending && !p.pending.ok && n > 0) {
      const [scene, q, a, b, rule] = repairs[i][n - 1];
      out.repair = {
        scene,
        q,
        opts: (i + n) % 2 ? [b, a] : [a, b],
        rule: p.pending.repair ? rule : null,
      };
    }
    if (p.pending && n > 0) {
      const row = n === 1 ? u.guide : u.tests[n - 2];
      out.explain = row.at(-1);
      out.anchor = n === 1 ? text.split("*")[1] : row.at(-2);
    }
  }
  if (op === "source") {
    out.source = source;
    out.lexSize = Object.keys(lex).length;
    out.cet = Object.values(lex).filter((w) => w.cet).length;
  }
  if (op === "word") {
    const w = String(x.word).trim().toLowerCase();
    check(/^[a-zé .'-]{1,40}$/.test(w), "请输入一个英文单词");
    out.word = lex[w] || null;
  }
  if (op === "review") {
    const z = s.results.at(-1);
    check(z);
    out.review = [z.pre, z.post].filter(Boolean).map((t) =>
      t.ids.map((id, j) => {
        const a = byId(id);
        return {
          txt: a.txt,
          url: a.source,
          pdf: source.find((x) => x.url === a.source).pdf,
          qs: a.qs.map((v, k) => ({
            q: v.q,
            anchor: hintFromExplanation(a, k),
            key: v.opts[v.key],
            picked: v.opts[t.answers[j * 5 + k]],
            uncertain: !!t.uncertain?.[j * 5 + k],
          })),
        };
      }),
    );
  }
  return out;
}
