const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  { spawn } = require("node:child_process");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "reading-")),
  file = path.join(dir, "state.json");
fs.writeFileSync(
  file,
  JSON.stringify({
    rev: 0,
    events: [{ i: 0, j: 0, answer: "比较价格", ok: false }],
    runs: [],
    used: [],
  }),
);
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, LAB_FILE: file, PORT: 4194 },
});
(async () => {
  server.stderr.pipe(process.stderr);
  await new Promise((resolve, reject) => {
    server.stdout.once("data", resolve);
    server.on("exit", () => reject(Error("server failed")));
  });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 1360, height: 900 } });
    const errors = [];
    p.on("pageerror", (x) => errors.push(x));
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(3500);
    await p.goto("http://127.0.0.1:4194/");
    const click = (x) =>
      p
        .locator('[data-c="' + x + '"]')
        .first()
        .click();
    const assert = require("node:assert/strict");
    const state = () => JSON.parse(fs.readFileSync(file)).sprint;
    const shot = async (name) => {
      await p.screenshot({ path: "/tmp/" + name + ".png", fullPage: true });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflows",
      );
    };
    const wait = (s) => p.waitForSelector(s);
    await wait(".land");
    await shot("home-wide");
    await p.setViewportSize({ width: 390, height: 844 });
    await shot("home-mobile");
    await p.click(".fast-track summary");
    await click("limit:20");
    await click("start");
    await wait("#timer");
    await shot("exam-mobile");
    await click("mark:0:1");
    await wait(".chosen");
    const ids = state().exam.ids;
    const end = state().exam.end;
    await click("away");
    await wait(".exam-away");
    await click("rejoin");
    await wait(".chosen");
    assert.equal(state().exam.end, end);
    await p.reload();
    await wait(".chosen");
    assert.equal(state().exam.end, end);
    await click("part:1");
    await click("submit");
    await wait(".drill");
    if (!(await p.locator(".drill[open]").count()))
      await p.locator(".drill summary").click();
    await wait(".timepick");
    assert.equal(state().pair.minutes, 20);
    await shot("pre-mobile");
    await click("leave");
    await wait("#toast");
    await p.goto("about:blank");
    await p.goto("http://127.0.0.1:4194/");
    await wait(".drill");
    if (!(await p.locator(".drill[open]").count()))
      await p.locator(".drill summary").click();
    await wait(".timepick");
    await p.fill("#custom", "7");
    await click("begin");
    await wait(".path");
    assert.equal(state().session.left, 420000);
    await shot("exercise-mobile");
    await click("pick:2");
    await wait(".response");
    await click("pause");
    await wait(".timepick");
    const left = state().session.left;
    await p.reload();
    await click("resume");
    await wait(".response");
    assert.equal(state().session.left, left);
    await click("lookup");
    await wait("#entry h2,#entry p");
    await click("close");
    await click("advance");
    await wait(".opt");
    await click("pick:" + (1 - (state().active % 2)));
    await wait('[data-c="repair:0"]');
    await shot("remedy");
    await click("repair:0");
    await wait(".response");
    await shot("feedback");
    await click("advance");
    await wait(".opt");
    const first = state().active;
    for (let n = 2; n < 4; n++) {
      await click("pick:" + ((first * 3 + n + 1) % 4));
      await wait(".response");
      await click("advance");
      await wait(".opt");
    }
    assert.equal(state().active, state().pair.route[1].i);
    await click("pause");
    await wait(".timepick");
    await shot("pause-mobile");
    await p.setViewportSize({ width: 1280, height: 900 });
    await shot("dashboard-wide");
    await click("start");
    await wait("#timer");
    const exam = state().exam;
    assert.equal(exam.end - exam.start, 1200000);
    assert.ok(exam.ids.every((i) => !ids.includes(i)));
    await click("part:1");
    await click("submit");
    await wait(".scores");
    await shot("score-wide");
    await click("review");
    await wait(".readback");
    await click("sentence:0");
    await wait("#bridge h3");
    await click("source");
    await wait("#word");
    await p.fill("#word", "afford");
    await p.press("#word", "Enter");
    await wait("#entry h2");
    if (errors.length) throw errors[0];
    console.log(
      "Chrome passed · desktop/mobile, reload, 20 min pair, custom training, resume, lookup, repair, automatic next group, retest, score, review",
    );
  } finally {
    await browser.close();
  }
})().finally(() => server.kill());
