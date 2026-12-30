const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("fs");
const dir = fs.mkdtempSync(require("os").tmpdir() + "/chapter-");
const server = require("child_process").spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: 4389,
    LAB_FILE: dir + "/study.json",
    STATE_FILE: dir + "/old.json",
  },
});
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const width of [360, 1280]) {
      const p = await browser.newPage({ viewport: { width, height: 800 } });
      p.setDefaultTimeout(3000);
      p.on("pageerror", console.error);
      await p.goto("http://127.0.0.1:4389/");
      await p.locator('[href="/chapters.html"]').first().click();
      const click = (a) => p.locator('[data-act="' + a + '"]').click();
      const check = (t) => p.getByText(t, { exact: false }).first().waitFor();
      await check("同章对照");
      assert.equal(
        await p.locator("body").evaluate((el) => getComputedStyle(el).maxWidth),
        "940px",
      );
      await click(width === 360 ? "pair" : "cross");
      for (const n of width === 360 ? [0, 5] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
        await click("s" + [2, 5, 9, 16, 22, 6, 10, 14, 15, 21][n]);
        await click(
          "a" + (width === 360 ? 0 : [3, 0, 3, 2, 1, 0, 1, 2, 0, 3][n]),
        );
        await click(width === 360 && n === 5 ? "guess" : "sure");
        if (width === 1280 && n !== 6)
          await click("trap" + [2, 2, 2, 3, 0, 3, null, 0, 1, 2][n]);
        await check("参考 " + "DADCBABCAD"[n]);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await click("next");
      }
      await p.reload();
      if (width === 360) await p.locator(".chapter summary").first().click();
      await check(width === 360 ? "猜对待验" : "均独立答对");
      if (width === 360) {
        await check("答错");
        await click("full");
        await click("hint");
        await click("a0");
        await click("sure");
        await check("提示后答对");
      }
      console.log(width, "ok");
    }
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => {
  server.kill();
  console.error(e);
  process.exitCode = 1;
});
