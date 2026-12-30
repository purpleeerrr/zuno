import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, papers } from "./lab.js";
import { practice, library } from "./practice.js";
import { sprint } from "./sprint.js";
import { approved } from "./standards.js";
function setup() {
  const lab = fresh();
  let now = Date.UTC(2026, 5, 1, 4);
  const go = (op = "get", x = {}) =>
    practice(lab, { op, id: lab.practice?.task?.id, ...x }, now);
  function begin() {
    const code = go().plan.probe;
    return go("measure", { unseen: true, code }).task;
  }
  function submit(a, correct = 25, delay = a.end, extra = {}) {
    now += delay * 1000;
    const qs = library["listen/" + a.id].qs;
    return go("grade", {
      answers: Object.fromEntries(
        a.qs.map((q) => [q.n, q.n <= correct ? qs[q.n - 1].key : "?"]),
      ),
      played: true,
      pos: a.end,
      ...extra,
    });
  }
  function read(n, skip = 0) {
    sprint(lab, { op: "start", minutes: 20 }, now);
    const test = lab.sprint.exam;
    const qs = test.ids.flatMap((id) => papers.find((p) => p.id === id).qs);
    test.answers = Object.fromEntries(
      qs
        .slice(0, 10 - skip)
        .map((q, i) => [i, i < n ? q.key : (q.key + 1) % 4]),
    );
    sprint(lab, { op: "submit" }, now + 2000);
  }
  return { lab, go, begin, submit, read, advance: (d) => (now += 864e5 * d) };
}
test("A new student has no inferred level. Whole and clipped probes stay out of daily practice", () => {
  const { go, lab } = setup();
  const x = go();
  assert.equal(x.plan.rs, "待测");
  assert.equal(x.plan.ls, "待测");
  assert.equal(x.plan.reserved, 2);
  for (const t of ["202306-1", "202306-2"]) {
    assert(!x.records.includes(t));
    for (const part of ["0", "all"])
      assert.throws(() => go("open", { id: "listen/" + t + "/" + part }));
  }
  assert.throws(() => go("measure", { code: x.plan.probe }));
  const changed = go("familiar", { code: x.plan.probe });
  assert.notEqual(changed.plan.probe, x.plan.probe);
  assert(changed.records.includes(x.plan.probe));
  assert(go("open", { id: "listen/" + x.plan.probe + "/all" }).task.seen);
  assert(!lab.used.length);
});
test("Per-skill evidence and weekly workload change with measured performance, time and goal", () => {
  for (const [r, l, rs, ls] of [
    [3, 25, "补基础", "攻难点"],
    [7, 16, "练稳定", "练稳定"],
    [10, 9, "攻难点", "补基础"],
  ]) {
    const { read, begin, go, submit } = setup();
    read(r);
    const a = begin();
    assert.equal(a.qs.length, 25);
    assert(
      !a.audio &&
        !a.check &&
        !a.qs.some((q) => q.q || q.key || q.traps || q.why),
    );
    const x = submit(a, l);
    assert(x.task.result.measure.valid);
    assert.equal(x.plan.rs, rs);
    assert.equal(x.plan.ls, ls);
    if (l === 9) assert.equal(x.plan.topic, "听力篇章");
    go("done");
    const prefs = (goal, weeks) => go("plan", { goal, weeks }).plan;
    const p = prefs("基础达标", 6),
      h = prefs("冲高分", 8);
    assert(h.workload[1].target > p.workload[1].target);
    if (l === 25) assert(h.listenNext.endsWith("/all"));
    if (r === 10) {
      assert.equal(h.workload[1].shortfall, 0);
      const old = setup();
      old.read(10);
      old.go("plan", { goal: "冲高分", weeks: 8 });
      const pool = old.go().catalog.read.slice(0, 12);
      old.lab.practice.history.push(
        ...pool.map((v) => ({ id: v.id, kind: "read", day: 1 })),
      );
      assert(old.go().plan.workload[1].shortfall > 0);
    }
    if (l === 9) assert.match(h.listenNext, /\/[567]$/);
    assert.equal(prefs("冲高分", 2).weeks, 2);
  }
  const s = setup();
  s.read(3, 4);
  assert.equal(s.go().plan.rs, "待测");
});
test("Aids, pause, timeouts, early submission and replay never count as independent listening", () => {
  for (const mode of ["seek", "aid", "pause", "late", "early", "incomplete"]) {
    const { begin, go, submit } = setup();
    const a = begin();
    if (mode === "aid") go("dictionary", { word: "work" });
    if (mode === "pause") {
      go("pause");
      go("resume", { id: a.taskId });
    }
    const state = submit(
      a,
      25,
      mode === "early" ? 5 : mode === "late" ? 1510 : a.end,
      { interrupted: mode === "seek", played: mode !== "incomplete" },
    );
    assert(!state.task.result.measure.valid, mode);
    assert.equal(state.plan.ls, "待测", mode);
    assert.notEqual(state.plan.probe, a.id);
    assert.equal(state.plan.reserved, 2);
    go("done");
    assert(go("open", { id: a.taskId }).task.seen);
  }
});
test("Retest needs both time and eight different new clips. Familiar and repeated answers cannot unlock it", () => {
  const { begin, go, submit, advance } = setup();
  const a = begin();
  submit(a, 14);
  go("done");
  const attempt = (id) => {
    const task = go("open", { id }).task;
    submit(task, 25, 1);
    go("done");
  };
  attempt(a.taskId);
  attempt("listen/202506-1/0");
  attempt("listen/202506-1/0");
  assert.equal(go().plan.need, 7);
  attempt("listen/202506-2/all");
  assert.equal(go().plan.need, 0);
  assert.equal(go().plan.workload[0].count, 9);
  assert.throws(begin);
  advance(7);
  const b = begin();
  assert.notEqual(b.id, a.id);
  const res = submit(b, 20);
  assert.deepEqual(
    res.plan.tests.map((r) => r.right),
    [14, 20],
  );
  assert.equal(res.plan.reserved, 0);
  assert.equal(res.plan.workload[0].count, 0);
  go("done");
  assert.throws(begin);
});
test("The extra reading pool leaves both easy and difficult test forms unexposed", () => {
  const { go, lab } = setup();
  const ids = go().catalog.read.map((x) => x.id);
  const eligible = papers.filter(approved);
  for (const p of [...eligible.slice(0, 4), ...eligible.slice(-4)]) {
    assert(!ids.includes("read/" + p.id));
    assert.throws(() => go("open", { id: "read/" + p.id }));
  }
  for (const id of ids) {
    const a = go("open", { id }).task;
    assert(
      !a.pdf &&
        !a.url &&
        !a.qs.some((q) => q.trap || q.traps || q.why || q.key || q.anchor),
    );
    const z = go("grade", {
      answers: Object.fromEntries(a.qs.map((q) => [q.n, "A"])),
    }).task;
    assert(z.qs.every((q) => q.why));
    go("done");
  }
  assert.equal(eligible.length - lab.used.length, 8);
  assert.equal(go().plan.workload[1].left, 0);
});
test("Writing recommendations rotate task formats, with no reworded variants added", () => {
  const { go } = setup();
  const genres = new Set();
  let previous = "";
  for (let n = 0; n < 7; n++) {
    const task = go("open", { kind: "write" }).task;
    assert.notEqual(task.id.slice(0, 6), previous);
    previous = task.id.slice(0, 6);
    genres.add(task.genre);
    go("grade", { draft: "An attempt." });
    go("done");
  }
  assert(genres.size >= 6);
});
test("Only two strong independent listening results reduce an ambitious target", () => {
  for (const pair of [
    [21, 22],
    [19, 22],
    [23, 13],
  ]) {
    const { begin, submit, go, advance } = setup();
    go("plan", { goal: "冲高分", weeks: 8 });
    submit(begin(), pair[0]);
    go("done");
    const task = go("open", { id: "listen/202506-1/all" }).task;
    submit(task, 23);
    go("done");
    advance(7);
    const result = submit(begin(), pair[1]).plan;
    assert.equal(
      result.workload[0].target,
      pair[1] < 15 ? 4 : pair[0] < 20 ? 16 : 8,
    );
    assert.equal(result.tests.length, 2);
    assert(result.review.length);
  }
});
test("Eight-week high-volume plan after ordinary and challenge screening fits a fresh archive", () => {
  const { go, read, begin, submit } = setup();
  read(10);
  assert(go().plan.readyForHard);
  read(9);
  go("plan", { goal: "冲高分", weeks: 8 });
  const p = submit(begin(), 21).plan;
  assert.equal(p.workload[0].target, 16);
  assert.equal(p.workload[1].target, 6);
  assert(p.workload.every((w) => w.target * 8 <= w.left && !w.shortfall));
});
