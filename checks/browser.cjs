const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const file =
  fs.mkdtempSync(require("node:os").tmpdir() + "/ya-records-") + "/study.json";
const seed = JSON.parse(
  fs.readFileSync("private/backups/before-zpd-20261223-234911/study.json"),
);
fs.writeFileSync(file, JSON.stringify(seed));
const url = "http://127.0.0.1:4191";
const server = require("node:child_process").spawn(
  process.execPath,
  ["server.js"],
  { env: { ...process.env, PORT: 4191, LAB_FILE: file } },
);
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 375, height: 810 } });
    p.setDefaultTimeout(4000);
    const read = () => JSON.parse(fs.readFileSync(file));
    for (const path of ["/week.html", "/classic.html", "/decision.html"]) {
      await p.goto(url + path);
      await p.waitForSelector(".zpanel");
      assert.equal(p.url(), url + "/");
      assert.ok(!/七天实验|探索方向/.test(await p.innerText("body")));
    }
    await p.click("[data-area=records]");
    await p.waitForSelector(".entry-row");
    let accept = false;
    p.on("dialog", (d) => (accept ? d.accept() : d.dismiss()));
    const orig = read();
    await p.click("[data-do='withdraw:legacy']");
    assert.deepEqual(read(), orig);
    accept = true;
    for (const key of ["legacy", "steps"]) {
      await p.click("[data-do='withdraw:" + key + "']");
      await p.waitForSelector("[data-do='restore:0']");
      if (key === "legacy") assert.equal(read().events.length, 0);
      else assert.equal(read().sprint.steps[0].n, 0);
      assert.deepEqual(read().practice, orig.practice);
      await p.reload();
      await p.click("[data-do='restore:0']");
      await p.waitForSelector("[data-do='withdraw:" + key + "']");
      assert.deepEqual(read().sprint, orig.sprint);
      assert.deepEqual(read().used, orig.used);
      assert.deepEqual(read().events, orig.events);
      assert.deepEqual(read().runs, orig.runs);
    }
    console.log("PASS retired routes, cancel, withdraw, reload and restore");
  } finally {
    await b.close();
    server.kill();
  }
})();
