const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawn } = require("node:child_process");
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");

const ROOT = path.resolve(__dirname, "..");
const WORKER = path.join(ROOT, "release", "Zuno-worker");
const OUT = path.join(ROOT, "research", "feedback");
const PORT = Number(process.env.ZUNO_CF_PORT || 4291);
const base = "http://127.0.0.1:" + PORT;
const TOKEN = "admin-test-token-for-cloudflare-check";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "zuno-cf-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let child, logs = "";

const wrangler = path.join(ROOT, "node_modules", ".bin", "wrangler");
if (!fs.existsSync(wrangler)) throw Error("先运行 npm install");
if (!fs.existsSync(path.join(WORKER, "worker.js")))
  throw Error("先运行 npm run worker:build 生成 release/Zuno-worker");

async function up() {
  for (let i = 0; i < 120; i++) {
    try {
      const r = await fetch(base + "/healthz");
      if (r.status === 200) return;
    } catch {}
    await sleep(500);
  }
  throw Error("wrangler dev 未就绪\n" + logs.slice(-1200));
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
  assert.equal(r.status, 200, pathname);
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
const cli = (args, extraEnv = {}) =>
  execFileSync(process.execPath, args, {
    cwd: WORKER,
    env: { ...process.env, ZUNO_ORIGIN: base, ADMIN_TOKEN: TOKEN, ...extraEnv },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });

(async () => {
  child = spawn(
    wrangler,
    [
      "dev", "--ip", "127.0.0.1", "--port", String(PORT),
      "--persist-to", path.join(dir, "state"),
      "--var", "ZUNO_ORIGIN:" + base,
      "--var", "ADMIN_TOKEN:" + TOKEN,
    ],
    {
      cwd: WORKER,
      env: { ...process.env, CI: "1", WRANGLER_SEND_METRICS: "false" },
      detached: true,
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  child.stdout.on("data", (d) => (logs += d));
  child.stderr.on("data", (d) => (logs += d));
  const stop = () => {
    try {
      process.kill(-child.pid, "SIGTERM");
    } catch {}
  };
  try {
    await up();
    const a = JSON.parse(cli(["invite.js", "add", "我自己", "第一批"]).trim());
    const b = JSON.parse(cli(["invite.js", "add", "四级备考", "第一批"]).trim());
    assert.equal(a.tail, a.code.slice(-4));
    const listed = cli(["invite.js", "list"]);
    assert.match(listed, /我自己/);
    assert.match(listed, /四级备考/);
    assert.ok(!listed.includes(a.code), "list must not print full codes");

    const { papers } = await import("../release/Zuno-worker/lab.js");
    const { targets } = await import("../release/Zuno-worker/scenarios.js");

    const freshPapers=papers.filter(p=>!p.legacy)
    assert.equal(freshPapers.length,8)
    assert.equal(new Set(freshPapers.flatMap(p=>p.qs.map(q=>q.q))).size,40)
    // invalid login is logged
    const bad = await postForm("/login", "code=nope-not-a-code");
    assert.equal(bad.r.headers.get("location"), "/login?invalid");

    // A: full learning trace
    const cA = await studentLogin(a.code);
    const home = await openPage(cA, "/");
    const uidA = home.uid;
    assert.ok(uidA);
    assert.match(home.html, /<script src="\/session\.js"><\/script>/);
    const probe=await lab(cA,uidA,{action:"grow",op:"explore",rev:0})
    assert.ok(probe.json.explore?.q)
    const picked=await lab(cA,uidA,{action:"grow",op:"respond",value:3,rev:probe.json.rev})
    assert.equal(picked.json.panel.adaptive.count,1)
    let res = await lab(cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: picked.json.rev });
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
    assert.ok(res.json.panel.pilot.available);
    res=await lab(cA,uidA,{action:"grow",op:"joinPair",rev:res.json.rev})
    assert.equal(res.json.pilot.phase,"wait")
    res=await lab(cA,uidA,{action:"grow",op:"pairView",rev:res.json.rev})
    assert.equal(res.json.pilot.phase,"wait")
    assert.equal(res.json.pilot.rounds,undefined)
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
    assert.equal(res.json.task.help, 1);
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "grow", op: "hint", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "grow", op: "pause", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "practice", op: "dictionary", word: "however", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "practice", op: "open", kind: "translate", rev });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    const taskId = res.json.task?.taskId;
    assert.ok(taskId, "translate task opens");
    res = await lab(cA, uidA, {
      action: "practice", op: "grade", id: taskId, draft: "PRIVATE DRAFT 9x9 do not store", rev,
    });
    assert.equal(res.status, 200, JSON.stringify(res.json));
    rev = res.json.rev;
    res = await lab(cA, uidA, { action: "sprint", op: "start", minutes: 15, rev: rev + 5 });
    assert.equal(res.status, 400);
    assert.match(res.json.error, /刷新/);
    const out = await postForm("/logout", "", cA);
    assert.equal(out.r.status, 303);

    // B: separate account and history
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

    // admin gate and content
    let r = await fetch(base + "/admin", { redirect: "manual" });
    assert.equal(r.status, 303);
    assert.equal(r.headers.get("location"), "/admin/login");
    r = await fetch(base + "/admin", { redirect: "manual", headers: { cookie: cB } });
    assert.equal(r.status, 303);
    const badAdmin = await postForm("/admin/login", "token=wrong-token");
    assert.equal(badAdmin.r.headers.get("location"), "/admin/login?invalid");
    const al = await postForm("/admin/login", "token=" + TOKEN);
    assert.equal(al.r.status, 303);
    assert.equal(al.r.headers.get("location"), "/admin");
    const ac = al.cookie;
    r = await fetch(base + "/admin", { headers: { cookie: ac } });
    assert.equal(r.status, 200);
    const list = await r.text();
    assert.match(list, /我自己/);
    assert.match(list, /四级备考/);
    assert.ok(list.includes("…" + a.tail));
    assert.ok(!list.includes(a.code));
    assert.match(list, /阅读练习暂停/);
    assert.match(list, /刚进入/);
    r = await fetch(base + "/admin/user?id=" + uidA, { headers: { cookie: ac } });
    const userHtml = await r.text();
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
      "退出登录",
    ])
      assert.ok(userHtml.includes(text), "timeline should include: " + text);
    assert.ok(!userHtml.includes("PRIVATE DRAFT 9x9"));
    assert.ok(!userHtml.includes(a.code));
    const userB = await fetch(base + "/admin/user?id=" + uidB, { headers: { cookie: ac } }).then((x) => x.text());
    assert.match(userB, /打开词表/);
    assert.ok(!userB.includes("查词「however」"));
    const csvRes = await fetch(base + "/admin/events.csv?id=" + uidA, { headers: { cookie: ac } });
    const rawCsv = Buffer.from(await csvRes.arrayBuffer());
    assert.deepEqual([...rawCsv.subarray(0, 3)], [0xef, 0xbb, 0xbf], "CSV starts with BOM");
    const csv = rawCsv.toString("utf8");
    assert.match(csv, /查词「however」/);
    assert.ok(!csv.includes("PRIVATE DRAFT 9x9"));
    const usersCsv = await fetch(base + "/admin/users.csv", { headers: { cookie: ac } }).then((x) => x.text());
    assert.match(usersCsv, /我自己/);
    // admin cookie rejected as student, admin read-only
    r = await fetch(base + "/lab", {
      method: "POST",
      headers: { origin: base, "content-type": "application/json", cookie: ac },
      body: JSON.stringify({ action: "practice", op: "get", rev: 0 }),
    });
    assert.equal(r.status, 401);
    r = await fetch(base + "/admin/user?id=" + uidA, { method: "POST", redirect: "manual", headers: { cookie: ac, origin: base } });
    assert.equal(r.status, 404);
    const lo = await postForm("/admin/logout", "", ac);
    assert.equal(lo.r.status, 303);

    // backup CLI (no sessions) and delete CLI
    const bfile = path.join(dir, "backup.json");
    const backupMsg = cli(["backup.js", bfile]);
    assert.match(backupMsg, /2 位试用者/);
    const backup = JSON.parse(fs.readFileSync(bfile, "utf8"));
    assert.deepEqual(Object.keys(backup).sort(), ["events", "exportedAt", "students", "version"]);
    assert.equal(backup.students.length, 2);
    assert.ok(backup.events.length >= 12);
    assert.ok(!JSON.stringify(backup.events).includes("PRIVATE DRAFT 9x9"));
    assert.ok(!JSON.stringify(backup).includes(a.code));
    assert.throws(() => cli(["backup.js", bfile]), /需要未使用的备份路径/, "backup refuses to overwrite");

    assert.equal(cli(["invite.js", "delete", b.id]).trim(), "已删除");
    const list2 = cli(["invite.js", "list"]);
    assert.ok(!list2.includes("四级备考"));
    const badAgain = await postForm("/login", "code=" + encodeURIComponent(b.code));
    assert.equal(badAgain.r.headers.get("location"), "/login?invalid");

    // Browser smoke: student login and admin pages
    const browser = await chromium.launch({ channel: "chrome" });
    const errors = [];
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
      await page.goto(base + "/");
      await page.waitForURL("**/login");
      await page.screenshot({ path: path.join(OUT, "cloudflare-login.png"), fullPage: true });
      await page.fill("#code", a.code);
      await page.click("button.primary");
      await page.waitForSelector(".zpanel");
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(OUT, "cloudflare-home.png"), fullPage: true });
      await page.goto(base + "/grow.html");
      await page.waitForSelector(".zstudy");
      await page.waitForTimeout(300);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.screenshot({ path: path.join(OUT, "cloudflare-grow-mobile.png"), fullPage: true });
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(base + "/admin/login");
      await page.fill("#token", TOKEN);
      await page.click("button[type=submit]");
      await page.waitForSelector(".atable");
      await page.screenshot({ path: path.join(OUT, "cloudflare-admin-list.png"), fullPage: true });
      await page.locator(".who").first().click();
      await page.waitForSelector(".timeline");
      await page.screenshot({ path: path.join(OUT, "cloudflare-admin-user.png"), fullPage: true });
      assert.ok((await page.locator(".timeline").innerText()).includes("查词「however」"));
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(200);
      await page.screenshot({ path: path.join(OUT, "cloudflare-admin-user-mobile.png"), fullPage: true });
    } finally {
      await browser.close();
    }
    assert.deepEqual(errors, [], "browser console/page errors: " + errors.join(" | "));
    console.log("PASS cloudflare: D1 worker + static assets, CLI invite/list/delete/backup, admin/CSV/isolation, browser smoke");
  } catch (e) {
    console.error(logs.slice(-1200));
    throw e;
  } finally {
    stop();
    await sleep(300);
  }
})();
