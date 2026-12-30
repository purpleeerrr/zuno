const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zuno-admin-"));
const PORT = 4296;
const base = "http://127.0.0.1:" + PORT;
const TOKEN = "admin-test-token-for-check";
const env = {
  ...process.env,
  ZUNO_DB: path.join(dir, "trial.db"),
  ZUNO_ORIGIN: base,
  PORT: String(PORT),
  ADMIN_TOKEN: TOKEN,
  LAB_FILE: path.join(dir, "unused.json"),
};
const invite = (label, batch) =>
  JSON.parse(execFileSync(process.execPath, ["invite.js", "add", label, batch], { env, encoding: "utf8" }));
const a = invite("我自己", "第一批");
const b = invite("四级备考", "第一批");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let server;

async function up() {
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(base + "/healthz");
      if (r.status === 200) return;
    } catch {}
    await sleep(100);
  }
  throw Error("server not up");
}
async function postForm(url, body, cookie) {
  const r = await fetch(base + url, {
    method: "POST",
    redirect: "manual",
    headers: {
      origin: base,
      "content-type": "application/x-www-form-urlencoded",
      ...(cookie ? { cookie } : {}),
    },
    body,
  });
  return { r, cookie: r.headers.getSetCookie?.()[0]?.split(";")[0] || null };
}
async function studentLogin(code) {
  const { r, cookie } = await postForm("/login", "code=" + encodeURIComponent(code));
  assert.equal(r.status, 303);
  assert.equal(r.headers.get("location"), "/");
  assert.match(cookie, /^zuno_sid=/);
  return cookie;
}
async function openPage(cookie, pathname) {
  const r = await fetch(base + pathname, { headers: { cookie } });
  assert.equal(r.status, 200);
  const html = await r.text();
  return { html, uid: html.match(/name="zuno-user" content="([^"]+)"/)?.[1] };
}
async function lab(cookie, uid, body) {
  const r = await fetch(base + "/lab", {
    method: "POST",
    headers: {
      origin: base,
      "content-type": "application/json",
      cookie,
      "x-zuno-user": uid,
    },
    body: JSON.stringify(body),
  });
  return { status: r.status, json: await r.json() };
}

(async () => {
  server = spawn(process.execPath, ["server.js"], { env });
  let log = "";
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  try {
    await up();
    const { papers } = await import("../lab.js");
    const { targets } = await import("../scenarios.js");

    const listed = execFileSync(process.execPath, ["invite.js", "list"], { env, encoding: "utf8" });
    assert.match(listed, /我自己/);
    assert.match(listed, /四级备考/);
    assert.ok(!listed.includes(a.code), "list must not print full trial codes");

    // 1. Invalid login attempt is recorded; A logs in and leaves a real usage trace.
    const bad = await postForm("/login", "code=nope-not-a-code");
    assert.equal(bad.r.headers.get("location"), "/login?invalid");
    const cA = await studentLogin(a.code);
    const home = await openPage(cA, "/");
    const uidA = home.uid;
    assert.ok(uidA);
    let res = await lab(cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: 0 });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.ok(res.json.exam?.parts?.length, "pretest started");
    let rev = res.json.rev;
    const keys = res.json.exam.parts.flatMap((part) => {
      const paper = papers.find((p) => p.txt === part.txt);
      assert.ok(paper, "exam paper can be matched for key lookup");
      return paper.qs.map((q) => q.key);
    });
    assert.equal(keys.length, 10);
    for (let k = 0; k < 10; k++) {
      const mark = await lab(cA, uidA, { action: "sprint", op: "mark", k, value: (keys[k] + 1) % 4, rev });
      assert.equal(mark.status, 200, JSON.stringify(mark.json));
      rev = mark.json.rev;
    }
    res = await lab(cA, uidA, { action: "sprint", op: "submit", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.pre, 0, "all-wrong pretest scores 0");
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "grow", op: "start", value: 5, rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    const shown = res.json.task;
    const target = targets.find((x) => x.name === shown.name);
    const scene = target?.scenes.find((x) => x.q === shown.q);
    assert.ok(scene, "grow task maps back to its scenario");
    res = await lab(cA, uidA, { action: "grow", op: "answer", value: 1 - scene.key, rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    assert.equal(res.json.task.help, 1, "wrong first answer moves to hint level 1");
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "grow", op: "hint", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "grow", op: "pause", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "practice", op: "dictionary", word: "afford", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "practice", op: "open", kind: "translate", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    const taskId = res.json.task?.taskId;
    assert.ok(taskId);
    res = await lab(cA, uidA, { action: "practice", op: "grade", id: taskId, draft: "PRIVATE DRAFT 9x9 do not store", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    // A blocked action is recorded without breaking the response.
    res = await lab(cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: rev + 5 });
    assert.equal(res.status, 400);
    assert.match(res.json.error, /刷新/);
    const out = await postForm("/logout", "", cA);
    assert.equal(out.r.status, 303);

    // 2. B gets a separate account and a separate history; cross-read is refused.
    const cB = await studentLogin(b.code);
    const words = await openPage(cB, "/words.html");
    const uidB = words.uid;
    assert.notEqual(uidA, uidB);
    const cross = await fetch(base + "/lab", {
      method: "POST",
      headers: { origin: base, "content-type": "application/json", cookie: cB, "x-zuno-user": uidA },
      body: JSON.stringify({ action: "practice", op: "get", rev: 0 }),
    });
    assert.equal(cross.status, 400);

    // 3. Admin gate: no cookie / student cookie / wrong token all fail.
    let r = await fetch(base + "/admin", { redirect: "manual" });
    assert.equal(r.status, 303);
    assert.equal(r.headers.get("location"), "/admin/login");
    r = await fetch(base + "/admin", { redirect: "manual", headers: { cookie: cB } });
    assert.equal(r.status, 303);
    r = await fetch(base + "/admin/login");
    assert.equal(r.status, 200);
    assert.match(await r.text(), /管理口令/);
    const badAdmin = await postForm("/admin/login", "token=wrong-token");
    assert.equal(badAdmin.r.headers.get("location"), "/admin/login?invalid");
    const al = await postForm("/admin/login", "token=" + TOKEN);
    assert.equal(al.r.status, 303);
    assert.equal(al.r.headers.get("location"), "/admin");
    assert.match(al.cookie, /^zuno_admin=/);
    const ac = al.cookie;

    r = await fetch(base + "/admin", { headers: { cookie: ac } });
    assert.equal(r.status, 200);
    const list = await r.text();
    assert.match(list, /我自己/);
    assert.match(list, /四级备考/);
    assert.ok(list.includes("…" + a.tail), "list shows code tail");
    assert.ok(!list.includes(a.code), "list never shows the full code");
    assert.match(list, /阅读练习暂停/);
    assert.match(list, /刚进入/);
    assert.match(list, /每 30 秒刷新/);

    r = await fetch(base + "/admin/user?id=" + uidA, { headers: { cookie: ac } });
    assert.equal(r.status, 200);
    const userHtml = await r.text();
    for (const text of [
      "打开首页 · 阅读测练",
      "限时测验开始 · 15 分钟",
      "交卷 · 0/10",
      "开始阅读练习 · 5 分钟",
      "阅读练「",
      "看线索",
      "暂停阅读练习",
      "查词「afford」",
      "打开全科练习 · 翻译",
      "提交 翻译",
      "操作未完成",
      "退出登录",
    ])
      assert.ok(userHtml.includes(text), "timeline should include: " + text);
    assert.ok(!userHtml.includes("PRIVATE DRAFT 9x9"), "draft text must never reach the admin page");
    assert.ok(!userHtml.includes(a.code), "full code must never reach the admin page");
    assert.ok(!userHtml.includes("试用码无效的登录尝试"), "login_fail has no user, so it must not appear on A's timeline");
    assert.match(userHtml, /导出时间线 CSV/);
    const userB = await fetch(base + "/admin/user?id=" + uidB, { headers: { cookie: ac } }).then((x) => x.text());
    assert.match(userB, /打开词表/);
    assert.ok(!userB.includes("查词「afford」"));
    assert.ok(!userB.includes("限时测验开始"));

    r = await fetch(base + "/admin/events.csv?id=" + uidA, { headers: { cookie: ac } });
    assert.equal(r.status, 200);
    const rawCsv = Buffer.from(await r.arrayBuffer());
    assert.deepEqual([...rawCsv.subarray(0, 3)], [0xef, 0xbb, 0xbf], "CSV starts with BOM");
    const csv = rawCsv.toString("utf8");
    assert.match(csv, /查词「afford」/);
    assert.ok(!csv.includes("PRIVATE DRAFT 9x9"));
    assert.ok(!csv.includes(a.code));
    r = await fetch(base + "/admin/users.csv", { headers: { cookie: ac } });
    const usersCsv = await r.text();
    assert.match(usersCsv, /我自己/);
    assert.match(usersCsv, /四级备考/);

    // 4. Admin session is separate from student session and read-only.
    r = await fetch(base + "/lab", {
      method: "POST",
      headers: { origin: base, "content-type": "application/json", cookie: ac },
      body: JSON.stringify({ action: "practice", op: "get", rev: 0 }),
    });
    assert.equal(r.status, 401);
    r = await fetch(base + "/admin/user?id=" + uidA, {
      method: "POST",
      redirect: "manual",
      headers: { cookie: ac, origin: base },
    });
    assert.equal(r.status, 404);
    const afterWrite = await fetch(base + "/admin", { headers: { cookie: ac } }).then((x) => x.text());
    assert.match(afterWrite, /阅读练习暂停/);
    const lo = await postForm("/admin/logout", "", ac);
    assert.equal(lo.r.status, 303);
    r = await fetch(base + "/admin", { redirect: "manual", headers: { cookie: ac } });
    assert.equal(r.status, 303);

    // 5. Backup strips both session kinds but keeps learning data and events.
    const bfile = path.join(dir, "backup.db");
    execFileSync(process.execPath, ["backup.js", bfile], { env });
    const raw = new DatabaseSync(bfile);
    assert.equal(raw.prepare("SELECT COUNT(*) n FROM sessions").get().n, 0);
    assert.equal(raw.prepare("SELECT COUNT(*) n FROM admins").get().n, 0);
    assert.equal(raw.prepare("SELECT COUNT(*) n FROM students").get().n, 2);
    assert.ok(raw.prepare("SELECT COUNT(*) n FROM events").get().n >= 15);
    raw.close();
    assert.ok(!fs.existsSync(env.LAB_FILE), "shared mode never falls back to LAB_FILE");

    console.log("PASS admin: labels/tails, per-user events, isolation, read-only gate, CSV, backup");
  } catch (e) {
    console.error(log);
    throw e;
  } finally {
    server?.kill();
  }
})();
