import test from "node:test";
import assert from "node:assert/strict";
import { fresh, papers } from "./lab.js";
import { readingTags, readingEvidence, route } from "./flow.js";
import { approved } from "./standards.js";
import { sprint } from "./sprint.js";
import { grow, panel } from "./growth.js";

test("each local test question has a coaching tag, and teaching material stays outside both tests", () => {
  const pool = papers.filter(approved);
  assert.deepEqual(
    Object.keys(readingTags).sort(),
    pool.map((p) => p.id).sort(),
  );
  for (const p of pool) assert.match(readingTags[p.id], /^[0-4]{5}$/);
  assert.ok(pool.every((p) => !p.id.startsWith("202606-1-")));
});
test("explicit uncertainty in short checks is retained without granting independent skill credit", () => {
  const s = fresh();
  grow(s, { op: "diagnose" });
  for (const value of [2, 0, 0, 1]) grow(s, { op: "answer", value });
  const p = panel(s);
  assert.deepEqual(p.screen[0], ["基础词义", false, 2]);
  assert.ok(p.items.every((a) => a.state === 4));
});
test("timed test only reports attempted evidence after submission and never exposes holdouts", () => {
  const s = fresh(),
    call = (op, x = {}) => sprint(s, { op, ...x }, 100);
  const run = call("start", { minutes: 15 });
  const [a, , c] = s.sprint.pair.ids;
  const paper = papers.find((p) => p.id === a),
    held = papers.find((p) => p.id === c);
  assert.throws(() => call("flag", { k: 2 }));
  call("mark", { k: 0, value: paper.qs[0].key });
  call("flag", { k: 0 });
  assert.equal(call("get").exam.uncertain[0], true);
  assert.equal(call("flag", { k: 0 }).exam.uncertain[0], undefined);
  call("flag", { k: 0 });
  const draft = call("mark", { k: 1, value: (paper.qs[1].key + 1) % 4 });
  assert.ok(!draft.reading && !run.reading);
  const after = call("submit");
  assert.equal(after.reading.rows.filter((x) => x.blank).length, 8);
  assert.equal(after.reading.rows[0].uncertain, true);
  assert.equal(after.reading.score, 1);
  assert.deepEqual(after.order[0].miss, [2]);
  assert.equal(after.order.flatMap((g) => g.unsure).length, 1);
  assert.ok(!JSON.stringify(after).includes(held.qs[0].q));
  assert.deepEqual(call("get").reading, after.reading);
});
test("empty submissions make no weakness claims, and a flagged guess can break a tie", () => {
  const p = papers.filter(approved)[0],
    lookup = () => p;
  const pre = { ids: [p.id], answers: {}, uncertain: {} };
  const steps = Array.from({ length: 5 }, () => ({ log: [] }));
  assert.ok(
    route(pre, lookup, steps).every((g) => !g.miss.length && !g.unsure.length),
  );
  pre.answers[0] = p.qs[0].key;
  pre.uncertain[0] = true;
  assert.equal(
    route(pre, lookup, steps)[0].i,
    readingEvidence(pre, lookup)[0].group,
  );
});
