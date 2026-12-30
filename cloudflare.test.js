import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import worker from "./release/Zuno-worker/worker.js";
import { SCHEMA_SQL } from "./release/Zuno-worker/d1.js";
import { papers } from "./release/Zuno-worker/lab.js";
import { targets } from "./release/Zuno-worker/scenarios.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKER = path.join(HERE, "release", "Zuno-worker");
const ORIGIN = "http://127.0.0.1:8788";
const ADMIN = "admin-test-token-for-cloudflare";

function fakeD1() {
  const raw = new DatabaseSync(":memory:");
  raw.exec(SCHEMA_SQL);
  const stmt = (sql, args = []) => ({
    bind(...next) {
      return stmt(sql, next);
    },
    async first() {
      return raw.prepare(sql).get(...args) ?? null;
    },
    async all() {
      return { results: raw.prepare(sql).all(...args) };
    },
    async run() {
      const r = raw.prepare(sql).run(...args);
      return { success: true, meta: { changes: Number(r.changes) } };
    },
  });
  return {
    _raw: raw,
    prepare: (sql) => stmt(sql),
    async batch(list) {
      raw.exec("BEGIN");
      try {
        const out = [];
        for (const s of list) out.push(await s.run());
        raw.exec("COMMIT");
        return out;
      } catch (e) {
        raw.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

const assets = {
  async fetch(request) {
    const name = new URL(request.url).pathname.replace(/^\//, "");
    const file = path.join(WORKER, "public", name);
    if (!name || name.includes("..") || !fs.existsSync(file)) return new Response("not found", { status: 404 });
    return new Response(fs.readFileSync(file));
  },
};

const newEnv = () => {
  const DB = fakeD1();
  return { DB, ASSETS: assets, ZUNO_ORIGIN: ORIGIN, ADMIN_TOKEN: ADMIN };
};

async function call(env, pathname, { method = "GET", cookie, headers = {}, body, bearer } = {}) {
  const h = new Headers(headers);
  if (cookie) h.set("cookie", cookie);
  if (bearer) h.set("authorization", "Bearer " + bearer);
  const init = { method, headers: h };
  if (body !== undefined) {
    if (typeof body === "string") {
      init.body = body;
    } else {
      h.set("content-type", "application/json");
      init.body = JSON.stringify(body);
    }
  }
  const res = await worker.fetch(new Request(ORIGIN + pathname, init), env);
  const bytes = new Uint8Array(await res.arrayBuffer());
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes);
  return { status: res.status, headers: res.headers, text, bytes, setCookie: res.headers.get("set-cookie") };
}

const cookieOf = (res) => res.setCookie?.split(";")[0];
const postForm = (env, pathname, body, cookie) =>
  call(env, pathname, {
    method: "POST",
    cookie,
    headers: { origin: ORIGIN, "content-type": "application/x-www-form-urlencoded" },
    body,
  });

async function invite(env, label, batch = "第一批") {
  const r = await call(env, "/admin/api/invite", { method: "POST", bearer: ADMIN, body: { label, batch } });
  assert.equal(r.status, 200, r.text);
  return JSON.parse(r.text);
}
async function loginStudent(env, code) {
  const r = await postForm(env, "/login", "code=" + encodeURIComponent(code));
  assert.equal(r.status, 303, r.text);
  assert.equal(r.headers.get("location"), "/");
  const cookie = cookieOf(r);
  assert.match(cookie, /^zuno_sid=/);
  return cookie;
}
async function openHome(env, cookie) {
  const r = await call(env, "/", { cookie });
  assert.equal(r.status, 200, r.text.slice(0, 200));
  const uid = r.text.match(/name="zuno-user" content="([^"]+)"/)?.[1];
  assert.ok(uid, "home page injects zuno-user meta");
  return uid;
}
async function lab(env, cookie, uid, body) {
  const r = await call(env, "/lab", {
    method: "POST",
    cookie,
    headers: { origin: ORIGIN, "content-type": "application/json", "x-zuno-user": uid },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: JSON.parse(r.text) };
}

test("worker admin API: bearer gate, codes with labels, revoke removes sessions and events", async () => {
  const env = newEnv();
  assert.equal((await call(env, "/admin/api/people")).status, 401);
  assert.equal((await call(env, "/admin/api/invite", { method: "POST", body: {} })).status, 401);
  assert.equal(
    (await call(env, "/admin/api/invite", { method: "POST", bearer: "wrong", body: {} })).status,
    401,
  );
  const a = await invite(env, "我自己");
  assert.equal(a.label, "我自己");
  assert.equal(a.batch, "第一批");
  assert.equal(a.code.length, 32);
  assert.equal(a.tail, a.code.slice(-4));
  const listed = JSON.parse((await call(env, "/admin/api/people", { bearer: ADMIN })).text);
  assert.deepEqual(listed.people.map((p) => p.label), ["我自己"]);
  assert.ok(!JSON.stringify(listed).includes(a.code), "API never returns the full code");
  const row = env.DB._raw.prepare("SELECT invite FROM students WHERE id=?").get(a.id);
  assert.match(row.invite, /^[0-9a-f]{64}$/);
  assert.notEqual(row.invite, a.code);

  const cookie = await loginStudent(env, a.code);
  await openHome(env, cookie);
  assert.ok(env.DB._raw.prepare("SELECT COUNT(*) n FROM sessions").get().n >= 1);
  assert.ok(env.DB._raw.prepare("SELECT COUNT(*) n FROM events").get().n >= 2);
  const del = await call(env, "/admin/api/revoke", {
    method: "POST", bearer: ADMIN, body: { id: a.id },
  });
  assert.deepEqual(JSON.parse(del.text), { removed: 1 });
  assert.equal(env.DB._raw.prepare("SELECT COUNT(*) n FROM events WHERE student=?").get(a.id).n, 0);
  assert.equal(env.DB._raw.prepare("SELECT COUNT(*) n FROM sessions WHERE student=?").get(a.id).n, 0);
  assert.equal(env.DB._raw.prepare("SELECT COUNT(*) n FROM students").get().n, 0);
});

test("worker auth: host/origin gates, login failures, per-account isolation and logout", async () => {
  const env = newEnv();
  const a = await invite(env, "A");
  const b = await invite(env, "B");

  assert.equal((await call(env, "/", { headers: { host: "evil.example" } })).status, 400);
  const offOrigin = await call(env, "/login", {
    method: "POST",
    headers: { origin: "https://evil.example", "content-type": "application/x-www-form-urlencoded" },
    body: "code=x",
  });
  assert.equal(offOrigin.status, 403);

  const unauth = await call(env, "/");
  assert.equal(unauth.status, 303);
  assert.equal(unauth.headers.get("location"), "/login");
  assert.equal(
    (await call(env, "/lab", {
      method: "POST", headers: { origin: ORIGIN, "content-type": "application/json" }, body: "{}",
    })).status,
    401,
  );
  const loginPage = await call(env, "/login?invalid");
  assert.equal(loginPage.status, 200);
  assert.match(loginPage.text, /试用码无效/);
  for (const p of ["/score.css", "/growth.css", "/reader.svg"]) {
    assert.equal((await call(env, p)).status, 200, p + " is publicly readable for the login page");
  }
  assert.match((await call(env, "/score.css")).headers.get("cache-control"), /no-store/);
  assert.match((await call(env, "/score.css")).headers.get("content-security-policy"), /frame-ancestors 'none'/);

  const bad = await postForm(env, "/login", "code=nope-not-a-code");
  assert.equal(bad.status, 303);
  assert.equal(bad.headers.get("location"), "/login?invalid");
  assert.equal(
    env.DB._raw.prepare("SELECT COUNT(*) n FROM events WHERE type='login_fail'").get().n,
    1,
  );

  const cA = await loginStudent(env, a.code);
  const uidA = await openHome(env, cA);
  const pageView = env.DB._raw.prepare("SELECT page,data FROM events WHERE student=? AND type='page_view'").get(uidA);
  assert.equal(pageView.page, "index");
  assert.equal(JSON.parse(pageView.data).page, "index.html");

  const wrongHeader = await lab(env, cA, "someone-else", { action: "practice", op: "get", rev: 0 });
  assert.equal(wrongHeader.status, 400);
  assert.match(wrongHeader.json.error, /登录已变化/);

  const cB = await loginStudent(env, b.code);
  const uidB = await openHome(env, cB);
  assert.notEqual(uidA, uidB);
  const cross = await lab(env, cB, uidA, { action: "practice", op: "get", rev: 0 });
  assert.equal(cross.status, 400);

  const out = await postForm(env, "/logout", "", cA);
  assert.equal(out.status, 303);
  assert.equal(out.headers.get("location"), "/login");
  assert.equal((await call(env, "/", { cookie: cA })).status, 303);
  assert.equal((await call(env, "/", { cookie: cB })).status, 200);
});

test("worker learning flow: events, version guard, admin timeline, CSV and backup", async () => {
  const env = newEnv();
  const a = await invite(env, "我自己");
  const b = await invite(env, "四级备考");
  const cA = await loginStudent(env, a.code);
  const uidA = await openHome(env, cA);

  let res = await lab(env, cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: 0 });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  let rev = res.json.rev;
  const keys = res.json.exam.parts.flatMap((part) => {
    const paper = papers.find((p) => p.txt === part.txt);
    assert.ok(paper, "trial paper matches exam part");
    return paper.qs.map((q) => q.key);
  });
  assert.equal(keys.length, 10);
  for (let k = 0; k < 10; k++) {
    const m = await lab(env, cA, uidA, { action: "sprint", op: "mark", k, value: (keys[k] + 1) % 4, rev });
    assert.equal(m.status, 200, JSON.stringify(m.json));
    rev = m.json.rev;
  }
  res = await lab(env, cA, uidA, { action: "sprint", op: "submit", rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.pre, 0);
  rev = res.json.rev;

  res = await lab(env, cA, uidA, { action: "grow", op: "start", value: 5, rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;
  const shown = res.json.task;
  const target = targets.find((x) => x.name === shown.name);
  const scene = target?.scenes.find((x) => x.q === shown.q);
  assert.ok(scene, "grow task maps back to its scenario");
  res = await lab(env, cA, uidA, { action: "grow", op: "answer", value: 1 - scene.key, rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  assert.equal(res.json.task.help, 1);
  rev = res.json.rev;
  res = await lab(env, cA, uidA, { action: "grow", op: "hint", rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;
  res = await lab(env, cA, uidA, { action: "grow", op: "pause", rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;

  res = await lab(env, cA, uidA, { action: "practice", op: "dictionary", word: "however", rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;
  res = await lab(env, cA, uidA, { action: "practice", op: "open", kind: "translate", rev });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;
  const taskId = res.json.task?.taskId;
  assert.ok(taskId, "translate task opens");
  res = await lab(env, cA, uidA, {
    action: "practice", op: "grade", id: taskId, draft: "PRIVATE DRAFT 9x9 do not store", rev,
  });
  assert.equal(res.status, 200, JSON.stringify(res.json));
  rev = res.json.rev;

  const stale = await lab(env, cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: rev + 5 });
  assert.equal(stale.status, 400);
  assert.match(stale.json.error, /刷新/);
  assert.equal(
    env.DB._raw.prepare("SELECT COUNT(*) n FROM events WHERE type='blocked' AND student=?").get(uidA).n,
    1,
  );

  // Admin cookie login and read-only pages
  let r = await call(env, "/admin");
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "/admin/login");
  assert.equal((await postForm(env, "/admin/login", "token=wrong")).headers.get("location"), "/admin/login?invalid");
  const al = await postForm(env, "/admin/login", "token=" + ADMIN);
  assert.equal(al.status, 303);
  assert.equal(al.headers.get("location"), "/admin");
  const ac = cookieOf(al);
  assert.match(ac, /^zuno_admin=/);

  r = await call(env, "/admin", { cookie: ac });
  assert.equal(r.status, 200);
  assert.match(r.text, /我自己/);
  assert.match(r.text, /四级备考/);
  assert.ok(r.text.includes("…" + a.tail));
  assert.ok(!r.text.includes(a.code));
  assert.match(r.text, /阅读练习暂停/);
  assert.match(r.text, /刚进入/);
  assert.match(r.text, /每 30 秒刷新/);

  r = await call(env, "/admin/user?id=" + uidA, { cookie: ac });
  assert.equal(r.status, 200);
  for (const text of [
    "打开首页 · 阅读测练",
    "限时测验开始 · 15 分钟",
    "交卷 · 0/10",
    "开始阅读练习 · 5 分钟",
    "阅读练「",
    "看线索",
    "暂停阅读练习",
    "查词「however」",
    "打开全科练习 · 翻译",
    "提交 翻译",
    "操作未完成",
  ])
    assert.ok(r.text.includes(text), "timeline should include: " + text);
  assert.ok(!r.text.includes("PRIVATE DRAFT 9x9"));

  const bCookie = await loginStudent(env, b.code);
  const uidB = await openHome(env, bCookie);
  const userB = await call(env, "/admin/user?id=" + uidB, { cookie: ac });
  assert.match(userB.text, /打开首页/);
  assert.ok(!userB.text.includes("查词「however」"));

  const eventsCsv = await call(env, "/admin/events.csv?id=" + uidA, { cookie: ac });
  assert.equal(eventsCsv.status, 200);
  assert.match(eventsCsv.headers.get("content-type"), /text\/csv/);
  assert.deepEqual([...eventsCsv.bytes.subarray(0, 3)], [0xef, 0xbb, 0xbf], "CSV starts with BOM");
  assert.match(eventsCsv.text, /查词「however」/);
  assert.ok(!eventsCsv.text.includes("PRIVATE DRAFT 9x9"));
  assert.ok(!eventsCsv.text.includes(a.code));
  const usersCsv = await call(env, "/admin/users.csv", { cookie: ac });
  assert.match(usersCsv.text, /我自己/);
  assert.match(usersCsv.text, /四级备考/);

  // Admin cookie cannot be used as student session, admin pages stay read-only.
  r = await call(env, "/lab", {
    method: "POST", cookie: ac, headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ action: "practice", op: "get", rev: 0 }),
  });
  assert.equal(r.status, 401);
  r = await call(env, "/admin/user?id=" + uidA, {
    method: "POST", cookie: ac, headers: { origin: ORIGIN },
  });
  assert.equal(r.status, 404);

  // API backup contains learning data and events, never session or admin hashes.
  const backup = await call(env, "/admin/api/backup", { bearer: ADMIN });
  assert.equal(backup.status, 200);
  const snapshot = JSON.parse(backup.text);
  assert.deepEqual(Object.keys(snapshot).sort(), ["events", "exportedAt", "students", "version"]);
  assert.equal(snapshot.students.length, 2);
  assert.ok(snapshot.events.length >= 12, "backup keeps learning events: " + snapshot.events.length);
  const hashes = env.DB._raw.prepare("SELECT token FROM sessions UNION ALL SELECT token FROM admins").all();
  assert.ok(hashes.length >= 2);
  for (const row of hashes) assert.ok(!backup.text.includes(row.token), "backup never leaks session hashes");
  assert.ok(!JSON.stringify(snapshot.events).includes("PRIVATE DRAFT 9x9"), "event stream never stores drafts");
});
