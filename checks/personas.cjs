/*
 * 用户画像验收（模拟，仅软件验收，不代表真实学习效果）
 * 用独立 LAB_FILE 与独立浏览器上下文，不碰 private/study.json 与 progress.json。
 * 输出 research/feedback/personas.json 与 persona-*.png。
 */
const { chromium } = require(process.env.PLAYWRIGHT_PATH || "playwright");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path"),
  assert = require("node:assert/strict"),
  { spawn } = require("node:child_process");
const root = "http://127.0.0.1:4310";
const evidence = "research/feedback/";
const report = { simulated: true, date: "2026-12-24", personas: [], findings: [] };

function clockFile(dir) {
  const f = path.join(dir, "clock.cjs");
  fs.writeFileSync(
    f,
    "const now=Date.now.bind(Date);Date.now=()=>now()+Number(process.env.TEST_OFFSET)",
  );
  return f;
}

async function makeHarness(browser, name, viewport = { width: 390, height: 844 }) {
  const dir = fs.mkdtempSync(os.tmpdir() + "/zuno-persona-");
  const file = path.join(dir, "lab.json");
  const clock = clockFile(dir);
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push("console: " + m.text());
  });
  page.on("dialog", (d) => d.accept());
  page.setDefaultTimeout(5000);
  let server, offset = 0;
  const env = () => ({
    ...process.env,
    PORT: "4310",
    LAB_FILE: file,
    TEST_OFFSET: String(offset),
  });
  const start = async () => {
    server = spawn(process.execPath, ["--require", clock, "server.js"], { env: env() });
    server.stderr.pipe(process.stderr);
    await new Promise((r, j) => {
      server.once("exit", () => j(Error("server exit")));
      server.stdout.once("data", r);
    });
  };
  const stop = async () => {
    if (!server) return;
    await new Promise((r) => {
      server.once("exit", r);
      server.kill();
    });
    server = null;
  };
  const setDay = async (d) => {
    offset = (d - 1) * 86410000;
    await stop();
    await start();
    await page.evaluate((n) => localStorage.setItem("testOffset", String(n)), offset);
  };
  const read = () => JSON.parse(fs.readFileSync(file));
  const wait = (s) => page.waitForSelector(s);
  const click = (s) => page.locator(s).first().click();
  const op = async (s) => {
    const r = page.waitForResponse(
      (res) => res.url().endsWith("/lab") && res.request().method() === "POST",
    );
    await click(s);
    const resp = await r;
    if (!resp.ok()) throw Error(await resp.text());
    await page.waitForTimeout(55);
  };
  const { papers } = await import("../lab.js");
  const exam = async (n) => {
    if(await page.locator(".fast-track:not([open])").count()) await click(".fast-track summary");
    await op("[data-c=start]");
    await wait("#timer");
    const ids = read().sprint.exam.ids;
    const cards = ids.flatMap((id) => papers.find((p) => p.id === id).qs);
    assert.equal(cards.length, 10);
    for (let i = 0; i < 10; i++) {
      if (i === 5) await click('[data-c="part:1"]');
      await op('[data-c="mark:' + i + ":" + ((cards[i].key + (i < n ? 0 : 1)) % 4) + '"]');
    }
    await op("[data-c=submit]");
    await wait(".zpanel");
    return ids;
  };
  const answer = async (right) => {
    const { targets } = await import("../scenarios.js");
    const a = read().growth.task;
    const k = targets[a.i].scenes[a.scene].key;
    await op('[data-op=answer][data-value="' + (right ? k : 1 - k) + '"]');
  };
  const snap = async (selector, suffix) => {
    await page.locator(selector).first().screenshot({ path: evidence + "persona-" + name + "-" + suffix + ".png" });
  };
  await start();
  const result = {
    name,
    viewport,
    checks: [],
    errors,
    screenshots: [],
    add(label, pass, detail) {
      this.checks.push({ label, pass: !!pass, detail });
      return pass;
    },
  };
  return {
    dir, file, ctx, page, read, wait, click, op, exam, answer, snap, setDay, start, stop, result,
    async close() {
      await stop();
      await ctx.close();
    },
  };
}

async function p1Casual(browser) {
  const h = await makeHarness(browser, "p1-newcomer");
  const { page, result, snap } = h;
  try {
    await page.goto(root);
    await h.wait(".zpanel");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    result.add("390px 首屏无横向溢出", !overflow, "scrollWidth <= innerWidth");
    const primary = await page.locator(".launch .primary, .zaction .zprimary, .zaction button.zprimary").count();
    result.add("首屏只有一个主行动", primary === 1, "主按钮数量=" + primary + "（可跳过动态测评）");
    result.add("任务区无解释性小字", await page.locator(".zpanel small,.zaction p").count() === 0, "计数 0");
    result.add("移动端固定底栏存在", await page.locator("nav [data-area]").count() >= 4,
      "底栏入口 " + (await page.locator("nav [data-area]").count()));
    await h.click('[data-evidence="all"]');
    await h.wait(".zevidence article");
    result.add("掌握度可一步查看证据", await page.locator(".zevidence article").count() === 10, "10 条目标");
    await h.click(".zclose");
    await page.goto(root + "/words.html");
    await h.wait(".zword");
    result.add("词表可按页溯源", await page.locator(".zword").count() > 0, (await page.locator(".zword").count()) + " 个词条");
    await page.goto(root);
    await h.wait(".zpanel");
    await snap("main", "first");
    result.screenshots.push("persona-p1-newcomer-first.png");
    // 中途离开：未产生任何学习证据
    const s = h.read();
    result.add("只看不学不产生学习证据",
      s.events.length === 0 && (s.growth?.log.length ?? 0) === 0 && (s.sprint?.results.length ?? 0) === 0,
      "events=" + s.events.length + " growth.log=" + (s.growth?.log.length ?? 0) + " results=" + (s.sprint?.results.length ?? 0));
    result.add("控制台 0 报错", result.errors.length === 0, result.errors.join("; ") || "0");
    return result;
  } finally {
    await h.close();
  }
}

async function p2Struggler(browser) {
  const h = await makeHarness(browser, "p2-struggler");
  const { page, result } = h;
  try {
    await page.goto(root);
    await h.wait(".zpanel");
    const hasDiag = await page.locator('#begin-plan').count();
    await h.click(".fast-track summary");
    result.add("动态测评与直接前测均可用", hasDiag > 0 && await page.locator("[data-c=start]").isVisible(), "能直接前测");
    await h.exam(2); // 前测 2/10
    result.add("低分前测进入练弱项", (await page.innerText(".zpanel")).includes("练弱项"), "前测 2/10");
    await page.goto(root);
    await h.wait(".zpanel");
    if (await page.locator(".goGrow").count()) {
      await h.click(".goGrow");
      await h.wait(".zopt");
      await h.answer(false);
      await h.wait(".zverdict");
      const verdict = await page.innerText(".zstudy");
      result.add("答错有文字回应与高亮线索", verdict.includes("未答对 · 再看高亮线索"), "文案出现");
      await h.op("[data-op=pause]");
      await h.wait(".zpanel");
    }
    const s = h.read();
    const independent = s.growth ? s.growth.items.filter((x) => x.state === 0 || x.first).length : 0;
    result.add("答错与暂停不升级独立通过", independent === 0, "独立通过=" + independent);
    // 查词与加词撤销
    await page.goto(root + "/review.html");
    await h.click("#lookup");
    await page.fill("#search", "however");
    await page.keyboard.press("Enter");
    await h.wait("#meaning");
    const pin = page.locator('[data-do="pin:however"]').first();
    if (await pin.count()) {
      await pin.click();
      await h.wait('[data-do="unpin:however"]');
      await h.click('[data-do="unpin:however"]');
      await h.wait('[data-do="pin:however"]');
      result.add("查词加词可撤销", true, "pin → unpin 恢复");
    } else {
      result.add("查词加词可撤销", false, "未找到 however 的加词按钮");
    }
    await page.goto(root);
    await h.wait(".zpanel");
    await h.snap("main", "state");
    result.screenshots.push("persona-p2-struggler-state.png");
    const after = h.read();
    result.add("查词不升级独立通过", after.growth.items.filter((x) => x.first).length === 0, "first=0");
    result.add("控制台 0 报错", result.errors.length === 0, result.errors.join("; ") || "0");
    return result;
  } finally {
    await h.close();
  }
}

async function p3Midway(browser) {
  const { papers } = await import("../lab.js");
  const h = await makeHarness(browser, "p3-midway");
  const { page, result } = h;
  try {
    await page.goto(root);
    await h.wait(".zpanel");
    const ids = await h.exam(6); // 前测 6/10
    result.add("中等前测进入 7 天路径", (await page.innerText(".zpanel")).includes("练弱项"), "前测 6/10");
    await page.goto(root + "/review.html");
    const p1 = await page.innerText(".zpanel");
    await page.goto(root);
    const p2 = await page.innerText(".zpanel");
    result.add("两首页掌握度一致", p1.replace(/\s/g, "") === p2.replace(/\s/g, ""), "逐字相同");
    const { prerequisite } = await import("../scenarios.js");
    await h.setDay(1);
    await page.goto(root);
    await h.wait(".goGrow");
    const open = async () => {
      await h.click(".goGrow");
      await h.wait(".zopt");
    };
    await open();
    await h.answer(false);
    await h.wait(".zverdict");
    await h.op("[data-op=pause]");
    await h.wait(".zpanel");
    await open();
    await h.answer(true);
    await h.op("[data-op=next]");
    await h.answer(true);
    await h.op("[data-op=next]");
    await h.answer(false);
    await h.answer(false);
    await h.answer(false);
    await h.wait("text=基础探测");
    const a = h.read().growth.task;
    await h.op('[data-op=answer][data-value="' + (1 - prerequisite(a.i, a.scene, 0)[5]) + '"]');
    await h.op("[data-op=next]");
    await h.answer(true);
    await h.op("[data-op=pause]");
    await h.wait(".zpanel");
    await h.setDay(2);
    await page.goto(root);
    await h.wait(".goGrow");
    await h.click(".goGrow");
    await h.wait(".zopt");
    await h.answer(true);
    await h.op("[data-op=next]");
    await h.answer(true);
    await h.op("[data-op=pause]");
    await h.wait(".zpanel");
    const day2 = h.read();
    result.add("撤提示后隔日可独立通过", day2.growth.items.filter((x) => x.first).length >= 1,
      "首次独立通过=" + day2.growth.items.filter((x) => x.first).length);
    await h.snap("main", "day2");
    result.screenshots.push("persona-p3-midway-day2.png");
    // 第 7 天复测是否用陌生卷
    await h.setDay(7);
    await page.goto(root);
    await h.wait(".zpanel");
    const postBtn = page.locator("[data-posttest], [data-c=start]").first();
    if (await postBtn.count()) {
      await postBtn.click();
      await h.wait("#timer");
      const postIds = h.read().sprint.exam.ids;
      result.add("第 7 天复测卷不重叠", postIds.every((id) => !ids.includes(id)),
        "前测 " + ids.join(",") + " / 复测 " + postIds.join(","));
      const cards = postIds.flatMap((id) => papers.find((p) => p.id === id).qs);
      for (let i = 0; i < 10; i++) {
        if (i === 5) await h.click('[data-c="part:1"]');
        await h.op('[data-c="mark:' + i + ":" + cards[i].key + '"]');
      }
      await h.op("[data-c=submit]");
      await h.wait(".zpanel");
      result.add("复测 10/10 达到 +2 目标", h.read().sprint.results.at(-1)?.met === true,
        "score=" + h.read().sprint.results.at(-1)?.post?.score);
    } else {
      result.add("第 7 天复测可启动", false, "未找到复测按钮");
    }
    result.add("控制台 0 报错", result.errors.length === 0, result.errors.join("; ") || "0");
    return result;
  } finally {
    await h.close();
  }
}

async function p4HighScorer(browser) {
  const h = await makeHarness(browser, "p4-high");
  const { page, result } = h;
  try {
    await page.goto(root);
    await h.wait(".zpanel");
    await h.exam(10); // 前测 10/10 → 难卷
    const s = h.read();
    result.add("前测 ≥8 自动换难卷", s.sprint.needHard === true, "needHard=" + s.sprint.needHard);
    await h.exam(10); // 难卷全对 → ceiling
    const s2 = h.read();
    result.add("难卷高分标记为量程上限", s2.sprint.ceiling === true || s2.sprint.results?.at(-1)?.ceiling === true,
      "ceiling=" + (s2.sprint.ceiling ?? s2.sprint.results?.at(-1)?.ceiling));
    const panelText = await page.innerText(".zpanel");
    result.add("高分用户有可读的进阶提示", panelText.includes("难卷上限"), "面板含「难卷上限」");
    const hasNextAction = await page.locator(".zaction button, .zaction a").count();
    result.add("掌握度面板给出高分下一步动作", hasNextAction > 0,
      hasNextAction ? (await page.locator(".zaction").first().innerText()).replace(/\s+/g, " ") : "zaction 为空");
    result.add("面板换卷按钮可点", await page.locator('.zaction button[data-c="again"]').count() === 1, "button[data-c=again]");
    await h.snap("main", "ceiling");
    result.screenshots.push("persona-p4-high-ceiling.png");
    await h.click('.zaction button[data-c="again"]');
    await page.waitForTimeout(120);
    const afterAgain = await page.innerText("main");
    result.add("换卷后进入新一卷起点", afterAgain.includes("换一套新卷再测") && await page.locator('button[data-c="start"]').count() === 1,
      afterAgain.includes("换一套新卷再测") ? "显示新卷起点与开始按钮" : "换卷后入口缺失");
    await h.snap("main", "newround");
    result.screenshots.push("persona-p4-high-newround.png");
    result.add("控制台 0 报错", result.errors.length === 0, result.errors.join("; ") || "0");
    return result;
  } finally {
    await h.close();
  }
}

async function v2Persona(browser, name, answers, label, budget) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const base = "file://" + path.resolve("prototype/v2") + "/";
  const result = {
    name: "v2-" + name, viewport: { width: 390, height: 844 }, checks: [], errors, screenshots: [],
    add(label, pass, detail) { this.checks.push({ label, pass: !!pass, detail }); return pass; },
  };
  try {
    await page.goto(base + "diagnostic.html");
    await page.locator("section.card").first().screenshot({ path: evidence + "persona-v2-" + name + "-goal.png" });
    result.screenshots.push("persona-v2-" + name + "-goal.png");
    if (budget) {
      await page.locator('input[name="minutes"][value="' + budget.minutes + '"]').check();
      await page.locator('input[name="days"][value="' + budget.days + '"]').check();
    }
    await hNext(page);
    // 词汇 6 题
    for (let i = 0; i < 6; i++) {
      await page.locator(".qblock").nth(i).locator(".opt").nth(answers.vocab[i]).click();
      await page.locator('[data-conf="' + i + '"] label').nth(["确定", "不确定", "猜的"].indexOf(answers.vconf)).click();
    }
    await hNext(page);
    // 阅读 3 题 + 依据句
    for (let i = 0; i < 3; i++) {
      await page.locator(".qblock").nth(i).locator(".opt").nth(answers.reading[i]).click();
      await page.locator('[data-rconf="' + i + '"] label').nth(["确定", "不确定", "猜的"].indexOf(answers.rconf)).click();
    }
    await page.locator("select").selectOption(answers.evidence);
    await hNext(page);
    await page.fill("#dict", answers.dict);
    await page.click('button:has-text("提交听写")');
    await hNext(page);
    await page.fill("#trans", "More and more people realize regular review is more effective.");
    await hNext(page);
    const hypos = await page.locator(".hypo").count();
    result.add("个人假设 ≤3 条", hypos >= 1 && hypos <= 3, "生成 " + hypos + " 条");
    const hypoText = await page.innerText("section.card");
    result.add("每条带证据与可证伪指标",
      hypoText.includes("可证伪指标") && hypoText.includes("证据") && hypoText.includes("写译状态：待评"),
      "含证据/指标/写译待评");
    if (name === "all-wrong") result.add("低分画像命中词汇缺口假设", hypoText.includes("词汇句中义"), "含词汇句中义");
    if (name === "all-right") result.add("全对画像有兜底进阶假设", hypoText.includes("限时综合"), "含限时综合");
    if (name === "high-conflict") result.add("高信心错题进入稳定误解", hypoText.includes("稳定误解"), "含稳定误解");
    await page.locator('a[href="plan.html"]').click();
    await page.waitForSelector(".week");
    const days = await page.locator(".day").count();
    result.add("生成 7 天计划", days === 7, days + " 天");
    const reviewRows = await page.locator("table tbody tr").count();
    result.add("复测队列含 24h/72h/7d", reviewRows === 6, reviewRows + " 行");
    // 模拟一次未通过，看修订记录
    await page.locator('button:has-text("模拟未通过")').first().click();
    result.add("复测失败生成修订记录", (await page.locator(".log li").count()) >= 1,
      (await page.locator(".log li").first().innerText()).slice(0, 60));
    await page.locator("section.card").first().screenshot({ path: evidence + "persona-v2-" + name + "-plan.png" });
    result.screenshots.push("persona-v2-" + name + "-plan.png");
    if (budget) {
      const daily = await page.locator(".day").evaluateAll((els) =>
        els.map((el) => Number((el.querySelector(".date").textContent.match(/(\d+) 分钟/) || [0, 0])[1])),
      );
      result.add("每日任务不超过设定时间 " + budget.minutes + " 分钟",
        daily.every((m) => m <= budget.minutes), "每日分钟: " + daily.join("/"));
      const restCount = await page.locator(".day.rest").count();
      const studyCount = await page.locator(".day:not(.rest)").count();
      result.add("每周可学天数 " + budget.days + " 天被计划采用",
        studyCount === Number(budget.days) && restCount === 7 - Number(budget.days),
        "学习日 " + studyCount + " / 休息日 " + restCount);
    }
    result.add("控制台 0 报错", errors.length === 0, errors.join("; ") || "0");
    return result;
  } finally {
    await ctx.close();
  }
}
async function hNext(page) {
  await page.locator("#nextBtn").click();
  await page.waitForTimeout(60);
}
async function v2Resume(browser) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const base = "file://" + path.resolve("prototype/v2") + "/";
  const result = {
    name: "v2-resume", checks: [], errors: [], screenshots: [],
    add(label, pass, detail) { this.checks.push({ label, pass: !!pass, detail }); return pass; },
  };
  try {
    await page.goto(base + "diagnostic.html");
    await hNext(page);
    for (let i = 0; i < 6; i++) await page.locator(".qblock").nth(i).locator(".opt").nth(0).click();
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("zuno-v2-diagnostic")).vocab);
    result.add("作答实时保存", Object.keys(saved).length === 6, "localStorage 词汇 6 题");
    await page.reload();
    await page.waitForSelector("#nextBtn");
    const stepText = await page.locator(".steps .on").innerText();
    result.add("重开后续练到中断步骤", stepText.includes("词汇"), "刷新后停在「" + stepText + "」，作答保留但需重新点下一步");
    return result;
  } finally {
    await ctx.close();
  }
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const runs = [
      await p1Casual(browser),
      await p2Struggler(browser),
      await p3Midway(browser),
      await p4HighScorer(browser),
      await v2Persona(browser, "all-wrong",
        { vocab: [1, 3, 0, 0, 1, 1], vconf: "确定", reading: [0, 0, 0], rconf: "确定", evidence: "S1", dict: "a" },
        "全错低分型"),
      await v2Persona(browser, "high-conflict",
        { vocab: [0, 3, 2, 1, 0, 2], vconf: "确定", reading: [2, 2, 0], rconf: "确定", evidence: "S4", dict: "Regular review helps students remember new words for a longer time." },
        "高信心错题型"),
      await v2Persona(browser, "all-right",
        { vocab: [0, 1, 2, 3, 0, 2], vconf: "确定", reading: [2, 1, 1], rconf: "确定", evidence: "S4", dict: "Regular review helps students remember new words for a longer time." },
        "全对高分型"),
      await v2Persona(browser, "busy",
        { vocab: [0, 1, 2, 3, 0, 2], vconf: "不确定", reading: [2, 1, 1], rconf: "不确定", evidence: "S4", dict: "Regular review helps students remember new words for a longer time." },
        "碎片时间型", { minutes: "15", days: "5" }),
      await v2Resume(browser),
    ];
    report.personas = runs;
    for (const r of runs) {
      const fails = r.checks.filter((c) => !c.pass);
      console.log(r.name + ": " + (r.checks.length - fails.length) + "/" + r.checks.length + " 通过" + (fails.length ? " | 未通过: " + fails.map((f) => f.label).join("、") : ""));
      for (const f of fails) report.findings.push({ persona: r.name, label: f.label, detail: f.detail });
    }
    fs.writeFileSync(evidence + "personas.json", JSON.stringify(report, null, 2));
    console.log("PASS persona acceptance (findings recorded in research/feedback/personas.json)");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
