import test from "node:test";
import assert from "node:assert/strict";
import { fresh, papers } from "./lab.js";
import { sprint } from "./sprint.js";
import { units, repairs } from "./course.js";
import { approved, source } from "./standards.js";
const day = 86400000;
test("five coached paths including short recovery, no hint on transfer, delayed test", () => {
  for (let i = 0; i < units.length; i++) {
    const s = fresh();
    const go = (op, x = {}, now = 1) => sprint(s, { op, ...x }, now);
    let d = go("select", { index: i });
    for (let j = 0; j < 5; j++) {
      if (j === 4) {
        assert.ok(!d.card);
        d = go("get", {}, day + 1);
      }
      const tm = j === 4 ? day + 1 : 1;
      if (j >= 2) assert.ok(!d.explain && !d.anchor && !d.intro.tests);
      const key =
        j === 0
          ? units[i].choices[0]
          : j === 1
            ? units[i].guide[2]
            : units[i].tests[j - 2][2];
      const idx = d.card.opts.indexOf(key);
      assert.ok(idx >= 0);
      if (j >= 2) assert.ok(d.card.text.includes(units[i].tests[j - 2].at(-2)));
      d = go("pick", { value: j === 1 ? 1 - idx : idx }, tm);
      if (j === 1) {
        assert.ok(d.repair);
        assert.equal(
          go("repair", { value: 0 }, tm).repair.rule,
          repairs[i][0][4],
        );
      }
      d = go("advance", {}, tm);
    }
    assert.deepEqual(d.summaries[i].log, [true, false, true, true, true]);
  }
});
test("paired score checks hold out new material and screen high baseline", () => {
  const s = fresh(),
    go = (op, x = {}) => sprint(s, { op, ...x }, 2);
  function exam(n) {
    const d = go("start", { minutes: 15 });
    assert.ok(!JSON.stringify(d.exam).includes('"key"'));
    const questions = s.sprint.exam.ids.flatMap(
      (id) => papers.find((p) => p.id === id).qs,
    );
    for (let k = 0; k < n; k++) go("mark", { k, value: questions[k].key });
    return go("submit");
  }
  assert.ok(exam(8).needHard);
  assert.equal(exam(6).pre, 6);
  assert.throws(() => exam(8), /先完成/);
  let d = go("begin", { minutes: 5 });
  for (let n = 0; n < 4; n++) {
    d = go("pick", { value: 0 });
    if (d.repair) go("repair", { value: 0 });
    d = go("advance");
  }
  assert.equal(d.active, d.order[1].i);
  assert.equal(d.canRetest, true);
  assert.equal(exam(8).results[0].met, true);
  assert.equal(go("review").review.length, 2);
  assert.equal(new Set(s.used).size, 6);
});
test("held-out material is structurally complete", () => {
  assert.equal(new Set(papers.map((p) => p.id)).size, papers.length);
  for (const p of papers) {
    assert.equal(p.qs.length, 5);
    for (const q of p.qs) {
      assert.equal(q.opts.length, 4);
      assert.ok(q.opts[q.key]);
    }
  }
});
test("quarantine, word search and next plan", () => {
  const s = fresh();
  assert.ok(
    !papers
      .filter(approved)
      .some((p) => ["202406-1-1", "202412-2-1"].includes(p.id)),
  );
  assert.ok(source.length >= 16);
  assert.ok(sprint(s, { op: "word", word: "afford" }).word.cet);
  sprint(s, { op: "plan", next: 3, minutes: 15, when: "明天" }, 1);
  assert.equal(sprint(s, { op: "get" }, 2).active, 0);
  assert.equal(sprint(s, { op: "get" }, day + 1).active, 3);
});
test("pretest ranks missed questions, skips blanks, preserves progress and pauses", () => {
  const s = fresh(),
    go = (op, now, x = {}) => sprint(s, { op, ...x }, now);
  go("select", 1, { index: 0 });
  go("pick", 2, { value: 0 });
  go("advance", 3);
  go("start", 4, { minutes: 20 });
  const key = papers.find((p) => p.id === s.sprint.exam.ids[0]).qs[0].key;
  go("mark", 5, { k: 0, value: (key + 1) % 4 });
  const plan = go("submit", 6);
  assert.equal(plan.summaries[0].n, 1);
  assert.equal(plan.skipped, 9);
  assert.deepEqual(
    plan.order.map((z) => z.miss),
    [[1], [], [], [], []],
  );
  assert.throws(() => go("begin", 7, { minutes: 121 }));
  assert.equal(go("begin", 8, { minutes: 1 }).active, plan.order[0].i);
  assert.equal(go("pause", 5008).session.left, 55000);
  assert.equal(go("resume", 500008).session.left, 55000);
  for (let j = 1; j <= 11; j++) go("pulse", 500008 + 5000 * j);
  assert.equal(go("get", 600000).session.live, false);
  assert.equal(go("get", 600000).session.left, 0);
});
test("whole route, auto-stop, delayed recall and new pair preserve the previous record", () => {
  const s = fresh();
  let now = 50;
  const go = (op, x = {}) => sprint(s, { op, ...x }, ++now);
  go("start", { minutes: 20 });
  let d = go("submit");
  const order = d.order.map((x) => x.i);
  d = go("begin", { minutes: 30 });
  function question() {
    const i = d.active;
    const u = units[i];
    const answer =
      d.n === 0 ? u.choices[0] : d.n === 1 ? u.guide[2] : u.tests[d.n - 2][2];
    go("pick", { value: d.card.opts.indexOf(answer) });
    d = go("advance");
  }
  for (const i of order) {
    assert.equal(d.active, i);
    for (let j = 0; j < 4; j++) question();
  }
  assert.ok(!d.session && d.canRetest && !d.dueCount);
  assert.throws(() => go("recall"));
  const post = go("start", { minutes: 30 });
  assert.equal(post.exam.end - now, 20 * 60000);
  assert.equal(go("submit").results[0].groups, 5);
  now += day;
  d = go("recall");
  assert.equal(d.dueCount, 5);
  for (let j = 0; j < 5; j++) question();
  assert.ok(!d.dueCount && !d.session);
  go("start", { minutes: 15 });
  d = go("submit");
  assert.equal(d.results.length, 1);
  assert.ok(s.sprint.pastSteps[0].every((p) => p.log.length === 5));
  assert.ok(d.summaries.every((t) => t.n === 0));
});
