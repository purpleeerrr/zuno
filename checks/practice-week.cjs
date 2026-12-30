const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const fs = require("node:fs"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const bank = require(process.cwd() + "/private/drills.json");
const file =
  fs.mkdtempSync(require("node:os").tmpdir() + "/cet-week-") + "/lab.json";
let proc;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 390, height: 844 } });
    p.setDefaultTimeout(4000);
    const click = (k) =>
      p
        .locator('[data-do="' + k + '"]')
        .first()
        .click();
    const wait = (k) => p.waitForSelector(k);
    const read = () => JSON.parse(fs.readFileSync(file));
    const seen = new Set();
    for (let day = 0; day < 7; day++) {
      proc = spawn(process.execPath, ["server.js"], {
        env: { ...process.env, PORT: 4217, LAB_FILE: file },
      });
      await new Promise((r, j) => {
        proc.stdout.once("data", r);
        proc.on("exit", () => j(Error("start")));
      });
      await p.goto("http://127.0.0.1:4217/review.html");
      await wait(".courses");
      if (day) {
        await click("go");
        await wait(".player");
        const a = read().practice.task;
        assert.ok(a.retry && a.subset.length === 1);
        const q = bank[a.id.split("/").slice(0, 2).join("/")].qs.find(
          (q) => q.n === a.subset[0],
        );
        await click("pick:" + q.n + ":" + q.key);
        await click("grade");
        await wait(".resulthead");
        await click("done");
        await wait(".courses");
      }
      await click("section:listen");
      await click("kind:listen");
      await wait(".player");
      const task = read().practice.task;
      assert.ok(!seen.has(task.id));
      seen.add(task.id);
      const rows = bank[task.id.split("/").slice(0, 2).join("/")].qs.filter(
        (q) =>
          [1, 3, 5, 8, 12, 16, 19, 22, 26][+task.id.split("/")[2]] <= q.n &&
          q.n < [1, 3, 5, 8, 12, 16, 19, 22, 26][+task.id.split("/")[2] + 1],
      );
      for (const [j, q] of rows.entries())
        await click("pick:" + q.n + ":" + (j ? q.key : "?"));
      await click("grade");
      await wait(".resulthead");
      await click("done");
      await wait(".courses");
      const data = read();
      console.log(
        "day",
        day + 1,
        task.id,
        Object.keys(data.practice.errors).length,
      );
      assert.equal(Object.keys(data.practice.errors).length, 1);
      await p.goto("about:blank");
      await new Promise((r) => {
        proc.once("exit", r);
        proc.kill();
      });
      data.practice.today.day--;
      for (const row of data.practice.history) row.day--;
      for (const v of Object.values(data.practice.errors)) v.due--;
      fs.writeFileSync(file, JSON.stringify(data));
    }
    console.log(
      "Chrome simulated week passes with 7 unique clips and six next-day retries",
    );
  } finally {
    proc?.kill();
    await b.close();
  }
})();
