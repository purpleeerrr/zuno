const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const fs = require("node:fs"),
  os = require("node:os"),
  { spawn } = require("node:child_process"),
  assert = require("node:assert/strict");
const dir = fs.mkdtempSync(os.tmpdir() + "/zpd-"),
  file = dir + "/lab.json",
  root = "http://127.0.0.1:4249";
const read = () => JSON.parse(fs.readFileSync(file));
const evidence = "research/feedback/",
  url = require("node:url").pathToFileURL(
    process.cwd() + "/research/mastery-preview.html",
  ).href;
fs.writeFileSync(
  dir + "/clock.cjs",
  "const now=Date.now.bind(Date);Date.now=()=>now()+Number(process.env.TEST_OFFSET)",
);
let server,
  offset = 0;
async function run() {
  server = spawn(
    process.execPath,
    ["--require", dir + "/clock.cjs", "server.js"],
    {
      env: {
        ...process.env,
        PORT: 4249,
        LAB_FILE: file,
        TEST_OFFSET: String(offset),
      },
    },
  );
  server.stderr.pipe(process.stderr);
  await new Promise((r, j) => {
    server.once("exit", () => j(Error("start")));
    server.stdout.once("data", r);
  });
}
async function stop() {
  await new Promise((r) => {
    server.once("exit", r);
    server.kill();
  });
}
(async () => {
  const { targets } = await import("../scenarios.js");
  const { papers } = await import("../lab.js");
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [],
    week = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.addInitScript(() => {
    const original = Date.now.bind(Date);
    Date.now = () =>
      original() + Number(localStorage.getItem("testOffset") || 0);
  });
  page.setDefaultTimeout(4200);
  const width = (w) => page.setViewportSize({ width: w, height: 890 });
  async function snap(name, w = 390, selector = ".zpanel") {
    await width(w);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      name,
    );
    await page
      .locator(selector)
      .first()
      .screenshot({ path: evidence + name + ".png" });
  }
  const wait = (s) => page.waitForSelector(s);
  const click = (s) => page.locator(s).first().click();
  const op = async (s) => {
    const r = page.waitForResponse(
      (res) => res.url().endsWith("/lab") && res.request().method() === "POST",
    );
    await click(s);
    const resp = await r;
    if (!resp.ok()) throw Error(await resp.text());
    await page.waitForTimeout(70);
  };
  const answer = async (right) => {
    const a = read().growth.task;
    const k = targets[a.i].scenes[a.scene].key;
    await op('[data-op=answer][data-value="' + (right ? k : 1 - k) + '"]');
  };
  try {
    await page.goto(url);
    for (const [w, n] of [
      [820, "preview"],
      [390, "mobile"],
    ]) {
      await width(w);
      await page
        .locator("main")
        .screenshot({ path: "research/mastery-" + n + ".png" });
    }
    await run();
    await page.goto(root);
    await wait(".zpanel");
    await snap("first-mobile", 390, "main");
    await click('[data-evidence="all"]');
    assert.equal(await page.locator(".zevidence article").count(), 10);
    await click(".zevidence button");
    await click('[href="/words.html"]');
    await wait(".zword");
    await page.fill("input", "according to");
    await page.keyboard.press("Enter");
    await wait('[data-pin="according to"]');
    await click("summary");
    await op('[data-pin="according to"]');
    assert.ok(read().practice.words["according to"]);
    await page.goto(root);
    await click('#begin-plan')
    await wait('.zopt')
    await op('[data-op=respond][data-value="3"]')
    assert.equal(read().adaptive.history.length,1)
    assert.equal(read().growth.screen.length,0)
    await page.goto(root);
    async function exam(n) {
      if(await page.locator(".fast-track:not([open])").count()) await click(".fast-track summary");
      await op("[data-c=start]");
      await wait("#timer");
      const ids = read().sprint.exam.ids;
      const cards = ids.flatMap((id) => papers.find((p) => p.id === id).qs);
      for (let i = 0; i < 10; i++) {
        if (i === 5) await click('[data-c="part:1"]');
        await op(
          '[data-c="mark:' +
            i +
            ":" +
            ((cards[i].key + (i < n ? 0 : 1)) % 4) +
            '"]',
        );
      }
      await op("[data-c=submit]");
      await wait(".zpanel");
      return ids;
    }
    const ids = await exam(6);
    await click("[data-c=leave]");
    await page.goto(root);
    await wait(".goGrow");
    assert.equal(read().sprint.pair.pre.score, 6);
    for (let d = 1; d <= 7; d++) {
      if (d > 1) {
        await stop();
        offset = (d - 1) * 86410000;
        await page.evaluate(
          (n) => localStorage.setItem("testOffset", n),
          offset,
        );
        await run();
      }
      await page.goto(root);
      await wait(".zpanel");
      const open = async () => {
        await click(".goGrow");
        await wait(".zopt");
      };
      if (d <= 6 && (await page.locator(".goGrow").count())) {
        await open();
        if (d === 1) {
          await answer(false);
          await wait(".zverdict");
          assert.match(
            await page.innerText(".zstudy"),
            /未答对 · 再看高亮线索/,
            "答错后给出反馈",
          );
          await snap("hint", 390, ".zstudy");
          await op("[data-op=pause]");
          await wait(".goGrow");
          await open();
          assert.equal(read().growth.task.help, 1);
          await answer(true);
          await op("[data-op=next]");
          assert.equal(read().growth.task.help, 0);
          await answer(true);
          await op("[data-op=next]");
          await answer(false);
          await answer(false);
          await answer(false);
          await wait("text=基础探测");
          await snap("probe", 390, ".zstudy");
          const a = read().growth.task;
          const { prerequisite } = await import("../scenarios.js");
          await op(
            '[data-op=answer][data-value="' +
              (1 - prerequisite(a.i, a.scene, 0)[5]) +
              '"]',
          );
          await op("[data-op=next]");
          await answer(true);
        } else {
          await answer(true);
          if (d === 2) {
            await op("[data-op=next]");
            await answer(true);
          }
        }
        await op("[data-op=pause]");
        await wait(".zpanel");
      }
      const first = await page.innerText(".zpanel");
      assert.equal(await page.locator(".zpanel small,.zaction p").count(), 0);
      if (d === 2) {
        await snap("verified-mobile");
        await snap("verified-desktop", 1280);
      }
      await page.goto(root + "/review.html");
      await wait(".zpanel");
      const second = await page.innerText(".zpanel");
      assert.equal(first.replace(/\s/g, ""), second.replace(/\s/g, ""));
      if (d === 2) {
        await snap("review-desktop", 1280, "main");
        await snap("review-mobile", 390);
      }
      const l = read();
      week.push({
        day: d,
        rev: l.rev,
        states: l.growth.items.map((a) => a.state),
        events: l.growth.log.length,
        firstPass: l.growth.items.filter((a) => a.first).length,
      });
      console.log(d, week.at(-1).firstPass);
    }
    assert.ok(week[1].firstPass >= 1);
    await page.goto(root);
    await wait(".zpanel");
    const end = await exam(8);
    assert.ok(end.every((id) => !ids.includes(id)));
    assert.ok(read().sprint.results.at(-1).met);
    assert.ok(fs.existsSync(file + ".prev-0"));
    assert.deepEqual(errors, []);
    fs.writeFileSync(
      evidence + "week.json",
      JSON.stringify(
        { simulated: true, pre: 6, post: 8, week, log: read().growth.log },
        null,
        2,
      ),
    );
    console.log(
      "PASS 7-day Chrome, separate profiles, no changes to user data",
    );
  } finally {
    server?.kill();
    await browser.close();
  }
})();
