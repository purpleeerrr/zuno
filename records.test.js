import test from "node:test";
import assert from "node:assert/strict";
import { fresh } from "./lab.js";
import { sprint } from "./sprint.js";
import { grow } from "./growth.js";
import { manageRecords, recordList } from "./records.js";
test("withdraw a pretest without reusing its seen papers or clearing other work", () => {
  const lab = fresh();
  sprint(lab, { op: "start", minutes: 15 });
  assert.throws(() => manageRecords(lab, { op: "withdraw", key: "pre" }));
  sprint(lab, { op: "submit" });
  const pair = structuredClone(lab.sprint.pair);
  manageRecords(lab, { op: "withdraw", key: "pre" });
  assert.equal(lab.sprint.pair, null);
  assert.deepEqual(lab.used, pair.ids.slice(0, 2));
  lab.used.push(pair.ids.at(-1));
  assert.ok(recordList(lab).at(-1).locked);
  assert.throws(() => manageRecords(lab, { op: "restore", key: "0" }));
});
test("withdraw a diagnostic separately, restore, and block overwriting a new attempt", () => {
  const lab = fresh();
  const answer = () => {
    grow(lab, { op: "diagnose" });
    grow(lab, { op: "answer", value: 0 });
  };
  answer();
  manageRecords(lab, { op: "withdraw", key: "screen" });
  assert.equal(lab.growth.screen.length, 0);
  manageRecords(lab, { op: "restore", key: "0" });
  assert.equal(lab.growth.screen.length, 1);
  manageRecords(lab, { op: "withdraw", key: "screen" });
  answer();
  assert.throws(() => manageRecords(lab, { op: "restore", key: "0" }));
});
