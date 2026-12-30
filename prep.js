// Workload suggestions are starting points. Never convert them to CET scores.
const day = 86400000;
const topic = ["短篇新闻", "长对话", "听力篇章"];
const probes = ["202306-1", "202306-2", "202212-1", "202212-2"];
const valid = (s) => s.history.filter((r) => r.measure?.valid);
export const clips = (id) =>
  id.endsWith("/all")
    ? Array.from({ length: 8 }, (_, i) => id.slice(0, -3) + i)
    : [id];

export function held(s, tracks) {
  if (!s) return [];
  const seen = new Set(
    [...s.history, ...Object.values(s.paused || {})]
      .filter((r) => r.kind === "listen")
      .map((r) => r.id.split("/")[1]),
  );
  const candidates = new Set([...probes, ...tracks.map((t) => t.id)]);
  return [...candidates]
    .filter(
      (code) =>
        tracks.some(
          (t) => t.id === code && t.bounds.at(-1) - t.bounds[0] <= 1490,
        ) &&
        !s.familiar?.includes(code) &&
        !seen.has(code) &&
        !s.paused?.["listen/" + code + "/all"] &&
        (s.task?.startedAt || s.task?.id.split("/")[1] !== code),
    )
    .slice(0, Math.max(0, 2 - valid(s).length));
}

export function listenResult(a, data, now, played) {
  const elapsed = (now - a.startedAt) / 1000;
  const duration = data.end - data.start;
  const valid =
    !a.interrupted &&
    !a.seen &&
    !a.retry &&
    played === true &&
    a.pos >= data.end - 1 &&
    elapsed >= duration - 2 &&
    elapsed <= 1500;
  return {
    valid,
    at: now,
    sections: [
      [1, 7],
      [8, 15],
      [16, 25],
    ].map(([from, to], i) => ({
      name: topic[i],
      total: to - from + 1,
      right: data.qs.filter(
        (q) => q.n >= from && q.n <= to && a.answers[q.n] === q.key,
      ).length,
    })),
  };
}
export function readingRecord(lab) {
  const sprint = lab.sprint;
  const r = sprint?.results?.at(-1);
  const test =
    sprint?.pair?.pre ??
    (sprint?.needHard ? sprint.qualifier : (r?.post ?? r?.pre));
  if (!test) return;
  const answered = Object.keys(test.answers || {}).length;
  return {
    score: test.score,
    hard: !!test.hard,
    answered,
    at: test.finishedAt,
  };
}
function stage(right, total) {
  return right == null
    ? "待测"
    : right < total * 0.6
      ? "补基础"
      : right < total * 0.8
        ? "练稳定"
        : "攻难点";
}
function weakest(r) {
  if (!r || r.right === 25) return;
  // A missed passage question has twice the test weight of a missed news item.
  const loss = r.measure.sections.map(
    (v, i) => (v.total - v.right) * (i === 2 ? 2 : 1),
  );
  return loss.indexOf(Math.max(...loss));
}
export function poolStats(s, t) {
  const week = new Set(),
    done = new Set(),
    after = new Set();
  const first = valid(s)[0];
  for (const r of s.history) {
    if (r.kind === "word" || r.retry) continue;
    for (const id of clips(r.id)) {
      if (!done.has(id) && !r.seen && !r.measure) {
        if (r.day >= t - 6 && r.day <= t) week.add(id);
        if (first && r.kind === "listen" && r.at > first.measure.at)
          after.add(id);
      }
      done.add(id);
    }
  }
  return { week, done, after };
}
export function plan(lab, tracks, t, now, pools) {
  const s = lab.practice;
  const { week, done, after } = poolStats(s, t);
  const { goal = "稳步提高", weeks = 6 } = s.plan || {};
  const reserved = held(s, tracks);
  const tests = valid(s),
    first = tests[0],
    last = tests.at(-1);
  const read = readingRecord(lab);
  const rs = stage(read?.answered >= 8 ? read.score : null, 10);
  const ls = stage(last?.right, 25);
  const weak = weakest(last);
  const days = first
    ? Math.max(0, Math.ceil((first.measure.at + 7 * day - now) / day))
    : 0;
  const need = first ? Math.max(0, 8 - after.size) : 0;
  const high = goal === "冲高分",
    basic = goal === "基础达标";
  const short = weeks === 2;
  const load = {
    listen:
      ls === "待测"
        ? 0
        : ls === "补基础"
          ? 5
          : ls === "练稳定"
            ? high
              ? 12
              : 8
            : high
              ? 16
              : 8,
    read:
      rs === "待测"
        ? 0
        : rs === "补基础"
          ? basic
            ? 2
            : 3
          : high && !short
            ? 6
            : basic
              ? 3
              : 4,
    match: rs === "补基础" || basic ? 1 : 2,
    bank: high && rs === "攻难点" ? 2 : 1,
    write: high || short ? 2 : 1,
    translate: high || short ? 2 : 1,
  };
  if (weeks >= 8 && ls === "补基础") load.listen = 4;
  if (weeks === 4 && !basic && ls === "练稳定") load.listen = 12;
  if (tests.length === 2 && first.right >= 20 && last.right >= 20)
    load.listen = 8;
  const workload = Object.entries(load).map(([kind, target]) => {
    const pool = pools[kind];
    const count = [...week].filter((id) => id.startsWith(kind + "/")).length;
    const fresh = pool.filter(
      (id) =>
        !done.has(id) &&
        !(kind === "listen" && s.familiar?.includes(id.split("/")[1])) &&
        (kind !== "read" || !lab.used.includes(id.slice(5))),
    );
    return {
      kind,
      count,
      target,
      left: fresh.length,
      shortfall: Math.max(0, target * weeks - count - fresh.length),
    };
  });
  const pending = new Set(
    [...Object.keys(s.paused || {}), ...(s.task ? [s.task.id] : [])].flatMap(
      clips,
    ),
  );
  const fresh = (id) =>
    !done.has(id) &&
    !pending.has(id) &&
    !(id.startsWith("listen/") && s.familiar?.includes(id.split("/")[1]));
  const whole = tracks
    .map((v) => "listen/" + v.id + "/all")
    .find((id) => clips(id).every((k) => pools.listen.includes(k) && fresh(k)));
  const clip = pools.listen.filter(fresh).sort((a, b) => {
    const priority = (id) =>
      [0, 0, 0, 1, 1, 2, 2, 2][+id.at(-1)] === weak ? 1 : 0;
    return priority(b) - priority(a);
  })[0];
  const listenNext = ls === "攻难点" && whole ? whole : clip;
  const readNext = pools.read.find(
    (id) => fresh(id) && !lab.used.includes(id.slice(5)),
  );
  const readyForHard = !!lab.sprint?.needHard;
  const review =
    tests.length === 2
      ? last.right >= 20 && first.right >= 20
        ? "两次都达到八成，可改为每周一套保温。"
        : last.right > first.right
          ? "本次答对更多，下一轮保持练习量。"
          : "本次没有提高，先精听错得最多的题型。"
      : "";
  return {
    goal,
    weeks,
    read,
    rs,
    ls,
    days,
    need,
    workload,
    listenNext,
    readNext,
    readyForHard,
    review,
    topic: topic[weak],
    reserved: reserved.length,
    probe: reserved[0],
    tests: tests.map((r) => ({ right: r.right, sections: r.measure.sections })),
    nextMeasure: !!reserved.length && !days && !need && !s.task,
    inProgress: s.task?.startedAt && !s.task.result ? s.task.id : undefined,
  };
}

export function writingType(id) {
  const code = id.split("/")[1];
  if (/^201906/.test(code)) return "新闻报道";
  if (code === "202112-3") return "活动报告";
  if (code === "202209-1") return "申请信";
  if (/^(202206|202112|202606-2)/.test(code)) return "提案";
  if (code === "202306-1") return "调查回复";
  if (/^202012/.test(code)) return "变化说明";
  return "观点短文";
}
export function rotateWriting(list, s) {
  const used = s.history.filter((x) => x.kind === "write").map((x) => x.id);
  // Prioritize unfamiliar formats and avoid consecutive variants of a single sitting.
  const priority = (id) => {
    if (used.includes(id)) return -1000;
    const prev = used.findLastIndex((x) => writingType(x) === writingType(id));
    const same = used.at(-1)?.slice(0, 12) === id.slice(0, 12);
    return (prev < 0 ? 100 : used.length - prev) - (same ? 150 : 0);
  };
  return [...list].sort((a, b) => priority(b) - priority(a));
}

// External papers are reported by the learner. They never feed the independent
// skill ledger, reservation logic or weekly exercise count.
const parts = { news: 7, talk: 8, passages: 10, bank: 10, match: 10, read: 10 };
const dateKey = (t) => new Date(t * day).toISOString().slice(0, 10);
const goalFor = (s) => s.plan?.goal || "稳步提高";
const targetFor = (goal) => ({ 基础达标: 60, 稳步提高: 70, 冲高分: 80 })[goal];
const normalize = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, "");

export function recordMock(s, input, today) {
  const m = input?.mock;
  const name = typeof m?.name === "string" ? m.name.trim() : "";
  if (!normalize(name) || name.length > 48) throw Error("填入能区分试卷的名称");
  const t = Date.parse(m.date) / day;
  if (!Number.isInteger(t) || t > today || t < 0 || dateKey(t) !== m.date)
    throw Error("请核对考试日期");
  const rows = s.mocks || [];
  const editing = input.key != null;
  const previous = editing && rows.find((r) => r.key === input.key);
  if (editing && !previous) throw Error("找不到要修改的记录");
  if (
    rows.some(
      (r) => r.key !== input.key && normalize(r.name) === normalize(name),
    )
  )
    throw Error("这份卷已记录，请打开原记录修改");
  const key = editing ? input.key : (s.mockSeq || 0) + 1;
  const row = { key, name, date: m.date, goal: goalFor(s) };
  for (const [field, max] of Object.entries(parts)) {
    const n = m[field];
    if (!Number.isInteger(n) || n < 0 || n > max)
      throw Error("请核对各题型答对数");
    row[field] = n;
  }
  for (const field of ["writing", "translation"]) {
    if (!["pending", "met", "revise"].includes(m[field]))
      throw Error("请选择写译批改情况");
    row[field] = m[field];
  }
  row.solo = m.solo === true;
  row.timed = m.timed === true;
  if (!editing) s.mockSeq = key;
  s.mocks = [row, ...rows.filter((r) => r.key !== key)];
}

// The exam weights are used within each component only. No reported-score prediction.
function assessMocks(s, today) {
  const goal = goalFor(s),
    target = targetFor(goal);
  const rows = (s.mocks || [])
    .map((row) => {
      const listen = ((row.news + row.talk + row.passages * 2) * 100) / 35;
      const read = ((row.bank * 0.5 + row.match + row.read * 2) * 100) / 35;
      const gaps = [];
      if (!row.solo) gaps.push("非独立新卷");
      if (!row.timed) gaps.push("未按时完成");
      if (listen < target) gaps.push("听力未达标");
      if (read < target) gaps.push("阅读未达标");
      if (row.goal !== goal) gaps.push("目标已变，需重新核对写译");
      else
        for (const [k, n] of [
          ["writing", "写作"],
          ["translation", "翻译"],
        ]) {
          if (row[k] !== "met")
            gaps.push(n + (row[k] === "pending" ? "待批改" : "需改进"));
        }
      const age = today - Date.parse(row.date) / day;
      return {
        ...row,
        listenPct: Math.floor(listen * 10) / 10,
        readPct: Math.floor(read * 10) / 10,
        recent: age >= 0 && age < 30,
        gaps,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.key - a.key);
  const recent = rows.filter((m) => m.recent).slice(0, 2);
  const pair = recent.length === 2 && recent[0].date !== recent[1].date;
  const comparable = pair && recent.every((m) => m.solo && m.timed);
  const ok = comparable && recent.every((m) => !m.gaps.length);
  const profile = comparable ? {} : null;
  if (profile) {
    for (const key of ["listenPct", "readPct"]) {
      const values = recent.map((r) => r[key]);
      profile[key] = {
        low: Math.min(...values),
        high: Math.max(...values),
        met: values.filter((v) => v >= target).length,
      };
    }
    for (const key of ["writing", "translation"]) {
      const grades = recent.map((r) => (r.goal === goal ? r[key] : "pending"));
      profile[key] = {
        met: grades.filter((v) => v === "met").length,
        pending: grades.filter((v) => v === "pending").length,
      };
    }
  }
  return {
    rows,
    goal,
    target,
    today: dateKey(today),
    ok,
    profile,
    pair,
    recent: recent.length,
  };
}

// A paired retest has the same time limit by construction, even in archives
// predating the minutes field. Do not pool difficulty bands or single scores.
function comparisons(read, history) {
  const used = new Set();
  const pairs = [];
  for (const { pre, post } of read?.results || []) {
    const tests = [pre, post].filter(Boolean);
    const ids = tests.flatMap((v) => v.ids || []);
    const fresh =
      ids.length === 4 &&
      new Set(ids).size === 4 &&
      !ids.some((id) => used.has(id));
    ids.forEach((id) => used.add(id));
    if (
      !post ||
      !pre ||
      !fresh ||
      !!pre.hard !== !!post.hard ||
      (pre.minutes && post.minutes && pre.minutes !== post.minutes)
    )
      continue;
    if (
      !tests.every(
        (v) =>
          v.ids?.length === 2 &&
          Number.isFinite(v.finishedAt) &&
          !v.issue &&
          !v.seen &&
          !v.retry &&
          !v.assisted &&
          !v.interrupted &&
          Number.isInteger(v.score) &&
          v.score >= 0 &&
          v.score <= 10 &&
          Array.from({ length: 10 }, (_, i) => v.answers?.[i]).every((x) =>
            [0, 1, 2, 3].includes(x),
          ),
      )
    )
      continue;
    pairs.push({
      scores: [pre.score, post.score],
      hard: !!post.hard,
      unsure: tests.reduce(
        (n, v) => n + Object.values(v.uncertain || {}).filter(Boolean).length,
        0,
      ),
      start: pre.finishedAt,
      end: post.finishedAt,
    });
  }
  const recordings = new Set();
  const heard = [];
  for (const r of history) {
    if (r.kind !== "listen") continue;
    const code = r.id.split("/")[1];
    if (
      !recordings.has(code) &&
      r.id.endsWith("/all") &&
      r.measure?.valid &&
      !r.seen &&
      !r.retry &&
      !r.interrupted &&
      !r.assisted &&
      r.total === 25 &&
      Number.isInteger(r.right) &&
      r.right >= 0 &&
      r.right <= 25 &&
      Number.isFinite(r.measure.at)
    )
      heard.push(r);
    recordings.add(code);
  }
  const [a, b] = heard.slice(-2);
  return {
    read: pairs.at(-1) ?? null,
    listen: b
      ? { scores: [a.right, b.right], start: a.measure.at, end: b.measure.at }
      : null,
  };
}

export function studyReport(lab, t) {
  const s = lab.practice;
  const history = s.history;
  const read = lab.sprint,
    previous = read?.results?.at(-1);
  const active = !!(read?.pair?.pre || read?.needHard);
  const snapshot = (test) =>
    test
      ? {
          score: test.score,
          answered: Object.keys(test.answers || {}).length,
          unsure: Object.values(test.uncertain || {}).filter(Boolean).length,
          seconds: Number.isFinite(test.spent)
            ? Math.round(test.spent / 1000)
            : null,
          hard: !!test.hard,
          at: test.finishedAt,
        }
      : null;
  const reading = active
    ? [snapshot(read.pair?.pre ?? read.qualifier)]
    : [snapshot(previous?.pre), snapshot(previous?.post)].filter(Boolean);
  const listening = valid(s).map((r) => ({ score: r.right, at: r.measure.at }));
  const practice = {};
  for (const k of ["bank", "match", "write", "translate"]) {
    const rows = history.filter((r) => r.kind === k && !r.retry);
    const first = rows.filter((r) => !r.seen);
    const latest = first.at(-1);
    practice[k] = {
      done: new Set(rows.map((r) => r.id)).size,
      revised: new Set(
        rows
          .filter(
            (r) => r.revision?.trim() && r.revision.trim() !== r.draft?.trim(),
          )
          .map((r) => r.id),
      ).size,
      latest: latest?.right,
      total: latest?.total,
    };
  }
  return {
    comparisons: comparisons(read, history),
    reading,
    listening,
    practice,
    active,
    ceiling: !active && !!previous?.ceiling,
    interrupted: history.some((r) => r.measure && !r.measure.valid),
    mocks: assessMocks(s, t),
  };
}
