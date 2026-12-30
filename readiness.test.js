import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh } from "./lab.js";
import { practice } from "./practice.js";
import { studyReport } from "./prep.js";
const DAY = 86400000;
function learner() {
  const lab = fresh();
  const now = new Date(2026, 11, 10, 12).getTime();
  const request = (op, x = {}, offset = 0) =>
    practice(lab, { op, ...x }, now + offset * DAY);
  const report = (offset = 0) => request("get", {}, offset).report;
  const add = (overrides = {}, key) =>
    request("recordMock", {
      key,
      mock: {
        date: "2026-12-10",
        name: "B 卷",
        news: 7,
        talk: 8,
        passages: 10,
        bank: 10,
        match: 10,
        read: 10,
        solo: true,
        timed: true,
        writing: "met",
        translation: "met",
        ...overrides,
      },
    }).report.mocks;
  const first = () => add({ date: "2026-12-09", name: "A 卷" });
  return { lab, request, report, add, first };
}
test("Fresh or old archives do not infer a level from missing or interrupted work", () => {
  const { lab, report } = learner();
  assert.deepEqual(report().reading, []);
  lab.practice.history = [
    {
      kind: "listen",
      measure: { valid: false },
      right: 25,
      id: "listen/202306-1/all",
    },
    { kind: "read", id: "read/earlier", right: 5, total: 5 },
  ];
  const r = report();
  assert(r.interrupted);
  assert.deepEqual(r.listening, []);
  assert.equal(r.mocks.ok, false);
});
test("Only the current reading pair is compared. An advanced screening is separate", () => {
  const { lab, report } = learner();
  const pre = {
    score: 6,
    answers: { 0: 1, 1: 0 },
    uncertain: { 0: true },
    spent: 360000,
  };
  const post = { score: 9, answers: {}, spent: 475000 };
  lab.sprint = { results: [{ pre, post }] };
  assert.deepEqual(
    report().reading.map((x) => x.score),
    [6, 9],
  );
  assert.equal(report().reading[0].unsure, 1);
  assert.equal(report().reading[1].seconds, 475);
  lab.sprint.needHard = true;
  lab.sprint.qualifier = { score: 8 };
  assert.deepEqual(
    report().reading.map((x) => x.score),
    [8],
  );
  lab.sprint.needHard = false;
  lab.sprint.pair = { pre: { score: 5, hard: true } };
  assert.deepEqual(
    report().reading.map((x) => x.score),
    [5],
  );
});
test("No repeated exercise boosts first-pass or revision count, including beyond 120 submissions", () => {
  const { lab, report } = learner();
  report();
  lab.practice.history = [
    { kind: "match", id: "match/a", right: 3, total: 10 },
    { kind: "match", id: "match/a", right: 10, total: 10, seen: true },
    { kind: "match", id: "match/a", right: 7, total: 7, retry: true },
    { kind: "write", id: "write/a", draft: "draft", revision: "draft " },
    ...Array(130).fill({
      kind: "translate",
      id: "translate/a",
      draft: "draft",
      revision: "revision",
    }),
  ];
  const r = studyReport(lab, 0);
  assert.equal(r.practice.match.latest, 3);
  assert.equal(r.practice.write.revised, 0);
  assert.equal(r.practice.translate.done, 1);
  assert.equal(r.practice.translate.revised, 1);
});
test("Self-reported mocks require two recent distinct papers on distinct dates and do not change lab evidence", () => {
  const { lab, add, report, first } = learner();
  const before = report();
  assert(!first().ok);
  assert.throws(() => add({ name: "Ａ卷" }), /已记录/);
  assert(!add({ date: "2026-12-09" }).ok);
  assert(add({}, 2).ok);
  assert(!report(29).mocks.ok);
  assert(!report(30).mocks.recent);
  assert.deepEqual(lab.practice.history, []);
  assert.deepEqual(lab.used, []);
  const after = report();
  assert.deepEqual(before.reading, after.reading);
  assert.deepEqual(before.listening, after.listening);
  assert.equal(after.mocks.rows.length, 2);
});
test("Weight by exam section and require all skills, independent first attempt, time, and grading for current goal", () => {
  for (const change of [
    { writing: "pending" },
    { translation: "revise" },
    { timed: false },
    { solo: false },
    { read: 4 },
    { passages: 4 },
  ]) {
    const { first, add } = learner();
    first();
    const result = add(change);
    assert(!result.ok);
    assert(result.rows[0].gaps.length);
  }
  const { first, add, request } = learner();
  first();
  const result = add({ bank: 0, news: 0 });
  assert(result.ok);
  assert.equal(result.rows[0].readPct, 85.7);
  assert.equal(result.rows[0].listenPct, 80);
  const changed = request("plan", { goal: "冲高分", weeks: 6 }).report.mocks;
  assert(!changed.ok);
  assert.equal(changed.target, 80);
  assert.match(changed.rows[0].gaps[0], /目标已变/);
});
test("Later weak attempts supersede old passes and failed mutations are atomic", () => {
  const { first, add, report } = learner();
  first();
  assert(add().ok);
  const saved = report();
  for (const bad of [
    { date: "2026-12-11" },
    { name: " " },
    { news: 8 },
    { talk: 0.1 },
    { passages: -1 },
    { read: "7" },
    { translation: "yes" },
    { date: "2026-02-30" },
  ])
    assert.throws(() => add(bad, 2));
  assert.throws(() => add({}, 999));
  assert.deepEqual(report(), saved);
  assert(!add({ name: "C 卷", read: 1 }).ok);
});

test("Fixed bank includes held tests. A whole recording and a clip share questions across weeks and beyond entry 120", () => {
  const { lab, report, request } = learner();
  const empty = request("get");
  const { parts, questions, drafts } = empty.report.coverage;
  assert.deepEqual(questions, { done: 0, total: 1530 });
  assert.deepEqual(drafts, { done: 0, total: 68 });
  assert.equal(parts.read.count, 62);
  assert.equal(parts.listen.count, 160);
  assert.ok(empty.catalog.listen.length < parts.listen.count);
  const id = empty.catalog.listen[0].id;
  const clip = {
    id,
    kind: "listen",
    day: empty.t,
    answers: { 1: "?", 2: "A" },
    total: 2,
  };
  lab.practice.history.push(clip);
  assert.equal(report().coverage.questions.done, 2);
  const bank = empty.catalog.bank[0].id;
  const draft = {
    id: empty.catalog.write[0].id,
    kind: "write",
    day: empty.t,
    draft: "A first draft.",
  };
  lab.practice.history.push(
    {
      ...clip,
      id: id.slice(0, -1) + "all",
      answers: undefined,
      total: 25,
      seen: true,
    },
    { kind: "bank", id: bank, total: 10, day: empty.t },
    draft,
    { ...draft, revision: "Better draft.", seen: true },
    ...Array(125).fill({ ...clip, retry: true }),
  );
  const old = request("get", {}, 60);
  assert.equal(old.history.length, 120);
  assert(old.plan.workload.every((v) => v.count === 0));
  assert.deepEqual(old.report.coverage.questions, { done: 35, total: 1530 });
  assert.equal(old.report.coverage.parts.listen.done, 8);
  assert.equal(old.report.coverage.drafts.done, 1);
  assert.deepEqual(old.report.comparisons, { listen: null, read: null });
});
test("Coverage merges partial pretests, legacy answers and practice by original question; reserved or withdrawn passages contribute nothing", async () => {
  const { sprint } = await import("./sprint.js");
  const { manageRecords } = await import("./records.js");
  const { lab, report } = learner();
  const now = Date.now();
  sprint(lab, { op: "start", minutes: 20 }, now);
  const replaced = lab.sprint.exam.ids[0];
  sprint(lab, { op: "replace" }, now + 1);
  sprint(lab, { op: "start", minutes: 20 }, now + 2);
  const [id, second] = lab.sprint.exam.ids;
  lab.sprint.exam.answers = { 0: 0, 1: 2, 5: 1 };
  sprint(lab, { op: "submit" }, now + 1000);
  assert(lab.used.includes(replaced));
  assert.equal(report().coverage.questions.done, 3);
  assert.equal(report().coverage.parts.read.done, 0);
  manageRecords(lab, { op: "withdraw", key: "pre" });
  assert.equal(report().coverage.questions.done, 0);
  manageRecords(lab, { op: "restore", key: "0" });
  assert.equal(report().coverage.questions.done, 3);
  lab.practice.history.push({
    id: "read/" + id,
    kind: "read",
    total: 5,
    seen: true,
  });
  assert.equal(report().coverage.questions.done, 6);
  assert.equal(report().coverage.parts.read.done, 1);
  lab.runs.push({
    phase: "done",
    tests: { pre: { ids: [second], answers: { 0: 2, 1: 0 } } },
  });
  assert.equal(report().coverage.questions.done, 7);
  assert.equal(report().coverage.questions.total, 1530);
  assert.equal(report().comparisons.read, null);
});
test("Advanced screens across rounds accumulate without mixing them into a comparable pair", async () => {
  const { sprint } = await import("./sprint.js");
  const { papers } = await import("./lab.js");
  const { lab, report } = learner();
  for (let n = 1; n <= 4; n++) {
    const now = Date.now() + n * DAY;
    sprint(lab, { op: "start", minutes: 15 }, now);
    const exam = lab.sprint.exam;
    exam.ids
      .flatMap((id) => papers.find((p) => p.id === id).qs)
      .forEach((q, i) => (exam.answers[i] = q.key));
    sprint(lab, { op: "submit" }, now + 300000);
    assert.equal(report().coverage.questions.done, 10 * n);
    assert.equal(report().comparisons.read, null);
  }
});
test("A single result cannot establish a trend. Require two complete comparable unfamiliar tests", () => {
  const { lab, report } = learner();
  const { parts } = report().coverage;
  const t = Date.now();
  const pre = {
    ids: ["a", "b"],
    minutes: 20,
    answers: Array(10).fill(0),
    score: 5,
    finishedAt: t,
  };
  const post = { ...pre, ids: ["c", "d"], score: 9, finishedAt: t + 7 * DAY };
  lab.sprint = { results: [], pair: { pre } };
  assert.equal(report().comparisons.read, null);
  lab.sprint.pair = null;
  for (const bad of [
    { hard: true },
    { minutes: 15 },
    { answers: Array(9).fill(0) },
    { ids: ["a", "c"] },
    { assisted: true },
    { seen: true },
    { retry: true },
  ]) {
    lab.sprint.results = [{ pre, post: { ...post, ...bad } }];
    assert.equal(report().comparisons.read, null);
  }
  lab.sprint.results = [{ pre, post }];
  const row = {
    kind: "listen",
    id: "listen/202306-1/all",
    measure: { valid: true, at: t, sections: [{ total: 7, right: 5 }] },
    right: 16,
    total: 25,
  };
  const other = {
    ...row,
    id: "listen/202306-2/all",
    right: 21,
    measure: { ...row.measure, at: t + 8 * DAY },
  };
  for (const bad of [
    { id: row.id },
    { seen: true },
    { retry: true },
    { total: 24 },
    { measure: { ...row.measure, valid: false } },
  ]) {
    lab.practice.history = [row, { ...other, ...bad }];
    assert.equal(studyReport(lab, 0).comparisons.listen, null);
  }
  lab.practice.history = [row, other];
  const r = report();
  assert.deepEqual(r.comparisons.read.scores, [5, 9]);
  assert.deepEqual(r.comparisons.listen.scores, [16, 21]);
  assert.equal(r.coverage.parts.read.answered, parts.read.answered);
  assert.equal(r.mocks.profile, null);
});
test("Whole-exam profile requires two separate timed independent papers and keeps missing grades unknown", () => {
  const { first, add, report, request } = learner();
  assert.equal(first().profile, null);
  assert.equal(add({ timed: false }).profile, null);
  assert.equal(add({ date: "2026-12-09" }, 2).profile, null);
  const r = add({ news: 0, bank: 0, read: 4, translation: "pending" }, 2);
  assert.deepEqual(r.profile.listenPct, { low: 80, high: 100, met: 2 });
  assert.deepEqual(r.profile.readPct, { low: 51.4, high: 100, met: 1 });
  assert.deepEqual(r.profile.writing, { met: 2, pending: 0 });
  assert.deepEqual(r.profile.translation, { met: 1, pending: 1 });
  assert.equal(r.ok, false);
  assert.equal(report(30).mocks.profile, null);
  const changed = request("plan", { goal: "冲高分", weeks: 6 }).report;
  assert.deepEqual(changed.mocks.profile.writing, { met: 0, pending: 2 });
  assert.equal(changed.coverage.questions.done, 0);
});
