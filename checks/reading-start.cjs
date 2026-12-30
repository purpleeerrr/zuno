const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/zuno-first-");
const server = require("node:child_process").spawn(
  process.execPath,
  ["server.js"],
  {
    env: {
      ...process.env,
      PORT: 4387,
      LAB_FILE: dir + "/lab.json",
      STATE_FILE: dir + "/old.json",
    },
  },
);
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 790 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("dialog", (d) => d.accept());
    p.setDefaultTimeout(4500);
    const cmd = (k) => p.locator('[data-c="' + k + '"]').click();
    const q = (k) => p.locator('[data-act="' + k + '"]').click();
    const check = async (s, name) => {
      await p.waitForSelector(s);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      await p.screenshot({ path: "/tmp/zuno-start-" + name + ".png" });
    };
    await p.goto("http://127.0.0.1:4387");
    await check("#schedule","home")
    await p.click("#begin-plan")
    await p.waitForSelector(".zline")
    await p.locator('[data-op=respond][data-value="4"]').click()
    await p.click('a[href="/"]')
    await p.waitForSelector("#schedule")
    await p.click("#tour");
    const step = (n) =>
      p.waitForFunction(
        (n) =>
          document
            .querySelector("#zt-step")
            ?.textContent.endsWith("· " + n + " / 10"),
        n,
      );
    await p.click(".fast-track summary");
    await p.click(".zt-continue");
    await step(2);
    await p.click(".zt-prev");
    await step(1);
    await p.waitForSelector(".fast-track:not([open])");
    const targets = [
      ".fast-track summary",
      ".fast-track .choice button:not(.on)",
      ".brief.rules summary",
      "nav [data-area=review]",
      ".word-course",
      "nav [data-area=records]",
      ".report-heading a[href='#plan']",
      "nav [data-area=source]",
      "nav [data-area=home]",
    ];
    for (const [i, target] of targets.entries()) {
      await p.click(target);
      await p.click(".zt-continue");
      await step(i + 2);
    }
    assert.match(await p.innerText("#zt-title"),/开始第一步/)
    await p.click('#begin-plan')
    await p.waitForSelector('.zline')
    await p.locator('a[href="/"]').first().click()
    await p.click('.fast-track summary')
    assert.equal(await p.locator("#timer").count(),0)
    assert.equal(JSON.parse(fs.readFileSync(dir+"/lab.json")).used.length,0)
    await cmd("start");
    await check("#timer", "exam");
    const s = JSON.parse(fs.readFileSync(dir + "/lab.json"));
    const { papers } = await import("../lab.js");
    const questions = s.sprint.exam.ids.flatMap(
      (id) => papers.find((x) => x.id === id).qs,
    );
    for (let i = 0; i < 10; i++) {
      if (i === 5) await p.getByText("下一篇 →").click();
      if (i === 8) continue;
      const v = (questions[i].key + Number([0, 2, 6].includes(i))) % 4;
      await cmd("mark:" + i + ":" + v);
      await p.waitForSelector('[data-c="flag:' + i + '"]');
      if (i === 3) {
        await cmd("flag:3");
        await p.getByText("已标没把握").waitFor();
      }
    }
    await cmd("submit");
    await check(".next-study", "report");
    await p.click("#tour");
    await p.click(".mastery-info summary");
    await p.click(".zt-continue");
    await p.click(".zpanel [data-evidence=all]");
    await p.waitForSelector(".zevidence[open]");
    await p.click(".zevidence .zclose");
    assert.match(
      await p.innerText(".reading-plan"),
      /答错 3\s*未答 1\s*没把握 1/,
    );
    await p.click(".reading-plan summary");
    await check(".finding", "results");
    await p.click(".next-study a");
    for (let n = 0; n < 2; n++) {
      await p.waitForSelector('[data-act="skip"]');
      await q("skip");
      await check('[data-act="next"]', "guided" + n);
      await q("next");
    }
    await check(".return-plan", "summary");
    await p.click(".return-plan");
    await check(".goGrow", "next");
    assert.equal(await p.locator(".next-study").count(), 0);
    assert.match(await p.innerText(".reading-plan"), /第 3 章已完成/);
    await p.click(".goGrow");
    await check(".zopt", "practice");
    assert.deepEqual(errors, []);
    console.log(
      "PASS short check, pause, follow-up, timed test, flagged answer, skipped item, report, chapter and short practice",
    );
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((e) => {
  server.kill();
  console.error(e);
  process.exitCode = 1;
});
