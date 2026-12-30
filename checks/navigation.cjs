const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/nav-");
const server = require("node:child_process").spawn(
  process.execPath,
  ["server.js"],
  {
    env: {
      ...process.env,
      PORT: 4281,
      LAB_FILE: dir + "/study.json",
      STATE_FILE: dir + "/old.json",
    },
  },
);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    const base = "http://127.0.0.1:4281";
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const slots = async () =>
      p.locator(".brand, nav a, #lookup").evaluateAll((nodes) =>
        nodes.map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y, width, height];
        }),
      );
    for (const width of [320, 390, 740, 768, 1024, 1440]) {
      await p.setViewportSize({ width, height: 720 });
      await p.goto(base);
      await p.waitForSelector(".start-guide");
      if (width === 320 || width === 390)
        await p.screenshot({ path: "/tmp/nav-" + width + ".png" });
      const expected = await slots();
      assert.equal(expected.length, 6);
      if (width <= 740) {
        const bounds = await p.locator("header nav").boundingBox();
        assert.equal(bounds.y + bounds.height, 720);
        assert.ok(bounds.height >= 60);
      }
      for (const target of ["#begin-plan", "#schedule [name=time]", "#dates li:first-child"]) {
        const box = await p.locator(target).boundingBox();
        assert.ok(
          box && box.y + box.height <= (width <= 740 ? 660 : 720),
          target,
        );
      }
      assert.equal(await p.locator("[data-c=start]").isVisible(), false);
      await p.click(".fast-track summary");
      await p.waitForSelector("[data-c=start]");
      await p.click(".fast-track summary");
      for (const url of [
        "/review.html",
        "/#source",
        "/words.html",
        "/review.html#records",
        "/",
      ]) {
        await p.goto(base + url);
        await p.waitForSelector("main > *");
        assert.deepEqual(await slots(), expected, width + " " + url);
        assert.ok(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          width + " " + url,
        );
      }
    }
    await p.click("[data-area=source]");
    await p.waitForSelector("#word");
    await p.goBack();
    await p.waitForSelector(".start-guide");
    await p.goForward();
    await p.waitForSelector("#word");
    await p.click("#lookup");
    await p.fill("#word", "afford");
    await p.press("#word", "Enter");
    await p.waitForSelector("#entry h2");
    await p.click(".brand");
    await p.waitForSelector(".start-guide");
    assert.deepEqual(errors, []);
    console.log("PASS navigation geometry, launch, history and lookup");
  } finally {
    await browser.close();
    server.kill();
  }
})();
