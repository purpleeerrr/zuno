import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { grow, day, panel } from "./growth.js";
import { targets, prerequisite } from "./scenarios.js";
import { rows, words, findRows } from "./lex.js";
import { fresh } from "./lab.js";
const begin = Date.UTC(2026, 0, 1, 1);
function path(i) {
  let lab = {
      ...fresh(),
      sprint: {
        pair: { pre: { score: 6, finishedAt: begin }, route: [] },
        results: [],
      },
    },
    now = begin;
  grow(lab, { op: "get" }, now);
  lab.growth.items.forEach((a, k) => {
    if (k !== i) a.due = now + 8 * day;
  });
  const call = (op, value) => grow(lab, { op, value }, now);
  function answer(right) {
    const a = lab.growth.task;
    const key =
      a.probe != null
        ? prerequisite(i, a.scene, a.probe)[5]
        : targets[i].scenes[a.scene].key;
    return call("answer", right ? key : 1 - key);
  }
  const start = () => call("start", 5);
  return {
    call,
    start,
    answer,
    item: () => panel(lab, now).items[i],
    lab: () => lab,
    advance: (n) => {
      lab = structuredClone(lab);
      now += n;
    },
  };
}
const traces = [];
for (const mode of ["独立", "线索", "基础"]) {
  for (let i = 0; i < targets.length; i++) {
    test(mode + " · " + targets[i].name, () => {
      const { call, start, answer, item, lab, advance } = path(i);
      const a = start().task;
      assert.equal(a.name, targets[i].name);
      assert.ok(!a.demo && !a.answer && !a.line.includes("*"));
      if (mode !== "独立") {
        assert.equal(answer(false).task.help, 1);
        assert.equal(item().gap, "待定位");
        if (mode === "基础") {
          assert.equal(answer(false).task.help, 2);
          assert.ok(answer(false).task.probe);
          for (let j = 0; j < i % 3; j++) answer(true);
          answer(false);
          assert.equal(item().state, 3);
          assert.equal(item().gap, ["词义", "句法", "条件"][i % 3]);
        } else {
          answer(true);
          assert.equal(item().state, 2);
        }
        const t = call("next").task;
        assert.equal(t.help, 0);
        assert.notEqual(t.line, a.line);
      }
      answer(true);
      assert.equal(item().state, 1);
      assert.ok(!call("next").task);
      advance(day - 1);
      assert.ok(!start().task);
      advance(1);
      const t = start().task;
      assert.equal(t.phase, "隔日验证");
      assert.equal(t.help, 0);
      answer(true);
      assert.equal(item().state, 0);
      assert.equal(panel(lab(), begin + day).today, 1);
      assert.equal(
        new Set(
          lab()
            .growth.log.filter((e) => e.op === "shown")
            .map((e) => e.scene),
        ).size,
        item().seen,
      );
      traces.push({ mode, skill: targets[i].name, events: lab().growth.log });
    });
  }
}
test("隔日失误回退，历史保留，库存不足保持可见", () => {
  const { call, start, answer, item, advance } = path(0);
  for (let d = 0; d < 2; d++) {
    start();
    answer(true);
    call("next");
    advance((d ? 3 : 1) * day);
  }
  const first = item().first;
  assert.ok(first);
  start();
  answer(false);
  assert.equal(item().state, 1);
  assert.equal(item().first, first);
  answer(true);
  call("next");
  call("skip");
  call("next");
  call("seen");
  call("next");
  assert.ok(item().empty);
  assert.equal(item().state, 2);
});
test("撤提示的陌生任务不能由重做、看答案、跳过、查词、超时代替", () => {
  for (let reason of [
    "seen",
    "skip",
    "reveal",
    "lookup",
    "hint",
    "repeat",
    "late",
  ]) {
    const { start, call, advance, answer, item, lab } = path(1);
    start();
    answer(true);
    call("next");
    advance(day);
    if (reason === "repeat") lab().growth.items[1].seen = 0;
    start();
    if (reason === "late") advance(301000);
    if (!["late", "repeat"].includes(reason)) call(reason);
    if (["late", "repeat", "hint"].includes(reason)) answer(true);
    assert.notEqual(item().state, 0, reason);
    assert.ok(!item().first);
  }
});
test("前测门禁、旧证据不冒充掌握、暂停及刷新", () => {
  const l = fresh();
  assert.throws(() => grow(l, { op: "start", value: 5 }, begin));
  assert.ok(panel(l).items.every((a) => a.state === 4));
  const { start, call, advance } = path(0);
  const a = start().task.line;
  call("pause");
  advance(day);
  assert.ok(call("get").task.paused);
  assert.equal(start().task.line, a);
});
test("大纲逐页核验，保留短词、同形词、词组、异拼、派生词", () => {
  const audit = fs
    .readFileSync("research/outline-row-audit.csv", "utf8")
    .trim()
    .split("\n")
    .slice(1);
  for (const line of audit) {
    const [p, , , , n] = line.split(",").map(Number);
    if (Number.isFinite(p))
      assert.equal(rows.filter((x) => x.p === p).length, n);
  }
  assert.equal(words.length, 6120);
  assert.equal(new Set(rows.map((x) => x.word)).size, 4037);
  assert.equal(rows.flatMap((r) => r.related).length, 2087);
  assert.ok(words.every((w) => w.meaning));
  assert.equal(rows.length, 4114);
  assert.equal(new Set(rows.map((x) => x.id)).size, rows.length);
  assert.ok(
    rows.every((x) => x.meaning && words.some((y) => y.word === x.word)),
  );
  for (const q of [
    "a",
    "lead",
    "risk",
    "view",
    "according to",
    "organise",
    "organization",
    "ought to",
    "résumé",
  ])
    assert.ok(findRows(q).count, q);
});
test("双首页与静态稿禁用任务说明小字", () => {
  for (const file of ["public/panel.js", "research/mastery-preview.html"]) {
    const html = fs.readFileSync(file, "utf8");
    assert.doesNotMatch(html, /上次漏看|今天换两道|<small>上次/);
  }
  for (const page of ["score", "review"])
    assert.match(
      fs.readFileSync("public/" + page + ".js", "utf8"),
      /dashboard\(/,
    );
  if (process.env.ZPD_EVIDENCE) {
    assert.equal(traces.length, 30);
    fs.writeFileSync(
      "research/feedback/paths.json",
      JSON.stringify(traces, null, 2),
    );
  }
});
