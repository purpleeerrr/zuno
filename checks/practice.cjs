const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright"),
  fs = require("node:fs"),
  path = require("node:path"),
  os = require("node:os"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const folder = fs.mkdtempSync(path.join(os.tmpdir(), "cetday-"));
const file = path.join(folder, "practice.json");
const url = "http://127.0.0.1:4218";
const proc = spawn(process.execPath, ["server.js"], {
  env: { ...process.env, LAB_FILE: file, PORT: 4218 },
});
const tracks = Object.values(require("../private/drills.json")).filter(
  (x) => x.kind === "listen",
);
let b;
(async () => {
  await new Promise((ok, bad) => {
    proc.stdout.once("data", ok);
    proc.once("exit", () => bad(Error("server exit")));
  });
  b = await chromium.launch({ channel: "chrome" });
  const p = await b.newPage({ viewport: { width: 1300, height: 880 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(8000);
  p.on("response", async (r) => {
    if (r.url().endsWith("/lab") && !r.ok())
      console.error(r.status(), await r.text());
  });
  const wait = async (s) => {
    try {
      return await p.waitForSelector(s);
    } catch (e) {
      console.error({
        s,
        errors,
        toast: await p.locator("#toast").textContent(),
        url: p.url(),
      });
      await p.screenshot({ path: "/tmp/brush-failure.png" });
      throw e;
    }
  };
  const click = (s) =>
    p
      .locator('[data-do="' + s + '"]')
      .first()
      .click();
  const cap = async (tag) => {
    await p.screenshot({ path: "/tmp/brush-" + tag + ".png" });
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      tag,
    );
  };
  const get = () => JSON.parse(fs.readFileSync(file)).practice;
  const waitForSaved = () =>
    p.waitForFunction(
      () => document.querySelector("#status")?.textContent === "已保存",
    );
  const answers = async () => {
    if (await p.locator(".word-track").count()) {
      for (let i = 0; i < 5; i++) {
        if (i) await click("jumpword:" + i);
        await click("pick:" + (i + 1) + ":?");
        await waitForSaved();
      }
      await click("grade");
      return wait(".resulthead");
    }
    const commands = await p
      .locator('article button[data-do$=":?"]')
      .evaluateAll((v) => v.map((b) => b.dataset.do));
    for (const cmd of commands) await click(cmd);
    await click("grade");
    await wait(".resulthead");
  };
  const done = async () => {
    await click("done");
    await wait(".courses");
  };
  await p.goto(url);
  await p.click(".morestudy");
  await wait(".courses");
  await cap("desk");
  assert.equal(await p.locator(".course").count(), 5);
  assert.equal(await p.locator(".albums, #budget, .lesson-list").count(), 0);
  await click("section:listen");
  await wait(".albums");
  for (const track of tracks) {
    const uri = url + "/recording/" + track.id + ".mp3";
    const audio = fs.readFileSync("private/" + track.id + ".mp3");
    const r = await fetch(uri, { headers: { Range: "bytes=123456-123999" } });
    assert.equal(r.status, 206);
    assert.ok(
      audio.subarray(123456, 124000).equals(Buffer.from(await r.arrayBuffer())),
    );
    assert.ok(
      audio.equals(Buffer.from(await (await fetch(uri)).arrayBuffer())),
    );
    if (!(await p.locator(".albums").count())) await click("section:listen");
    await wait(".albums");
    if (!(await p.locator('[data-do="track:' + track.id + '"]').count())) {
      // Check the holdout cannot be opened until marked familiar.
      await p.goto(url + "/review.html#plan");
      await click("explain:" + track.id);
      await click("familiar:" + track.id);
      await p.waitForFunction(
        (id) => !document.querySelector('[data-do="explain:' + id + '"]'),
        track.id,
      );
      if (await p.locator("dialog[open]").count()) await click("canceltest");
      await p.goto(url + "/review.html#listen");
      await wait(".albums");
    }
    await click("track:" + track.id);
    await wait(".player");
    assert.equal(await p.locator("article").count(), 25);
    assert.ok(!(await p.innerText("main")).includes(track.qs[0].q));
    await click("play");
    await p.waitForFunction(
      () => document.querySelector("audio").currentTime > 0.15,
    );
    const duration = await p.locator("audio").evaluate((a) => a.duration);
    assert.ok(Math.abs(duration - track.bounds.at(-1)) < 1);
    await click("seek:" + track.bounds[7] + ":22");
    await p.waitForFunction((t) => {
      const a = document.querySelector("audio");
      return a.currentTime > t + 0.1 && !a.paused;
    }, track.bounds[7]);
    await click("pick:22:A");
    assert.equal(await p.locator("#answered").textContent(), "已答 1 / 25");
    await click("pause");
    await wait(".courses");
    const pos = get().paused["listen/" + track.id + "/all"].pos;
    assert.ok(pos >= track.bounds[7]);
    if (!(await p.locator(".albums").count())) await click("section:listen");
    await click("track:" + track.id);
    await wait(".player");
    await p.waitForFunction(
      (t) => document.querySelector("audio").currentTime >= t - 0.3,
      pos,
    );
    await cap(track.id);
    await click("pause");
    await wait(".courses");
    console.log(
      "MP3 byte match, range, playback, seek, resume",
      track.id,
      duration,
    );
  }
  await p.setViewportSize({ width: 390, height: 844 });
  await cap("mobile");
  await click("section:word");
  await click("kind:word");
  await wait(".word");
  await answers();
  await cap("vocab");
  await click("next");
  await wait(".player");
  assert.equal(await p.locator("article").count(), 2);
  await click("play");
  await click("pick:1:A");
  await click("pick:2:B");
  await click("grade");
  await wait(".resulthead");
  assert.ok((await p.innerText(".resulthead")).includes("2 / 2"));
  await cap("listen-res");
  await click("question:2");
  await p.waitForFunction(() => {
    let a = document.querySelector("audio");
    return a.currentTime > 141 && !a.paused;
  });
  await p.waitForFunction(() => document.querySelector("audio").paused, null, {
    timeout: 8500,
  });
  const end = await p.locator("audio").evaluate((a) => a.currentTime);
  assert.ok(end > 146 && end < 148);
  console.log("Original audio question replay auto-stop", end);
  await done();
  for (const k of ["bank", "match", "read"]) {
    await click(
      "section:" + (["match", "bank", "read"].includes(k) ? "read" : k),
    );
    await click("kind:" + k);
    await wait(".passagearea");
    await cap(k);
    await p.locator(".passagearea [data-en]").first().click();
    await wait("dialog");
    await p.click("#close");
    await answers();
    await cap(k + "-feedback");
    await done();
  }
  for (const k of ["translate", "write"]) {
    await click(
      "section:" + (["match", "bank", "read"].includes(k) ? "read" : k),
    );
    await click("kind:" + k);
    await wait("#answer");
    await p.fill("#answer", "This is my first draft for today.");
    await p.waitForTimeout(420);
    await p.reload();
    await wait("#answer");
    assert.equal(
      await p.inputValue("#answer"),
      "This is my first draft for today.",
    );
    await click("grade");
    await wait("#revision");
    await p.fill("#revision", "This is a revision.");
    await done();
  }
  await p.click("[data-area=records]");
  await click("past:6");
  await wait(".draft");
  assert.ok((await p.innerText("main")).includes("This is a revision."));
  await click("closepast");
  await wait(".log");
  await p.click(".hub-back");
  await wait(".courses");
  await p.setViewportSize({ width: 320, height: 720 });
  await cap("small");
  assert.deepEqual(errors, []);
  console.log(
    "Daily Chrome exercise types, answer review, dictionary, history and autosave passed",
  );
})().finally(async () => {
  await b?.close();
  proc.kill();
});
