const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright"),
  assert = require("node:assert/strict");
const state =
  fs.mkdtempSync(require("node:os").tmpdir() + "/zpd-copy-") + "/study.json";
const from = "private/backups/before-zpd-20261223-234911/study.json";
fs.copyFileSync(from, state);
const server = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, LAB_FILE: state, PORT: 4238 },
});
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 840 } });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const url = "http://127.0.0.1:4238";
    await p.goto(url + "/review.html");
    await p.waitForSelector(".zpanel");
    assert.equal((await p.locator(".zs4").count()) >= 10, true);
    await p.click('[data-do="resume:word"]');
    await p.waitForSelector("#q1");
    await p.click("[data-do=pause]");
    await p.waitForSelector(".zpanel");
    const initial = JSON.parse(fs.readFileSync(from));
    assert.deepEqual(
      JSON.parse(fs.readFileSync(state)).practice.paused.word.words,
      initial.practice.task.words,
    );
    await p.goto(url + "/");
    await p.waitForSelector(".zpanel");
    const copy = JSON.parse(fs.readFileSync(state));
    assert.deepEqual(initial.sprint.steps, copy.sprint.steps);
    assert.deepEqual(initial.events, copy.events);
    assert.deepEqual(initial.runs, copy.runs);
    for (const w of [320, 375, 390, 768, 1440]) {
      await p.setViewportSize({ width: w, height: 840 });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        w + "px",
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      "PASS saved word set, 3 prior steps, history & both home screens, no horizontal overflow",
    );
  } finally {
    server.kill();
    await b.close();
  }
})();
