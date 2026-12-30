// Daily study shares the archive and unseen-passage ledger with the two reading assessments.
import fs from "node:fs";
import { papers } from "./lab.js";
import { approved, hintFromExplanation } from "./standards.js";
export const library = JSON.parse(
  fs.readFileSync(new URL("private/drills.json", import.meta.url)),
);
import { contexts, scaffolds } from "./vocabulary.js";
import { lex, words, band } from "./lex.js";
const cues = JSON.parse(
  fs.readFileSync(new URL("research/cues.json", import.meta.url)),
);
import { readingTags } from "./flow.js";
import {
  recordMock,
  studyReport,
  clips,
  held,
  listenResult,
  plan,
  poolStats,
  rotateWriting,
  writingType,
} from "./prep.js";
const groups = [1, 3, 5, 8, 12, 16, 19, 22, 26];
const kinds = ["word", "listen", "bank", "match", "read", "translate", "write"];
const names = [
  "四级词汇",
  "原声听力",
  "选词填空",
  "长篇匹配",
  "仔细阅读",
  "段落翻译",
  "作文",
];
function check(ok, msg = "进度已变化，请重新打开复习页") {
  if (!ok) throw Error(msg);
}
const letter = (i) => String.fromCharCode(i + 65);
function day(now) {
  const d = new Date(now);
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000;
}
const isText = (k) => k === "translate" || k === "write";
const readings = papers.filter((q) => approved(q) && library["notes/" + q.id]);
export const tracks = Object.values(library).filter((x) => x.kind === "listen");
const lists = Object.fromEntries(
  kinds.map((k) => [
    k,
    Object.keys(library).filter((id) => id.startsWith(k + "/")),
  ]),
);
lists.listen = lists.listen.flatMap((id) =>
  groups.slice(1).map((_, i) => id + "/" + i),
);
lists.read.push(...readings.map((p) => "read/" + p.id));
function available(lab) {
  return Object.fromEntries(kinds.map((k) => [k, options(lab, k)]));
}
function guidance(lab, t, now) {
  return plan(lab, tracks, t, now, available(lab));
}
function excluded(lab) {
  const r = lab.runs.at(-1);
  return new Set([
    ...(lab.sprint?.pair?.ids || []),
    ...(r && !["closed", "done", "ceiling"].includes(r.phase)
      ? Object.values(r.pool).flat()
      : []),
  ]);
}
function options(lab, k) {
  let list = lists[k];
  if (k === "listen") {
    const reserved = held(lab.practice, tracks);
    return list.filter((id) => !reserved.includes(id.split("/")[1]));
  }
  if (k === "read") {
    const hold = excluded(lab),
      used = new Set(lab.used);
    const left = papers.filter(
      (p) => approved(p) && !hold.has(p.id) && !used.has(p.id),
    );
    for (const row of [...left.slice(0, 4), ...left.slice(-4)])
      hold.add(row.id);
    list = list.filter((id) => library[id] || !hold.has(id.slice(5)));
  }
  return list;
}
function build(id) {
  const [k, code, index] = id.split("/");
  if (k === "read" && !library[id]) {
    const row = readings.find((x) => x.id === code);
    check(row);
    return {
      kind: k,
      id: code,
      url: row.source,
      pdf: library["bank/" + code.slice(0, -2)].pdf,
      text: row.txt,
      qs: row.qs.map((q, i) => ({
        ...q,
        key: letter(q.key),
        n: 46 + Number(code.at(-1)) * 5 + i,
        why:
          [
            "词义 · 把选项代回句子，看前后搭配。",
            "条件 · 先圈范围和否定，再看主句。",
            "观点 · 分清作者、受访者和研究者。",
            "细节 · 比对原文的人物、时间和动作。",
            "推断 · 排除多加一步因果的选项。",
          ][readingTags[code]?.[i]] +
          " " +
          library["notes/" + code][i],
        anchor: hintFromExplanation(row, i),
      })),
    };
  }
  const row = library[k + "/" + code];
  check(row);
  if (k !== "listen") return row;
  const all = index === "all",
    j = Number(index);
  check(all || (Number.isInteger(j) && j >= 0 && j < 8));
  return {
    ...row,
    qs: all ? row.qs : row.qs.slice(groups[j] - 1, groups[j + 1] - 1),
    start: all ? row.bounds[0] : row.bounds[j],
    end: all ? row.bounds.at(-1) : row.bounds[j + 1],
  };
}
function lookup(raw) {
  const w = String(raw).trim().toLowerCase();
  if (!/^[a-zé .'-]{1,48}$/.test(w)) return;
  const forms = [
    w,
    w.replace(/ies$/, "y"),
    w.replace(/s$/, ""),
    w.replace(/(ing|ed)$/, "e"),
    w.replace(/(ing|ed|es)$/, ""),
    w.replace(/(.)\1ing$/, "$1"),
  ];
  return forms
    .map((f) => (Object.hasOwn(lex, f) ? lex[f] : null))
    .find(Boolean);
}
const hash = (s) =>
  [...s].reduce((h, x) => (h * 31 + x.charCodeAt(0)) >>> 0, 17);
const trainingExamples = new Map();
for (const text of Object.values(library)
  .filter((x) => x.kind === "match")
  .flatMap((x) => Object.values(x.paras))) {
  for (const line of text.split(/(?<=[.?!]) +/)) {
    if (line.length > 165 || line.length < 36) continue;
    for (const word of new Set(line.toLowerCase().match(/[a-z'-]+/g) || [])) {
      if (!trainingExamples.has(word)) trainingExamples.set(word, []);
      trainingExamples.get(word).push(line);
    }
  }
}
const independentDelay = 86400000;
const dueWord = (entry, t, now) =>
  entry.due <= t && (!entry.waitUntil || entry.waitUntil <= now);
function exposure(s, w) {
  if (s?.task?.startedAt && !s.task.result) s.task.interrupted = true;
  for (const task of [s?.task, ...Object.values(s?.paused || {})]) {
    if (task?.kind !== "word" || task.result) continue;
    for (const q of task.words) if (!w || w === q.q) q.looked = true;
  }
}
export function markWordLookup(lab, word) {
  exposure(lab.practice, word);
}
function wordGrade(s, q, answer, t, now) {
  const old = s.words[q.q] || {};
  const first = q.first ?? answer;
  const aided = !!(q.looked || q.help || first !== answer);
  const correct = answer === q.key;
  const solo = correct && !aided && !!q.scene;
  const proof =
    solo &&
    old.firstScene &&
    old.firstScene !== q.scene &&
    now - old.firstAt >= independentDelay;
  const streak = solo ? (old.streak || 0) + 1 : 0;
  const state = !correct
    ? "需复习"
    : aided
      ? "需提示"
      : !solo
        ? "待换题"
        : proof
          ? "独立通过"
          : "待验证";
  q.outcome = state;
  if (s.pins) delete s.pins[q.q];
  s.words[q.q] = {
    state,
    streak,
    due: t + [1, 1, 3, 7, 14, 30][Math.min(streak, 5)],
    waitUntil: solo ? now + independentDelay : 0,
    firstAt: solo ? (old.firstAt ?? now) : undefined,
    firstScene: solo ? (old.firstScene ?? q.scene) : undefined,
  };
}
function vocab(s, t, now) {
  const usedScenes = new Set();
  for (const r of s.history)
    if (r.kind === "word")
      for (const q of r.words || [])
        if (q.scene || q.anchor) usedScenes.add(q.scene || q.anchor);

  const due = Object.keys(s.words)
    .filter((w) => dueWord(s.words[w], t, now))
    .sort((a, b) => {
      const need = (w) =>
        ["需复习", "需提示"].includes(s.words[w].state) ? 0 : 1;
      return (
        need(a) - need(b) ||
        s.words[a].due - s.words[b].due ||
        lex[b].n - lex[a].n
      );
    });
  const pool = [
    ...due,
    ...words.filter((x) => !s.words[x.word]).map((x) => x.word),
  ];
  if (!pool.length)
    pool.push(
      ...Object.keys(s.words).sort((a, b) => s.words[a].due - s.words[b].due),
    );
  const qs = pool.slice(0, 5).map((w, i) => {
    const a = lex[w],
      r = hash(w + "#" + s.history.length),
      opts = [];
    const short = (text) =>
      text
        .split(/ · |\\n/)[0]
        .split(/[,，]/)
        .slice(0, 3)
        .join("，")
        .slice(0, 54);
    const pos = a.meaning.split(" ")[0];
    for (let pass = 0; pass < 2 && opts.length < 3; pass++)
      for (let j = 0; j < words.length && opts.length < 3; j++) {
        const x = words[(r + j) % words.length];
        if (
          x.word !== w &&
          (pass || x.meaning.split(" ")[0] === pos) &&
          !opts.includes(short(x.meaning)) &&
          short(x.meaning) !== short(a.meaning)
        )
          opts.push(short(x.meaning));
      }
    opts.splice(r % 4, 0, short(a.meaning));
    const examples = [
      ...(Object.hasOwn(contexts, w) ? contexts[w] : []),
      ...(trainingExamples.get(w) || []),
    ];
    const scene = examples.find((e) => !usedScenes.has(e));
    if (scene) usedScenes.add(scene);
    const old = s.words[w];
    return {
      n: i + 1,
      q: w,
      opts,
      key: letter(r % 4),
      why: a.meaning,
      scene,
      anchor: scene || examples[0],
      band: band(a),
      frequency: a.n,
      stage:
        old?.state === "待验证"
          ? "隔日验证"
          : old?.state === "需提示"
            ? "撤提示再试"
            : old
              ? "复习"
              : "初试",
      seen: !!s.words[w],
    };
  });
  return { kind: "word", qs };
}
function queue(s, t) {
  return Object.keys(s.errors)
    .filter((id) => s.errors[id].due <= t)
    .sort((a, b) => s.errors[a].due - s.errors[b].due);
}
function choose(lab, s, t, k) {
  const list =
    k === "write" ? rotateWriting(options(lab, k), s) : options(lab, k);
  const done = new Set(s.history.map((x) => x.id));
  if (k === "listen")
    for (const id of list)
      if (done.has(id.split("/").slice(0, 2).join("/") + "/all")) done.add(id);
  const fresh = list.find(
    (id) =>
      !done.has(id) &&
      !(k === "listen" && s.familiar?.includes(id.split("/")[1])) &&
      (k !== "read" || !lab.used.includes(id.slice(5))),
  );
  if (fresh) return fresh;
  const last = new Map(s.history.map((r, i) => [r.id, i]));
  return (
    list.find((id) => !done.has(id)) ||
    [...list].sort((a, b) => (last.get(a) ?? -1) - (last.get(b) ?? -1))[0]
  );
}
function open(lab, s, id, t, retry = false, now = Date.now(), measure = false) {
  const k = id.split("/")[0];
  if (Object.hasOwn(s.paused || {}, id)) {
    s.task = s.paused[id];
    delete s.paused[id];
    return;
  }
  check(
    (k === "word" && (id === "word" || id === "word/core")) ||
      (kinds.includes(k) && options(lab, k).includes(id)) ||
      tracks.some(
        (x) =>
          id === "listen/" + x.id + "/all" &&
          (measure || !held(s, tracks).includes(x.id)),
      ),
    "这份材料已留给测验",
  );
  const data = k === "word" ? vocab(s, t, now) : build(id);
  let seen = s.history.some((x) => x.id === id);
  if (k === "read" && !library[id]) {
    if (lab.used.includes(data.id)) seen = true;
    else lab.used.push(data.id);
  }
  if (k === "listen")
    seen =
      !!s.familiar?.includes(data.id) ||
      [...s.history, ...Object.values(s.paused || {})].some(
        (x) =>
          x.id.startsWith("listen/" + data.id + "/") &&
          (x.id === id || id.endsWith("all") || x.id.endsWith("all")),
      );
  const subset = retry ? s.errors[id]?.nums : null;
  s.task = {
    id,
    kind: k,
    answers: {},
    draft: "",
    pos: data.start || 0,
    startedAt: measure ? now : undefined,
    seen,
    retry,
    subset,
    words: k === "word" ? data.qs : undefined,
  };
}
function dataFor(task) {
  const data = task.words ? { kind: "word", qs: task.words } : build(task.id);
  return task.subset
    ? { ...data, qs: data.qs.filter((q) => task.subset.includes(q.n)) }
    : data;
}
function suggest(lab, s, t, seconds = Infinity, now = Date.now()) {
  const due = queue(s, t);
  if (due.length && !s.today.ids.includes(due[0])) return due[0];
  if (
    !s.today.ids.includes("word") &&
    Object.values(s.words).some((w) => dueWord(w, t, now))
  )
    return "word";
  if (
    tracks.length &&
    (s.plan || lab.sprint?.pair?.pre || s.history.some((r) => r.measure?.valid))
  ) {
    const route = guidance(lab, t, now);
    const priority = route.workload
      .filter((w) => w.target > w.count && w.left > 0)
      .sort((a, b) => a.count / a.target - b.count / b.target);
    for (const w of priority) {
      const k = w.kind;
      const id = k === "listen" ? route.listenNext : choose(lab, s, t, k);
      const minutes = id?.endsWith("/all")
        ? 25
        : { listen: 4, bank: 5, read: 9, match: 12, translate: 30, write: 30 }[
            k
          ];
      if (id && minutes * 60 <= seconds) return id;
    }
  }
  const cycle = [
    "word",
    "listen",
    "bank",
    "read",
    "match",
    "translate",
    "write",
  ];
  const today = s.today.ids.map((id) => id.split("/")[0]);
  const estimate = {
    word: 60,
    listen: 180,
    bank: 300,
    read: 480,
    match: 600,
    translate: 1200,
    write: 1500,
  };
  const eligible = cycle.filter((k) => estimate[k] <= seconds);
  let k =
    eligible
      .filter(
        (x) => !today.includes(x) && (x === "word" || options(lab, x).length),
      )
      .sort((a, b) => {
        const weight = (k) => {
          const z = s.history.filter((x) => x.kind === k && !x.retry).at(-1);
          return !z
            ? 1
            : Math.max(0, t - z.day) +
                (z.total && z.right / z.total < 0.6 ? 1 : 0);
        };
        return weight(b) - weight(a);
      })[0] ||
    eligible[today.length % eligible.length] ||
    "word";
  if (k === "word") return "word";
  return choose(lab, s, t, k) || "word";
}
function grade(s, a, data, t, now, played) {
  check(!a.result);
  if (isText(a.kind)) {
    check(/[a-z]{2}/i.test(a.draft), "先写下你的英文答案");
    a.result = { draft: a.draft };
  } else {
    check(
      data.qs.every((q) => a.answers[q.n]),
      "还有题没答，可以选择「不会」",
    );
    const wrong = data.qs
      .filter((q) => a.answers[q.n] !== q.key)
      .map((q) => q.n);
    a.result = {
      total: data.qs.length,
      right: data.qs.length - wrong.length,
      wrong,
    };
    if (a.kind === "word") {
      for (const q of data.qs) wordGrade(s, q, a.answers[q.n], t, now);
    } else if (wrong.length) s.errors[a.id] = { due: t + 1, nums: wrong };
    else delete s.errors[a.id];
  }
  if (a.startedAt) a.result.measure = listenResult(a, data, now, played);
  s.history.push({
    at: now,
    id: a.id,
    kind: a.kind,
    day: t,
    retry: a.retry,
    seen: a.seen,
    answers: a.answers,
    words: a.words,
    subset: a.subset,
    ...a.result,
  });
  s.today.ids.push(a.id);
}
function dto(a) {
  const data = dataFor(a);
  const { sha, bounds, ref, qs, ...rest } = data;
  if (!a.result)
    for (const k of ["url", "audio", "check", "pdf", "corrected"])
      delete rest[k];
  if (bounds && a.result) rest.cues = cues[data.id];
  if (bounds)
    rest.segments = bounds
      .slice(0, -1)
      .map((start, i) => ({ start, from: groups[i], to: groups[i + 1] - 1 }))
      .filter((x) => x.start >= data.start && x.start < data.end);
  return {
    ...rest,
    ref: a.result ? ref : undefined,
    qs: qs?.map(({ key, why, traps, anchor, first, ...x }) =>
      a.result
        ? {
            ...x,
            key,
            why,
            anchor,
            trap: traps?.[a.answers[x.n]?.charCodeAt(0) - 65],
          }
        : a.kind === "listen"
          ? { n: x.n, opts: x.opts }
          : x.help
            ? {
                ...x,
                keep: [
                  key,
                  letter((key.charCodeAt(0) - 65 + 1 + (hash(x.q) % 3)) % 4),
                ].sort(),
                cue: contexts[x.q]?.includes(x.scene)
                  ? scaffolds[x.q]?.[0]
                  : undefined,
                model:
                  x.help > 1
                    ? contexts[x.q]?.includes(x.scene)
                      ? scaffolds[x.q]?.[1]
                      : why
                    : undefined,
              }
            : x,
    ),
    genre: a.kind === "write" && tracks.length ? writingType(a.id) : undefined,
    taskId: a.id,
    startedAt: a.startedAt,
    interrupted: a.interrupted,
    answers: a.answers,
    draft: a.draft,
    pos: a.pos,
    result: a.result,
    retry: a.retry,
    seen: a.seen,
  };
}
const vocabulary = new Set(words.map((w) => w.word));
// Fixed catalog, including held tests. A clip and its chunk of the full
// recording share one key. In the reading exam answers are indexed from zero.
const materials = new Map();
for (const kind of kinds.slice(1)) {
  for (const id of lists[kind]) {
    materials.set(id, isText(kind) ? [] : build(id).qs.map((q) => q.n));
  }
}
function coverage(lab) {
  const completed = new Map();
  function mark(id, n) {
    if (!completed.has(id)) completed.set(id, new Set());
    completed.get(id).add(n);
  }
  for (const row of lab.practice.history) {
    if (row.kind === "word" || row.retry) continue;
    if (isText(row.kind)) {
      if (row.draft?.trim() && materials.has(row.id)) mark(row.id, 1);
      continue;
    }
    for (const id of clips(row.id)) {
      const nums = materials.get(id);
      if (!nums) continue;
      const full = row.id.endsWith("/all") ? 25 : nums.length;
      for (const n of nums) {
        if (row.answers?.[n] || (!row.answers && row.total === full))
          mark(id, n);
      }
    }
  }
  const s = lab.sprint;
  const tests = [
    ...lab.runs.flatMap((run) => [
      run.screen,
      ...Object.values(run.tests || {}),
    ]),
    ...(s?.earlierScreens || []),
    s?.qualifier,
    ...(s?.results || []).flatMap((r) => [r.pre, r.post]),
    s?.pair?.pre,
  ];
  for (const test of tests) {
    test?.ids?.forEach((code, j) => {
      const id = "read/" + code;
      materials.get(id)?.forEach((n, k) => {
        if ([0, 1, 2, 3].includes(test.answers?.[j * 5 + k])) mark(id, n);
      });
    });
  }
  const parts = {};
  const questions = { done: 0, total: 0 };
  const drafts = { done: 0, total: 0 };
  for (const kind of kinds.slice(1)) {
    const part = { done: 0, count: lists[kind].length, answered: 0, total: 0 };
    for (const id of lists[kind]) {
      const size = materials.get(id).length || 1;
      const n = completed.get(id)?.size ?? 0;
      if (n === size) part.done++;
      part.answered += n;
      part.total += size;
    }
    parts[kind] = part;
    const group = isText(kind) ? drafts : questions;
    group.done += part.answered;
    group.total += part.total;
  }
  return { parts, questions, drafts };
}
function progress(lab, history) {
  const completed = new Set(),
    studied = new Set();
  for (const r of history) {
    if (r.retry) continue;
    if (r.kind === "word") {
      for (const q of r.words || []) if (vocabulary.has(q.q)) studied.add(q.q);
    } else if (r.kind === "listen" && r.id.endsWith("/all")) {
      for (let i = 0; i < groups.length - 1; i++)
        completed.add(r.id.slice(0, -3) + i);
    } else completed.add(r.id);
  }
  return kinds.map((kind, i) => {
    const pool = options(lab, kind);
    return {
      kind,
      name: names[i],
      count: kind === "word" ? vocabulary.size : pool.length,
      done:
        kind === "word"
          ? studied.size
          : pool.filter((id) => completed.has(id)).length,
    };
  });
}
// Older builds stored a pin as an ungraded scheduling entry. Never infer
// a removable pin for a word with submitted answers.
export function pinList(s) {
  if (!s) return [];
  const pins = new Set(Object.keys(s.pins || {}));
  const graded = new Set(
    s.history.flatMap((r) => r.words?.map((q) => q.q) || []),
  );
  for (const [w, v] of Object.entries(s.words)) {
    if (!graded.has(w) && v.streak === 0 && (!v.state || v.state === "需复习"))
      pins.add(w);
  }
  return [...pins];
}
export function practice(lab, x, now = Date.now()) {
  const t = day(now);
  const s = (lab.practice ??= { history: [], words: {}, errors: {} });
  if (s.today?.day !== t) s.today = { day: t, ids: [] };
  if (lab.sprint?.exam) return { exam: true };
  const op = x.op,
    a = s.task;
  if (["dictionary", "pin", "unpin"].includes(op)) {
    const w = lookup(x.word);
    if (op !== "unpin" && (w || s.task?.startedAt)) exposure(s, w?.word);
    if (w && op === "pin" && !pinList(s).includes(w.word)) {
      (s.pins ??= {})[w.word] = s.words[w.word] ?? null;
      s.words[w.word] = {
        ...s.words[w.word],
        due: t,
        waitUntil: 0,
        state: "需复习",
      };
    }
    if (w && op === "unpin") {
      check(pinList(s).includes(w.word), "这次复习已完成或已撤销，请刷新");
      if (s.pins?.[w.word]) s.words[w.word] = s.pins[w.word];
      else delete s.words[w.word];
      delete s.pins?.[w.word];
    }
    return {
      word: w || null,
      saved: !!(w && s.words[w.word]),
      pinned: !!(w && pinList(s).includes(w.word)),
    };
  }
  if (op === "past") {
    const r = s.history[x.index];
    if (r?.kind === "word") for (const q of r.words || []) exposure(s, q.q);
    check(r);
    return {
      past: dto({
        ...r,
        result: {
          right: r.right,
          total: r.total,
          wrong: r.wrong,
          measure: r.measure,
          draft: r.draft,
        },
        draft: r.draft || "",
        pos: 0,
      }),
      revision: r.revision,
    };
  }
  if (op === "recordMock") {
    check(tracks.length && !a?.startedAt, "请先结束听力自测");
    recordMock(s, x, t);
  } else if (op === "plan") {
    check(
      tracks.length &&
        ["基础达标", "稳步提高", "冲高分"].includes(x.goal) &&
        Number.isInteger(x.weeks) && x.weeks>0 && x.weeks<=521723,
    );
    const schedule=lab.adaptive?.schedule
    if(schedule&&x.weeks!==s.plan?.weeks)Object.assign(schedule,{unit:'weeks',amount:x.weeks,days:7*x.weeks,exam:null})
    if(schedule&&schedule.personal===s.plan?.goal)schedule.personal=x.goal
    s.plan = { goal: x.goal, weeks: x.weeks };
  } else if (op === "familiar") {
    const route = guidance(lab, t, now);
    check(route.nextMeasure && x.code === route.probe);
    (s.familiar ??= []).push(x.code);
  } else if (op === "measure") {
    const route = guidance(lab, t, now);
    check(
      route.nextMeasure && x.code === route.probe && x.unseen === true,
      "请确认这套题以前没有听过，或先完成当前练习",
    );
    open(lab, s, "listen/" + route.probe + "/all", t, false, now, true);
  } else if (op === "open") {
    check(!a, "先继续或收起当前练习");
    if (x.kind) check(kinds.includes(x.kind));
    const id =
      x.id ||
      Object.keys(s.paused || {}).find(
        (id) => x.kind && id.startsWith(x.kind + "/") && !id.endsWith("/all"),
      ) ||
      (x.kind === "word"
        ? "word"
        : x.kind
          ? choose(lab, s, t, x.kind)
          : suggest(lab, s, t, Infinity, now));
    check(id, "没有可用材料");
    open(lab, s, id, t, !!s.errors[id] && (x.retry || (!x.kind && !x.id)), now);
  } else if (op === "resume") {
    check(!a && Object.hasOwn(s.paused || {}, x.id));
    s.task = s.paused[x.id];
    delete s.paused[x.id];
  } else if (op !== "get") {
    check(a && x.id === a.id);
    if (op === "hint") {
      check(a.kind === "word" && !a.result);
      const q = a.words.find((q) => q.n === x.n);
      check(q);
      q.help = Math.min(2, (q.help || 0) + 1);
    } else if (op === "save" || op === "grade" || op === "pause") {
      const data = dataFor(a);
      check(!a.result);
      if (isText(a.kind)) a.draft = String(x.draft ?? a.draft).slice(0, 6000);
      if (a.kind === "listen" && Number.isFinite(x.pos))
        a.pos = Math.min(data.end, Math.max(data.start, x.pos));
      for (const [n, v] of Object.entries(x.answers || {})) {
        const q = data.qs?.find((q) => String(q.n) === n);
        check(
          q &&
            (v === "?" ||
              (/^[A-Z]$/.test(v) &&
                (a.kind === "match"
                  ? !!data.paras[v]
                  : (q.opts || data.opts).length > v.charCodeAt(0) - 65))),
        );
        if (a.kind === "word") q.first ??= a.answers[n] ?? v;
        a.answers[n] = v;
      }
      if (a.startedAt && (op === "pause" || x.interrupted))
        a.interrupted = true;
      if (op === "grade") {
        if (a.kind === "listen" && !Object.values(a.answers).length)
          throw Error("请先作答");
        grade(s, a, data, t, now, x.played);
      }
      if (op === "pause") {
        (s.paused ??= {})[a.id] = a;
        s.task = null;
      }
    } else if (op === "next" || op === "done") {
      check(a.result);
      if (isText(a.kind))
        s.history.at(-1).revision = String(x.revision ?? "").slice(0, 6000);
      s.task = null;
      if (op === "next") {
        const id = suggest(lab, s, t, x.seconds, now);
        open(lab, s, id, t, !!s.errors[id], now);
      }
    } else check(false);
  }
  const due = queue(s, t),
    next = suggest(lab, s, t, x.seconds, now);
  const paused = Object.keys(s.paused || {}).reverse();
  const summary = s.history.map(
    ({ id, kind, right, total, day, retry, seen, revision }, index) => ({
      id,
      kind,
      right,
      total,
      day,
      retry,
      seen,
      index,
      revised: !!revision,
    }),
  );
  const { done } = poolStats(s, t);
  const reserved = held(s, tracks);
  const events = summary.filter((r) => r.day === t);
  return {
    t,
    task: s.task ? dto(s.task) : null,
    paused,
    olderWord: [s.task, s.paused?.word].some(
      (task) => task?.id === "word" && !task.words[0]?.band,
    ),
    events,
    history: summary.slice(-120).reverse(),
    due,
    words: Object.keys(s.words).length,
    wordDue: Object.values(s.words).filter((x) => dueWord(x, t, now)).length,
    pins: pinList(s),
    wordStats: ["需复习", "需提示", "待验证", "独立通过", "待换题"].map(
      (label) => [
        label,
        Object.values(s.words).filter((v) => v.state === label).length,
      ],
    ),
    next,
    menus: progress(lab, s.history),
    played: Object.fromEntries(
      tracks
        .map(({ id }) => [
          id,
          [...done].filter((k) => k.startsWith("listen/" + id + "/")).length,
        ])
        .filter(([, count]) => count),
    ),
    records: tracks.map(({ id }) => id).filter((id) => !reserved.includes(id)),
    plan: tracks.length ? guidance(lab, t, now) : undefined,
    report: tracks.length
      ? { ...studyReport(lab, t), coverage: coverage(lab) }
      : undefined,
    catalog: tracks.length
      ? Object.fromEntries(
          kinds.slice(1).map((k) => [
            k,
            options(lab, k).map((id) => ({
              id,
              genre: k === "write" ? writingType(id) : undefined,
              done: done.has(id),
              seen: k === "read" && lab.used.includes(id.slice(5)),
            })),
          ]),
        )
      : undefined,
  };
}
