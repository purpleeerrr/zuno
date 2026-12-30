import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import { fresh } from "./lab.js";
import { sprint } from "./sprint.js";
import { library, practice, tracks } from "./practice.js";
const DAY = 86400000;
function learner() {
  const lab = fresh();
  let now = new Date(2026, 3, 11, 12).getTime();
  const go = (op, x = {}) =>
    practice(lab, { op, id: lab.practice?.task?.id, ...x }, now);
  return {
    lab,
    go,
    tomorrow: () => {
      now += DAY;
    },
  };
}
test("original mp3s keep exact input hashes, full vs segmented items and keys", () => {
  assert.ok(tracks.length >= 20);
  assert.equal(new Set(tracks.map((x) => x.sha)).size, tracks.length);
  for (const t of tracks) {
    const bytes = fs.readFileSync("private/" + t.id + ".mp3");
    assert.equal(createHash("sha256").update(bytes).digest("hex"), t.sha);
    assert.ok(
      t.bounds[0] >= 0 &&
        t.bounds[8] - t.bounds[0] > 1350 &&
        t.bounds.length === 9,
    );
    const openTrack = (go, id) => {
      // For this playback test only, mark a held-out track as already familiar.
      if (!go("get").records.includes(t.id)) {
        assert.throws(() => go("open", { id }));
        while (!go("get").records.includes(t.id))
          go("familiar", { code: go("get").plan.probe });
      }
      return go("open", { id }).task;
    };
    const seen = [];
    for (let i = 0; i < 8; i++) {
      const { go } = learner();
      const a = openTrack(go, "listen/" + t.id + "/" + i);
      assert.equal(a.start, t.bounds[i]);
      assert.ok(a.end > a.start + 60);
      for (const q of a.qs) {
        assert.ok(!q.q && !q.key && !q.why && q.opts.length === 4);
        seen.push(q.n);
      }
    }
    assert.deepEqual(
      seen,
      Array.from({ length: 25 }, (_, i) => i + 1),
    );
    const { go } = learner();
    const a = openTrack(go, "listen/" + t.id + "/all");
    assert.equal(a.segments.length, 8);
    const z = go("grade", {
      answers: Object.fromEntries(t.qs.map((q) => [q.n, q.key])),
    }).task;
    assert.equal(z.result.right, 25);
    assert.equal(z.cues.length, 25);
    assert.ok(
      z.cues.every(
        ([a, b], i) =>
          a >= 0 && a < b && b < z.end && (i === 0 || a > z.cues[i - 1][1]),
      ),
    );
    assert.ok(
      z.qs.every((q) => q.q && q.why && q.opts[q.key.charCodeAt(0) - 65]),
    );
  }
});
test("daily sets run for 7 days with true next-day errors, dict, word recall and no leaked keys", () => {
  const { go, tomorrow } = learner();
  assert.ok(go("pin", { word: "afford" }).saved);
  const seen = new Set();
  for (let i = 0; i < 7; i++) {
    let a = go("open", { kind: "word" }).task;
    assert.ok(a.qs.some((q) => q.q === "afford"));
    assert.ok(a.qs.every((q) => !q.key && !q.anchor));
    assert.throws(() => go("grade", { answers: { 1: "Z" } }));
    go("grade", { answers: Object.fromEntries(a.qs.map((q) => [q.n, "?"])) });
    go("done");
    a = go("open", { kind: "bank" }).task;
    assert.ok(!seen.has(a.id));
    seen.add(a.id);
    const answers = Object.fromEntries(
      library[a.taskId].qs.map((q) => [q.n, q.n === 26 ? "?" : q.key]),
    );
    assert.equal(go("grade", { answers }).task.result.right, 9);
    go("done");
    tomorrow();
    assert.equal(go("get").due.length, 1);
    const retry = go("open").task;
    assert.equal(retry.qs.length, 1);
    assert.ok(retry.retry);
    go("grade", { answers: { 26: library[a.taskId].qs[0].key } });
    assert.equal(go("done").due.length, 0);
  }
});
test("writing, translation, paused audio and independent history survive serialization", () => {
  const { go, lab } = learner();
  const a = go("open", { kind: "listen" }).task;
  go("pause", { pos: 35, answers: { 1: "B" } });
  for (const kind of ["write", "translate"]) {
    const z = go("open", { kind }).task;
    assert.ok(!z.ref);
    go("save", { draft: "A sample answer." });
    assert.equal(go("get").task.draft, "A sample answer.");
    assert.ok(go("grade").task.ref.length > 250);
    go("done", { revision: "Rewritten." });
  }
  assert.equal(go("past", { index: 0 }).revision, "Rewritten.");
  const copy = structuredClone(lab);
  const z = practice(copy, { op: "resume", id: a.taskId }).task;
  assert.equal(z.pos, 35);
  assert.equal(z.answers[1], "B");
});
test("daily reading excludes reserved papers, reveals explanations only after submission", () => {
  const { go, lab } = learner();
  sprint(lab, { op: "start", minutes: 15 });
  assert.ok(go("get").exam);
  sprint(lab, { op: "submit" });
  for (let i = 0; i < 12; i++) {
    const a = go("open", { kind: "read" }).task;
    assert.ok(!lab.sprint.pair.ids.includes(a.id));
    assert.ok(!a.qs.some((q) => q.why || q.key || q.anchor));
    const z = go("grade", {
      answers: Object.fromEntries(a.qs.map((q) => [q.n, "?"])),
    }).task;
    assert.ok(z.qs.every((q) => q.why && q.key));
    go("done");
  }
  assert.ok(new Set(lab.used).size <= 12);
});
test("all banks, matching and written prompts are complete", () => {
  for (const x of Object.values(library)) {
    if (["bank", "match"].includes(x.kind)) {
      assert.equal(x.qs.length, 10);
      for (const q of x.qs) {
        assert.ok(q.why.length > 3);
        assert.ok(
          x.kind === "match"
            ? x.paras[q.key] && q.q
            : x.opts[q.key.charCodeAt(0) - 65],
        );
      }
      if (x.kind === "bank")
        assert.equal(new Set(x.qs.map((q) => q.key)).size, 10);
    }
    if (["translate", "write"].includes(x.kind))
      assert.ok(x.text.length > 80 && x.ref.length > 250);
  }
});

test("progress counts submitted vocabulary, not saved words or retries", () => {
  const { go, lab } = learner();
  go("pin", { word: "afford" });
  const menu = () => go("get").menus[0];
  assert.equal(menu().done, 0);
  const a = go("open", { kind: "word" }).task;
  assert.equal(menu().done, 0);
  go("grade", { answers: Object.fromEntries(a.qs.map((q) => [q.n, "?"])) });
  assert.equal(menu().done, 5);
  lab.practice.history.push(...Array(125).fill(lab.practice.history[0]));
  assert.equal(menu().done, 5);
});
test("full recordings count as eight unique clips even after partial practice", () => {
  const { go } = learner(),
    id = "listen/" + tracks[0].id;
  const run = (id) => {
    const a = go("open", { id }).task;
    go("grade", { answers: Object.fromEntries(a.qs.map((q) => [q.n, "?"])) });
    go("done");
    return go("get").menus[1].done;
  };
  assert.equal(run(id + "/1"), 1);
  assert.equal(run(id + "/all"), 8);
  assert.equal(run(id + "/3"), 8);
});
test("a paused full recording does not take over the clip selector", () => {
  const { go } = learner();
  go("open", { id: "listen/" + tracks[0].id + "/all" });
  go("pause");
  assert.ok(!go("open", { kind: "listen" }).task.taskId.endsWith("/all"));
});
test("core priority, escalating hints, withdrawal and delayed transfer", () => {
  const { lab, go, tomorrow } = learner();
  const start = () => go("open", { kind: "word" }).task;
  const grade = () => {
    const answers = Object.fromEntries(
      lab.practice.task.words.map((q) => [q.n, q.key]),
    );
    const out = go("grade", { answers }).task;
    go("done");
    return out;
  };
  const a = start();
  assert.deepEqual(
    a.qs.map((q) => q.q),
    ["however", "research", "risk", "likely", "change"],
  );
  assert.ok(a.qs.every((q) => q.scene && !q.keep && !q.model));
  assert.equal(go("hint", { n: 1 }).task.qs[0].keep.length, 2);
  assert.ok(go("hint", { n: 1 }).task.qs[0].model);
  go("dictionary", { word: "risk" });
  go("save", { answers: { 4: "?" } });
  const first = grade();
  assert.deepEqual(
    first.qs.map((q) => q.outcome),
    ["需提示", "待验证", "需提示", "需提示", "待验证"],
  );
  tomorrow();
  const b = start();
  assert.ok(
    b.qs.every(
      (q) => !q.keep && !q.model && !a.qs.some((x) => x.scene === q.scene),
    ),
  );
  const second = grade();
  assert.equal(second.qs.find((q) => q.q === "research").outcome, "独立通过");
  assert.equal(second.qs.find((q) => q.q === "however").outcome, "待验证");
  tomorrow();
  start();
  assert.equal(grade().qs.find((q) => q.q === "however").outcome, "独立通过");
});
test("one minute across midnight cannot validate a word", () => {
  const lab = fresh(),
    now = new Date(2026, 3, 2, 23, 59).getTime();
  practice(lab, { op: "open", kind: "word" }, now);
  const answers = Object.fromEntries(
    lab.practice.task.words.map((q) => [q.n, q.key]),
  );
  practice(lab, { op: "grade", id: "word", answers }, now);
  practice(lab, { op: "done", id: "word" }, now);
  assert.equal(practice(lab, { op: "get" }, now + 60000).wordDue, 0);
  assert.equal(practice(lab, { op: "get" }, now + DAY).wordDue, 5);
});
test("undo a manual review restores scheduling exactly, never undoes later evidence", () => {
  const { go, lab } = learner();
  const w = "afford";
  go("pin", { word: w });
  go("pin", { word: w });
  go("unpin", { word: w });
  assert.ok(!lab.practice.words[w]);
  const old = { due: 99999, state: "待验证", streak: 1, firstAt: 12345 };
  lab.practice.words[w] = old;
  go("pin", { word: w });
  go("unpin", { word: w });
  assert.deepEqual(lab.practice.words[w], old);
  go("pin", { word: w });
  const a = go("open", { kind: "word" }).task;
  go("grade", { answers: Object.fromEntries(a.qs.map((q) => [q.n, "?"])) });
  assert.throws(() => go("unpin", { word: w }));
  assert.equal(lab.practice.words[w].state, "需复习");
});
test("old unsent pins are removable, submitted mistakes are retained", () => {
  const { go, lab } = learner();
  go("get");
  lab.practice.words = {
    afford: { due: 1, streak: 0, state: "需复习" },
    risk: { due: 1, streak: 0 },
  };
  lab.practice.history.push({
    kind: "word",
    id: "word",
    words: [{ q: "risk" }],
  });
  assert.deepEqual(go("get").pins, ["afford"]);
  go("unpin", { word: "afford" });
  assert.throws(() => go("unpin", { word: "risk" }));
  assert.ok(lab.practice.words.risk);
});
