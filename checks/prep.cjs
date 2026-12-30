const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const { spawn } = require("node:child_process");
const fs = require("node:fs"),
  assert = require("node:assert/strict");
const dir = fs.mkdtempSync(require("node:os").tmpdir() + "/prep-");
const port = 4359,
  origin = "http://127.0.0.1:" + port,
  file = dir + "/study.json";
const service = spawn(process.execPath, ["server.js"], {
  env: {
    ...process.env,
    PORT: port,
    LAB_FILE: file,
    STATE_FILE: dir + "/state.json",
  },
});
(async () => {
  await new Promise((resolve, reject) => {
    service.stdout.once("data", resolve);
    service.once("exit", () => reject(Error("server")));
  });
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    const wait = (s) => p.waitForSelector(s),
      click = (key) =>
        p
          .locator('[data-do="' + key + '"]')
          .first()
          .click();
    const visit = async (hash) => {
      await p.goto(origin + "/review.html#" + hash);
      await wait("main h1");
    };
    const check = async (name) => {
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name,
      );
      await p.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      assert.equal(await p.locator("main").count(), 1);
      await p.screenshot({ path: "/tmp/zuno-" + name + ".png" });
    };
    const saved = () => JSON.parse(fs.readFileSync(file)).practice;
    await visit("");
    await p.locator(".plan-link").click();
    await wait(".prep-pair");
    assert.deepEqual(await p.locator(".prep-tag").allTextContents(), [
      "待测",
      "待测",
    ]);
    for (const w of [320, 390, 1280]) {
      await p.setViewportSize({ width: w, height: 850 });
      await check("prep-" + w);
    }
    for (const [id, value] of [
      ["goal", "冲高分"],
      ["weeks", "8"],
    ]) {
      if(id==="weeks"){
        const field=p.locator(".targets [name=weeks]")
        await field.fill(value)
        await Promise.all([p.waitForResponse(r=>r.url().endsWith("/lab")&&r.ok()),field.press("Tab")])
        continue
      }
      await Promise.all([
        p.waitForResponse((r) => r.url().endsWith("/lab") && r.ok()),
        p
          .locator('.targets [name="' + id + '"][value="' + value + '"] + span')
          .click(),
      ]);
      await p.waitForFunction(
        ([id, value]) =>
          document.querySelector(".targets [name=" + id + "]:checked").value ===
          value,
        [id, value],
      );
    }
    assert.equal(saved().plan.weeks, 8);
    await p.reload();
    await wait(".targets");
    assert.equal(await p.inputValue(".targets [name=goal]:checked"), "冲高分");
    await click("explain:202306-1");
    await click("measure:202306-1");
    await wait(".player");
    await p.waitForFunction(
      () => document.querySelector("audio").currentTime > 0.3,
    );
    assert.equal(await p.locator("article").count(), 25);
    await click("play");
    for (let i = 1; i <= 25; i++)
      await click("pick:" + i + ":" + (i === 1 ? "A" : "?"));
    await click("grade");
    await wait(".listen-out");
    assert.match(await p.innerText(".listen-out"), /只计练习/);
    assert(!saved().history[0].measure.valid);
    await click("toplan");
    await wait(".prep-pair");
    assert.equal(await p.locator(".prep-tag").last().textContent(), "待测");
    await click("explain:202306-2");
    await click("familiar:202306-2");
    await wait('[data-do="measure:202212-1"]');
    await click("canceltest");
    await p.setViewportSize({ width: 320, height: 830 });
    await visit("read");
    const select = async (id) => {
      const item = p.locator('[data-do="pickset:' + id + '"]');
      await item.locator("xpath=ancestor::details/summary").click();
      await item.click();
      await wait(".passagearea");
    };
    await select("bank/202212-1");
    assert.equal(await p.locator(".gap").count(), 10);
    assert.match(await p.innerText(".passagearea"), /29 percent/);
    await click("pause");
    await wait(".courses");
    await visit("read");
    await select("read/202306-1-0");
    await check("prep-read");
    for (let i = 46; i <= 50; i++) await click("pick:" + i + ":A");
    await click("grade");
    await wait(".feedback");
    assert((await p.locator(".wrong-reason").count()) > 0);
    await p.locator(".wrong-reason summary").first().click();
    await check("prep-answer");
    await click("done");
    await wait(".courses");
    assert.deepEqual(errors, []);
    console.log(
      "PASS goals, time, responsive plan, actual playback, assisted attempt, substitute probe, exact numbered gaps, print selection and distractor feedback",
    );
  } finally {
    await browser.close();
  }
})().finally(() => service.kill());
