import {
  chapterKey as key,
  chapterNames as names,
  chapterProgress,
} from "./panel.js";
const basics = [
  "问购物时两难在哪。把 dinner table 理解成家人的饮食。deserves 是值得享有，only stretch so far 是只能撑到这个限度。想给家人买最好的，钱却有限。",
  "问科学能告诉我们什么。Science 是主语，won’t give 是不能给出，a clear-cut answer 是明确答案。whether 后面是尚无定论的问题。",
  "问食品安全。先读 There is no big difference（没有明显差别），再接 between A and B（在有机和非有机食品之间）。最后一段短语限定比较角度。",
  "问有机农业的影响。On the whole 是总体而言，may have 是可能具有，a smaller environmental footprint 是较小的环境影响。",
  "问支持者怎么说。先读 yields and efficiency（产量和效率）could be improved（可能得到提高）。再读 if 后面的条件，把 as much … as 理解为两边投入一样多。",
  "问近期一项研究发现什么。being selfish 是自私行事，more advantageous than 是比……更有利。下一句的 benefit 指刚才说的好处。",
  "问双胞胎研究结论。researchers 是研究者，have found 是已经找到，evidence for 是支持某观点的证据。genetic effects 指遗传因素的影响。",
  "问作者团队识别出了什么。identified a gene 是找到一个基因。linked to 是与……有关，后面接 altruistic behavior（利他行为）。",
  "问合作行为的起源。cooperative behavior 是合作行为，may have evolved 是过去可能演化而来，first among relatives 是最早在亲属之间。",
  "问末段能推出什么。culture、schooling、parenting 是文化、学校教育、家庭教养。determinants 是影响因素。三者都能影响合作行为。",
];
const lessons = [
  [
    2,
    3,
    "两难处境",
    "dilemma 指两个需求相冲突。把 on the one hand 和 on the other hand 连起来读。",
    "deserves only the best 是愿望，wallet can only stretch so far 是预算上限。选项要同时说全两边。",
    "只复述买不买，漏掉矛盾。|只说钱包，漏掉愿望。|原文没有比较口味。",
  ],
  [
    5,
    5,
    "结论范围",
    "先分清 better（总体更好）和 nutritious（营养更好）。",
    "clear-cut 是明确的。总体没有定论，营养却明确相当。先圈题干的范围，再读转折。",
    "✓|把总体缩成健康，还误读了 under consideration 的对象。|营养相当已有定论。|没有预测谁会取代谁。",
  ],
  [
    9,
    9,
    "定位与改写",
    "用 food safety 定位，跳过讨论营养的句子。",
    "no big difference 换成 no substantial difference。先比结论，再看举例。",
    "没有比较检测惯例。|农药残留只涉及局部，文中也没给出两者残留差的结论。|Even organic growers use pesticides 直接排除。",
  ],
  [
    16,
    16,
    "比较方向",
    "圈出 may 和 smaller，再找比较对象。",
    "footprint 指环境影响。may have a smaller 对应 may impact … less。保留可能性和比较方向。",
    "把未使用相关农药的一方说成致因。|never used neonics 只指一类，不能概括所有争议农药。|✓|lower 与 as much as 方向不同。",
  ],
  [
    22,
    22,
    "观点归属",
    "定位 advocates（支持者），读完 if 引出的条件。",
    "研究和资金投入增加是条件，产量和效率显著提高是结果。选项把 money 换成 investment。",
    "技术出现和迅速见效都没提。|✓|没有健康收益。|环境影响是上文话题。",
  ],
  [
    5,
    6,
    "两面信息",
    "找到 one recent study 后再多读一句，留意 however。",
    "advantageous 提供好处，short-lived 限定持续时间。两个线索合起来才能选。",
    "✓|没有统计通常弊大于利。|研究目的和研究结果不同。|另一项研究说合作长期表现好，没说自私会转化为合作。",
  ],
  [
    10,
    10,
    "研究结论边界",
    "把 By comparing 开头的方法暂时遮住，找 researchers have found 后面的宾语。",
    "题库给 B。原文支持基因影响行为，但 overwhelming 修饰证据强度，不能量化决定程度。此题只作辨析，跳过计分。",
    "基因共享比例是研究背景。|✓|没有讨论如何鉴定生物来源。|没有直接报告两类人的具体行为差别。",
  ],
  [
    14,
    14,
    "对象辨析",
    "找到 My colleagues and I。把 identified 和 found 后面的宾语分别划出来。",
    "identified 对应 gene 和 altruistic（利他）；found 才对应变体和学龄前儿童的自私行为。题干动词决定读哪一半。",
    "后半句确有其事，但回答的是 found。|原文只锁定一个相关基因，没说决定因素。|✓|把利他行为扩大到整体性格。",
  ],
  [
    15,
    15,
    "起源与结果",
    "定位 evolutionary scientists，先找 first。",
    "relatives 对应 linked by blood，evolved first 对应 initially originated。注意 may 仍在。",
    "✓|群体多样化是背景，因果写反。|亲属关系是起点，没说合作建立血缘。|higher chances 被夸大成 guarantees。",
  ],
  [
    20,
    22,
    "从事实推论",
    "观察 entirely 前的否定，再找 schooling 和 parenting 的共同点。",
    "学校和家庭教育都会影响合作，因此可以后天培养。推论要能接在原话后，不额外增加绝对条件。",
    "双胞胎用来说明遗传有局限。|把多种影响压成天生二选一。|漏掉环境作用。",
  ],
];
const main = document.querySelector("main"),
  data = await fetch("/chapter-data").then((r) => (r.ok ? r.json() : null));
if (!data) {
  main.textContent = "当前版本没有这套隔离教学卷。";
  throw Error("Missing teaching set");
}
document.querySelector("footer").innerHTML =
  `<details><summary>题源与记录 · 南京大学自测库</summary>2026 年 6 月第一套　<a target="_blank" href="${data[0].url}">查看来源 ↗</a>　<a target="_blank" href="${data[0].pdf}">参考解析 ↗</a><p>答案字母已核对，解析文件未能逐题核对题干。讲解由 Zuno 编写，仅供学习。第 52 题只辨析。记录仅保存在当前浏览器，看过答案请选择「已看过」。</p></details>`;
const db = chapterProgress();
const save = () => localStorage.setItem(key, JSON.stringify(db));
const letters = "ABCD",
  all = lessons.map((_, i) => i);
const sentences = data.map((p) => p.txt.split(/(?<=[.!?])\s+(?=[A-Z])/));
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
const passed = (i) => db[i]?.pass === true;
const state = (i) =>
  !db[i] ? "未测" : i === 6 ? "已辨析" : passed(i) ? "独立答对" : db[i].reason;
const button = (a, t, c = "") =>
  `<button class="${c}" data-act="${a}">${t}</button>`;
const challenge = [
  ["哪项把文中没比较过的口味带入结论？", 2],
  ["哪项把已经确定的营养结论说成仍有争议？", 2],
  ["哪项与 even 引出的反例直接矛盾？", 2],
  ["哪项颠倒了地下水污染风险的比较关系，把较低写成相等？", 3],
  ["哪项给结果加上了原文未提到的速度和技术条件？", 0],
  ["哪项把另一研究的长期收益改成了行为转化？", 3],
  null,
  ["哪项借用了 found 后的事实来回答 identified？", 0],
  ["哪项把群体多样化由背景改成了结果？", 1],
  ["哪项只保留了遗传因素，忽略了后天培养？", 2],
];
let run = [],
  i,
  pick,
  proof,
  help,
  advanced = false,
  locked;
let guided = null;
function menu() {
  guided = null;
  history.replaceState(null, "", "/chapters.html");
  const traps = all.filter((n) => db[n]?.trap != null);
  const done = all.filter((n) => db[n]),
    scores = done.filter((n) => n !== 6),
    gaps = scores.filter((n) => !passed(n)),
    fresh = all.filter((n) => !db[n]);
  main.innerHTML = `<h1>阅读精讲</h1>
 ${
   traps.length
     ? `<p>干扰项辨析 · Zuno 加练　答对 ${traps.filter((n) => db[n].trap).length} / ${traps.length}　${traps
         .filter((n) => !db[n].trap)
         .map((n) => `复盘第 ${46 + n} 题`)
         .join("、")}</p>`
     : ""
 }
 ${!done.length ? '<p><a href="/">先测阅读 ›</a></p>' : ""}
 <nav>已学 ${done.length} / 10 题<span>独立答对 ${scores.filter(passed).length} / ${scores.length || "—"} 题</span></nav><progress max="10" value="${done.length}"></progress>
 ${gaps.length ? `<aside>${gaps.length} 题待复盘　${button("redo", "按薄弱点复盘 →")}</aside>` : ""}
 ${scores.length === 9 && !gaps.length ? '<section>两篇可计题均独立答对。下一步用未见过的限时整卷检查速度和稳定性。<p><a href="/">进入独立测练 →</a></p></section>' : ""}
 ${fresh.length ? `<section><nav>${button("pair", "15 分钟 · 同章对照", "go")}${button("full", "30 分钟 · 单篇精读")}${button("cross", "45 分钟 · 双篇＋排错")}</nav></section>` : ""}
 ${names.map((name, k) => `<details class="chapter" ${k === fresh[0] % 5 ? "open" : ""}><summary>0${k + 1}　${name}<small>${[k, k + 5].filter((n) => db[n]).length} / 2</small></summary>${[k, k + 5].map((n) => button("q" + n, `${46 + n}　${n < 5 ? "有机农业" : "合作行为"}　·　${state(n)} ›`, "wide")).join("")}</details>`).join("")}
 <details><summary>怎样算独立答对？</summary><p>首次选对、找到关键句、未看提示并确认有把握。重做保留首答记录。</p></details>`;
  scrollTo(0, 0);
}
function start(list, mode = false) {
  advanced = mode;
  locked = null;
  run = list;
  i = run.shift();
  pick = proof = null;
  help = false;
  render();
  scrollTo(0, 0);
}
function render(result) {
  const [a, b, title, hint, why, traps] = lessons[i],
    part = Math.floor(i / 5),
    q = data[part].qs[i % 5],
    lines = sentences[part];
  main.innerHTML = `<small>${guided != null ? "第 " + (guided + 1) + " 章 · " + names[guided] + "　/　" : ""}2026.06 第一套 · 第 ${i + 46} 题 ${i === 6 ? "· 仅辨析" : ""}</small>
 <h2>${esc(q.q)}</h2>
 ${result ? "" : button("hint", "看解题提示")}${help && !result ? `<aside>${hint}</aside>` : ""}
 <article><p>${result ? "黄色为参考证据" : "点选一句原文作为依据"}</p>${lines.map((s, j) => `${j && j % 5 === 0 ? "<br><br>" : ""}${result ? (j >= a && j <= b ? "<mark>" + esc(s) + "</mark>" : esc(s)) : button("s" + j, esc(s), "line" + (proof === j ? " on" : ""))}`).join(" ")}</article>
 <strong>${esc(q.q)}</strong>
 ${q.opts.map((o, j) => button("a" + j, letters[j] + ". " + esc(o), "wide" + (pick === j ? " on" : ""))).join("")}
 <section id="answer">${
   result
     ? `<b>${result}　·　参考 ${letters[q.key]}</b><h2>${title}</h2>
 ${proof != null && (proof < a || proof > b) ? `<details><summary>对照你选的句子</summary><p>${esc(lines[proof])}</p></details>` : ""}
 <aside>${lines
   .slice(a, b + 1)
   .map(esc)
   .join(" ")}</aside><p>${why}</p>
 ${pick != null && pick !== q.key ? `<p class="mistake"><b>你的选择 ${letters[pick]}</b>　${traps.split("|")[pick]}</p>` : ""}
 <details ${db[i]?.reason === "需拆句" ? "open" : ""}><summary>基础拆句</summary><p>${basics[i]}</p></details>
 <details><summary>解题方法与干扰项</summary><p>${hint}</p>
 ${traps
   .split("|")
   .map((t, j) =>
     j === q.key
       ? ""
       : `<p><b>${letters[j]} ${pick === j ? "你的选择" : ""}</b>　${t}</p>`,
   )
   .join("")}
 </details>
 ${button("next", run.length ? "下一题 →" : "查看章节反馈", "go")}`
     : `<div id="info">${proof == null ? "还没标出证据" : "已选证据句 " + (proof + 1)}</div><nav>${button("sure", "有把握，提交", "go")}${button("guess", "猜的")}${button("seen", "已看过")}${button("skip", "读不懂，跟我拆句")}</nav>`
 }</section>`;
  if (result) {
    main
      .querySelectorAll('[data-act^="a"]')
      .forEach((x) => (x.disabled = true));
    document.querySelector("#answer").scrollIntoView();
  }
}
document.querySelector("#home").onclick = menu;
main.onclick = (e) => {
  const act = e.target.dataset.act;
  if (!act) return;
  const fresh = all.filter((n) => !db[n]),
    k = fresh[0] % 5;
  if (act === "pair") return start([k, k + 5].filter((n) => !db[n]));
  if (act === "full")
    return start(
      fresh.filter((n) => Math.floor(n / 5) === Math.floor(fresh[0] / 5)),
    );
  if (act === "cross") return start(fresh, true);
  if (act === "redo")
    return start(all.filter((n) => db[n] && !passed(n) && n !== 6));
  if (act === "next") {
    if (run.length) return start(run, advanced);
    if (guided == null) return menu();
    const pair = [guided, guided + 5];
    main.innerHTML = `<section><small>本章反馈 · 第 ${guided + 1} 章</small><h1>${names[guided]}</h1>
    ${pair.map((n) => `<p><strong>第 ${46 + n} 题 · ${state(n)}</strong><br>${lessons[n][4]}</p>`).join("")}
    <p>下一步 · 独立短练</p><a class="return-plan" href="/">回到阅读计划 →</a></section>`;
    scrollTo(0, 0);
    return;
  }
  if (act.startsWith("trap")) {
    const ok = Number(act.slice(4)) === challenge[i][1];
    db[i].trap = ok;
    save();
    render(
      locked +
        " · 排错" +
        (ok ? "正确" : "待巩固") +
        "（应排 " +
        letters[challenge[i][1]] +
        "）",
    );
    return;
  }
  if (act === "hint") {
    help = true;
    render();
    return;
  }
  const j = Number(act.slice(1));
  if (act[0] === "q") return start([j]);
  if (/^[sa]\d+$/.test(act)) {
    if (act[0] === "s") proof = j;
    else pick = j;
    main
      .querySelectorAll('[data-act^="' + act[0] + '"]')
      .forEach((x) => x.classList.toggle("on", x === e.target));
    document.querySelector("#info").textContent =
      proof == null ? "还没标出证据" : "已选证据句 " + (proof + 1);
    return;
  }
  if (act !== "skip" && pick == null) {
    document.querySelector("#info").textContent = "请先选择一个选项";
    return;
  }
  const [a, b, title] = lessons[i],
    correct = data[Math.floor(i / 5)].qs[i % 5].key === pick;
  const reason =
    act === "skip"
      ? "需拆句"
      : !correct
        ? "答错 · " + title
        : act === "seen"
          ? "已看过"
          : help
            ? "提示后答对"
            : act === "guess"
              ? "猜对待验"
              : proof == null || proof < a || proof > b
                ? "答对 · 证据待核"
                : "独立答对";
  const prior = db[i];
  db[i] ??= { pick, proof, reason, pass: i !== 6 && reason === "独立答对" };
  save();
  locked = prior
    ? "重练 · " + (correct ? "答对" : "再看原文")
    : i === 6
      ? "仅辨析"
      : reason;
  if (advanced && challenge[i] && !prior && act !== "skip") {
    main.querySelectorAll("[data-act]").forEach((x) => (x.disabled = true));
    document.querySelector("#answer").innerHTML =
      "<b>Zuno 加练 · 排除干扰项</b><p>" +
      challenge[i][0] +
      "</p><nav>" +
      [...letters].map((l, j) => button("trap" + j, l)).join("") +
      "</nav>";
    return;
  }
  render(locked);
};
const request = location.hash.match(/^#lesson-([0-4])$/);
if (location.hash === "#challenge" && all.some((n) => !db[n])) {
  start(
    all.filter((n) => !db[n]),
    true,
  );
} else if (request) {
  guided = Number(request[1]);
  const pending = [guided, guided + 5].filter((n) => !db[n]);
  if (pending.length) start(pending);
  else menu();
} else menu();
