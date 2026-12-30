import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { accounts } from "./accounts.js";
import { summary, stats, eventText, toCsv, groupOf } from "./insight.js";
import { trace } from "./trace.js";
import { fresh } from "./lab.js";
import { targets } from "./scenarios.js";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "zuno-trial-")) + "/trial.db";

test("invite stores label, batch and last four characters without keeping the code", () => {
  const file = tmp();
  const db = accounts(file, "admin-token");
  const a = db.invite({ label: "我自己", batch: "第一批" });
  const b = db.invite({ label: "四级备考", batch: "第一批" });
  assert.equal(a.label, "我自己");
  assert.equal(a.batch, "第一批");
  assert.equal(a.tail.length, 4);
  assert.equal(a.code.slice(-4), a.tail);
  assert.notEqual(a.code, b.code);
  const rows = db.people();
  assert.deepEqual(rows.map((r) => r.label), ["我自己", "四级备考"]);
  assert.ok(rows.every((r) => r.tail.length === 4));
  const raw = new DatabaseSync(file);
  const row = raw.prepare("SELECT invite FROM students WHERE id=?").get(a.id);
  raw.close();
  assert.notEqual(row.invite, a.code);
  assert.match(row.invite, /^[0-9a-f]{64}$/);
  assert.ok(!JSON.stringify(rows).includes(a.code));
});

test("migrates a database created before labels and events existed", () => {
  const file = tmp();
  const raw = new DatabaseSync(file);
  raw.exec(`CREATE TABLE students(id TEXT PRIMARY KEY, invite TEXT NOT NULL UNIQUE, rev INTEGER NOT NULL, body TEXT NOT NULL) STRICT;
    CREATE TABLE sessions(token TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, until INTEGER NOT NULL) STRICT;`);
  raw.prepare("INSERT INTO students VALUES(?,?,?,?)").run("old", "x", 0, JSON.stringify(fresh()));
  raw.close();
  const db = accounts(file, "t");
  assert.equal(db.people()[0].id, "old");
  assert.equal(db.people()[0].tail, "");
  const n = db.invite({ label: "新", batch: "b" });
  assert.equal(db.people().length, 2);
  assert.equal(db.people()[1].tail, n.tail);
});

test("events are per-student, readable in order and removed with the account", () => {
  const file = tmp();
  const db = accounts(file, "t");
  const a = db.invite({ label: "A" }), b = db.invite({ label: "B" });
  db.log(a.id, "login_ok");
  db.log(a.id, "word_lookup", "practice", { word: "afford", found: true });
  db.log(b.id, "login_ok");
  db.log(null, "login_fail");
  assert.equal(db.events(a.id).length, 2);
  assert.equal(db.events(b.id).length, 1);
  const asc = db.events(a.id, { order: "ASC" });
  assert.deepEqual(asc.map((e) => e.type), ["login_ok", "word_lookup"]);
  assert.deepEqual(asc[1].data, { word: "afford", found: true });
  assert.equal(db.recent().filter((e) => e.type === "login_fail").length, 1);
  assert.equal(db.revoke(a.id), 1);
  assert.equal(db.events(a.id).length, 0);
  assert.equal(db.people().length, 1);
});

test("summary separates not-started, screening, pre-test and retested stages", () => {
  const s0 = summary(fresh());
  assert.equal(s0.stage, "刚进入");
  assert.equal(s0.pre, null);
  assert.deepEqual(s0.screen, { done: 0, ok: 0, total: 4 });

  const lab = fresh();
  lab.growth = { screening: true, screen: [{ ok: true }], items: targets.map(() => ({ state: 4, seen: 0 })), log: [] };
  const s1 = summary(lab);
  assert.equal(s1.stage, "基础小测中");
  assert.equal(s1.screen.done, 1);
  assert.equal(s1.screen.ok, 1);

  lab.sprint = { pair: { pre: { score: 6, finishedAt: 100 }, route: [] }, results: [] };
  lab.growth = { screen: [{ ok: true }], items: targets.map((_, i) => ({ state: i === 0 ? 0 : 4, seen: 0, first: i === 0 ? 1 : undefined })), log: [] };
  const s2 = summary(lab);
  assert.equal(s2.stage, "前测完成");
  assert.equal(s2.pre, 6);
  assert.equal(s2.independent, 1);
  assert.equal(s2.passed, 1);

  lab.sprint.results.push({ pre: { score: 6 }, post: { score: 8 }, groups: 1, met: true });
  const s3 = summary(lab);
  assert.equal(s3.stage, "已复测");
  assert.equal(s3.post, 8);
  assert.equal(s3.met, true);
});

test("trace records grow answers with help and outcome but no option text", () => {
  const before = { growth: { items: [], log: [], screen: [] } };
  const after = {
    growth: {
      items: [], log: [], screen: [], count: 1, task: { i: 0, help: 1 },
    },
  };
  after.growth.log = [
    { op: "shown", i: 0, scene: 0 },
    { version: 1, at: 2, i: 0, scene: 1, op: "answer", help: 0, phase: "自己试", before: "未测", value: 1, ok: false, outcome: "待定位", first: true },
  ];
  const ev = trace({ action: "grow", op: "answer" }, {}, before, after);
  assert.equal(ev.type, "grow_answer");
  assert.deepEqual(ev.data, { i: 0, scene: 1, phase: "自己试", help: 0, ok: false, outcome: "待定位", first: true, probe: undefined, before: "未测" });
  assert.ok(!JSON.stringify(ev).includes("value"));
  const hint = trace({ action: "grow", op: "hint" }, {}, before, after);
  assert.deepEqual(hint, { type: "grow_hint", data: { i: 0, help: 1 } });
  const block = trace({ action: "grow", op: "skip", value: 2 }, {}, before, { growth: { ...after.growth, log: [{ op: "skip", i: 0, outcome: "跳过", invalid: "跳过" }] } });
  assert.equal(block.type, "grow_skip");
  assert.equal(block.data.invalid, "跳过");
});

test("trace maps practice grade without storing drafts or answers", () => {
  const before = { practice: { task: { id: "write/1", kind: "write", draft: "SECRET DRAFT" } } };
  const after = { practice: { task: null, history: [{ id: "write/1", kind: "write", day: 1 }] } };
  const ev = trace({ action: "practice", op: "grade", draft: "SECRET DRAFT" }, { task: { draft: "SECRET DRAFT" } }, before, after);
  assert.deepEqual(ev, { type: "practice_grade", data: { kind: "write", id: "write/1", right: undefined, total: undefined, retry: false, seen: false } });
  assert.ok(!JSON.stringify(ev).includes("SECRET"));
  assert.equal(trace({ action: "practice", op: "save" }, {}, before, before), null);
  assert.equal(trace({ action: "practice", op: "get" }, {}, before, before), null);
  const lookup = trace({ action: "practice", op: "dictionary", word: "afford" }, { word: { word: "afford" } }, before, before);
  assert.deepEqual(lookup, { type: "word_lookup", data: { word: "afford", found: true, via: "全科查词" } });
});

test("trace records test start, submit, retest and record undo", () => {
  const before = { sprint: { pair: { ids: ["a", "b", "c", "d"], minutes: 15, hard: false } } };
  const after = { sprint: { pair: before.sprint.pair, exam: { ids: ["a", "b"], answers: {}, start: 1, end: 2 } } };
  const start = trace({ action: "sprint", op: "start", minutes: 15 }, {}, before, after);
  assert.deepEqual(start, { type: "test_start", data: { kind: "pre", minutes: 15, hard: false, papers: 2 } });
  const submitted = trace({ action: "sprint", op: "submit" }, {}, before, {
    sprint: { pair: { pre: { score: 6, spent: 600000 } }, results: [] },
  });
  assert.deepEqual(submitted, { type: "test_submit", data: { kind: "pre", score: 6, total: 10, spent: 600000, hard: false } });
  const retest = trace({ action: "sprint", op: "submit" }, {}, { sprint: { pair: { pre: { score: 6 } } } }, {
    sprint: { pair: null, results: [{ pre: { score: 6 }, post: { score: 8, spent: 300000 }, groups: 1, met: true }] },
  });
  assert.equal(retest.data.kind, "retest");
  assert.equal(retest.data.score, 8);
  assert.equal(retest.data.met, true);
  const restore = trace({ action: "records", op: "restore", key: "0" }, {}, { withdrawals: [{ label: "基础小测 · 1 题" }] }, {});
  assert.deepEqual(restore, { type: "records_restore", data: { key: "0", label: "基础小测 · 1 题" } });
  assert.equal(groupOf(start.type), "learn");
  assert.equal(groupOf("login_ok"), "auth");
  assert.equal(groupOf("page_view"), "view");
});

test("stats and event labels describe help, lookups and pauses", () => {
  const events = [
    { type: "login_ok", at: 1 },
    { type: "page_view", at: 2, data: { page: "index.html" } },
    { type: "grow_answer", at: 3, data: { ok: true, i: 0 } },
    { type: "grow_answer", at: 4, data: { ok: false, i: 1 } },
    { type: "grow_hint", at: 5 },
    { type: "word_lookup", at: 6 },
    { type: "grow_pause", at: 7 },
    { type: "practice_pause", at: 8 },
    { type: "grow_reveal", at: 9 },
  ];
  const st = stats(events);
  assert.equal(st.total, 9);
  assert.equal(st.growAnswers, 2);
  assert.equal(st.growOk, 1);
  assert.equal(st.help, 1);
  assert.equal(st.lookups, 1);
  assert.equal(st.pauses, 2);
  assert.equal(st.reveal, 1);
  assert.equal(st.lastAt, 9);
  assert.match(eventText("grow_answer", { i: 0, ok: false, help: 1, outcome: "待定位" }), /用了 1 级帮助/);
  assert.match(eventText("page_view", { page: "review.html" }), /全科复习/);
  assert.match(eventText("test_submit", { score: 8, spent: 600000, met: true }), /8\/10.*达标/);
  assert.match(eventText("blocked", { error: "请先交卷" }), /请先交卷/);
});

test("csv adds a BOM and escapes commas, quotes and newlines", () => {
  const csv = toCsv([["备注", "说明"], ["小A", '他说"卡住了", 然后退出\n第二天没来']]);
  assert.ok(csv.startsWith("\ufeff备注,说明\r\n"));
  assert.ok(csv.includes('"他说""卡住了"", 然后退出\n第二天没来"'));
});
