const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
const file =
  fs.mkdtempSync(require("node:os").tmpdir() + "/ya-word-") + "/study.json";
fs.copyFileSync("private/backups/before-zpd-20261223-234911/study.json", file);
const old = JSON.parse(fs.readFileSync(file)).practice.task;
const server = require("node:child_process").spawn(
  process.execPath,
  ["server.js"],
  { env: { ...process.env, PORT: 4267, LAB_FILE: file } },
);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    p.setDefaultTimeout(4000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (cmd) => p.click('[data-do="' + cmd + '"]');
    const shot = async (tag) => {
      await p.screenshot({ path: "/tmp/ya-" + tag + ".png" });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    };
    await p.goto("http://127.0.0.1:4267/");
    await p.click("[data-area=review]");
    await p.waitForSelector(".courses");
    await shot("home");
    await click("section:word");
    await p.waitForSelector(".lesson-row");
    await shot("word");
    await click("core");
    await p.waitForSelector("#q1");
    assert.equal(await p.locator("nav").isVisible(), false);
    assert.equal(await p.innerText("#q1 h3"), "however");
    await shot("card");
    await click("hint:1");
    await p.waitForFunction(
      () => document.querySelectorAll(".answers .opt").length === 2,
    );
    await click("hint:1");
    await p.waitForSelector(".word-model");
    await shot("hint");
    await p.goBack();
    await p.waitForSelector(".lesson-row");
    await click("resume:word/core");
    await p.waitForSelector(".word-model");
    await click("pause");
    await p.waitForSelector(".courses");
    assert.deepEqual(
      JSON.parse(fs.readFileSync(file)).practice.paused.word,
      old,
    );
    await p.click("[data-area=records]");
    await p.waitForSelector(".entry-row");
    assert.equal(
      await p.getAttribute("nav [aria-current]", "data-area"),
      "records",
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS mobile navigation, original word set, scaffolds, back and resume",
    );
  } finally {
    await browser.close();
    server.kill();
  }
})();
