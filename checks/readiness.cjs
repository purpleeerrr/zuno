const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  { spawn } = require("node:child_process");
const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/zuno-records-"),
  file = dir + "/lab.json";
(async () => {
  const { fresh, papers } = await import("../lab.js"),
    { sprint } = await import("../sprint.js");
  const lab = fresh();
  const when = Date.now() - 15 * 864e5;
  sprint(lab, { op: "start", minutes: 15 }, when);
  const exam = lab.sprint.exam;
  exam.ids
    .flatMap((id) => papers.find((p) => p.id === id).qs)
    .forEach((q, i) => (exam.answers[i] = i < 6 ? q.key : (q.key + 1) % 4));
  sprint(lab, { op: "submit" }, when + 600000);
  fs.writeFileSync(file, JSON.stringify(lab));
  fs.mkdirSync("/tmp/zuno49", { recursive: true });
  const server = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      PORT: 4352,
      LAB_FILE: file,
      STATE_FILE: dir + "/old.json",
    },
  });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(5000);
    const check = async (label) => {
      await p.waitForSelector("main h1");
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      if (
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        )
      ) {
        console.log(
          await p.evaluate(() =>
            [...document.querySelectorAll("*")]
              .filter((e) => e.getBoundingClientRect().right > innerWidth + 1)
              .map((e) => [
                e.tagName,
                e.className,
                e.getBoundingClientRect().right,
              ])
              .slice(0, 12),
          ),
        );
      }
      await p.screenshot({ path: "/tmp/zuno49/" + label + ".png" });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        label,
      );
    };
    await p.goto("http://127.0.0.1:4352/review.html#plan");
    await p.locator(".plan-head a").click();
    await p.waitForSelector(".verdict");
    assert.match(await p.innerText(".verdict"), /首测/);
    assert.match(await p.innerText(".mastery"), /10 项未测/);
    assert.equal(await p.locator(".weekly").getAttribute("open"), null);
    assert.equal(
      await p.locator(".totals progress").first().getAttribute("value"),
      "10",
    );
    assert.equal(
      await p.locator(".totals progress").first().getAttribute("max"),
      "1530",
    );
    assert.doesNotMatch(
      await p.innerText(".report-view"),
      /6\/10|练稳定|当前水平/,
    );
    await p.click(".full-breakdown summary");
    assert.match(await p.innerText(".full-breakdown"), /10 \/ 310 题/);
    await p.click(".full-breakdown summary");
    await p.click(".weekly summary");
    assert.match(await p.innerText(".weekly"), /仔细阅读 0\//);
    await p.click(".weekly summary");
    await p.locator(".attempts summary").first().click();
    assert.match(await p.innerText(".report-view"), /10:00/);
    await p.locator(".attempts summary").first().click();
    assert.deepEqual(await p.locator(".result-pair strong").allTextContents(), [
      "待复测",
      "待测",
    ]);
    await p.evaluate(() => window.scrollTo(0, 0));
    for (const width of [320, 390, 1280]) {
      await p.setViewportSize({ width, height: 860 });
      await check("progress-" + width);
      await p.click("#tour");
      const focus = async (step, selector) => {
        await p.waitForFunction(
          (n) =>
            document.querySelector("#zt-step")?.textContent ===
            "学习记录 · " + n + " / 3",
          step,
        );
        const target = await p.locator(selector).boundingBox();
        const hole = await p.locator(".zt-spot").boundingBox();
        assert(Math.abs(hole.y + 4 - target.y) < 1);
        assert(Math.abs(hole.width - target.width - 8) < 1);
        await check("guide-" + width + "-" + step);
      };
      await focus(1, ".full-breakdown summary");
      assert.match(await p.innerText("#zt-text"), /10 道/);
      await p.click(".full-breakdown summary");
      await p.waitForSelector(".zt-continue");
      await p.waitForTimeout(1100);
      assert.match(await p.innerText("#zt-step"), /1 \/ 3/);
      const open = await p.locator(".full-breakdown summary").boundingBox();
      assert(open.y >= 0 && open.y < 150);
      await check("reading-"+width);
      await p.click(".zt-continue");
      await focus(2, ".attempts summary");
      assert.match(await p.innerText("#zt-text"), /单次成绩/);
      await p.click(".zt-prev");
      await p.waitForSelector(".full-breakdown:not([open])");
      await p.click(".full-breakdown summary");
      await p.click(".zt-continue");
      await p.click(".attempts summary");
      await p.click(".zt-continue");
      await focus(3, ".mock-rules summary");
      await p.click(".mock-rules summary");
      await p.waitForSelector(".mock-rules[open]");
      assert.equal(await p.locator(".zuno-tour").count(), 0);
      await p.reload();
      await p.waitForSelector(".verdict");
      await p.evaluate(() => window.scrollTo(0, 0));
    }
    await p.locator(".verdict button").click();
    await p.waitForSelector("dialog[open]");
    await p.click('[data-do="canceltest"]');
    const enter = async (i, checked) => {
      await p.locator('a[href="#mock"]').first().click();
      await p.waitForSelector("#mock-form");
      const nt = p.locator('[name="name"]');
      await nt.fill("模拟卷 " + i);
      const date = new Date(
        Date.parse(await p.inputValue('[name="date"]')) - (2 - i) * 864e5,
      );
      await p.fill('[name="date"]', date.toISOString().slice(0, 10));
      for (const n of ["news", "talk", "passages", "bank", "match", "read"]) {
        const x = p.locator('[name="' + n + '"]');
        await x.fill(
          String(Number(await x.getAttribute("max")) - (i === 1 ? 1 : 2)),
        );
      }
      await p.selectOption('[name="writing"]', "met");
      if (checked) await p.selectOption('[name="translation"]', "met");
      await p.check('[name="solo"]');
      await p.check('[name="timed"]');
      await p.locator("#mock-form .primary").click();
      await p.waitForSelector(".verdict");
    };
    await enter(1, true);
    assert.match(await p.innerText(".verdict"), /一套整卷/);
    assert.equal(await p.locator(".subject-grid").count(), 0);
    await enter(2, false);
    assert.match(await p.innerText(".subject-grid"), /1 份待确认/);
    assert.match(await p.innerText(".verdict"), /翻译待批改/);
    await p.locator(".verdict a").click();
    await p.waitForSelector("#mock-form");
    await p.setViewportSize({ width: 320, height: 830 });
    await check("entry");
    await p.selectOption('[name="translation"]', "met");
    await p.locator("#mock-form .primary").click();
    await p.waitForSelector(".verified");
    await p.reload();
    await p.waitForSelector(".verified");
    await check("both");
    assert.deepEqual(
      await p.locator(".subject-grid b").allTextContents(),
      Array(4).fill("2/2 次达标"),
    );
    assert.equal(await p.locator(".totals strong").first().textContent(), "10");
    assert.equal(await p.locator(".paper-proof").count(), 2);
    assert.deepEqual(await p.locator(".result-pair strong").allTextContents(), [
      "待复测",
      "待测",
    ]);
    const data = JSON.parse(fs.readFileSync(file));
    assert.deepEqual(data.sprint, lab.sprint);
    assert(!data.practice.history.length);
    await p.goto("http://127.0.0.1:4352/review.html");
    await p.waitForSelector(".read-course");
    assert.match(await p.innerText(".read-course"), /2 \/ 134 篇/);
    assert.match(await p.innerText(".listen-course"), /0 \/ 160 段/);
    // Complete the same learner's training and held-out retest on the isolated server.
    const saved = () => JSON.parse(fs.readFileSync(file));
    const act = async (op, opts = {}) => {
      const res = await p.request.post("http://127.0.0.1:4352/lab", {
        data: { action: "sprint", rev: saved().rev, op, ...opts },
      });
      assert.ok(res.ok(), op + " " + res.status());
    };
    await act("begin", { minutes: 5 });
    for (let i = 0; i < 4; i++) {
      await act("pick", { value: 0 });
      await act("advance");
    }
    await act("start");
    const qs = saved().sprint.exam.ids.flatMap(
      (id) => papers.find((p) => p.id === id).qs,
    );
    for (let k = 0; k < 10; k++)
      await act("mark", { k, value: k < 8 ? qs[k].key : (qs[k].key + 1) % 4 });
    await act("submit");
    await p.goto("http://127.0.0.1:4352/review.html#records");
    await p.waitForSelector(".result-pair");
    assert.equal(await p.locator(".totals strong").first().textContent(), "20");
    assert.equal(
      await p.locator(".result-pair strong").first().textContent(),
      "6 → 8 / 10",
    );
    await p.locator(".result-pair").scrollIntoViewIfNeeded();
    await check("paired");
    await p.click("#tour");
    await p.click(".full-breakdown summary");
    await p.click(".zt-continue");
    await p.waitForFunction(() =>
      document.querySelector("#zt-text")?.textContent.includes("两次独立结果"),
    );
    await p.keyboard.press("Escape");
    await p.waitForSelector(".zuno-tour", { state: "detached" });
    assert.deepEqual(errors, []);
    console.log(
      "PASS progress 320/390/1280, handoff to assessment, mock entry and revisions, reload, separation",
    );
  } finally {
    await browser.close();
    server.kill();
  }
})();
