export const hasChapters = true;
export const chapterNames = [
  "合并两条线索",
  "判断结论范围",
  "定位同义改写",
  "辨别方向与因果",
  "分清谁说了什么",
];
export const chapterKey =
  "zuno.chapters.1." +
  (document.querySelector("[name=zuno-user]")?.content || "local");
export function chapterProgress() {
  return hasChapters
    ? JSON.parse(localStorage.getItem(chapterKey) || "{}")
    : {};
}
const shortTips = [
  "Her bag is light.　描述包的重量时，light 表示轻。先看它形容的东西。",
  "meet the cost of travel　把 meet 和 cost 一起读，表示承担旅费。",
  "The girl who called Tim won the prize.　先遮住 who called Tim，剩下 The girl won the prize。获奖的是女孩。",
  "Only members may borrow books.　先圈 only。只有会员可以借书，非会员不能借。",
];
export function shortReport(p) {
  const missed = p.screen.filter(([, ok]) => !ok);
  const skipped = p.screen.filter(([, , v]) => v === 2);
  return `${missed.length ? `<aside class="worked">${shortTips[p.screen.findIndex(([, ok]) => !ok)]}</aside>` : ""}<details class="brief"><summary>基础检查 · 答对 ${p.screenSize - missed.length} / ${p.screenSize}　${skipped.length ? "不确定 " + skipped.length + " 题" : "查看逐题讲解"}</summary>
  <p>每项只测了一个短句，用来选择起点。长文、听力和写译还需分别验证。</p>
  ${p.screen.map(([name, ok, v], k) => `<div class="finding"><b>${k + 1}. ${name}　${v === 2 ? "不确定" : ok ? "答对" : "答错"}</b><p>${shortTips[k]}</p></div>`).join("")}</details>`;
}
const date = (t) =>
  new Date(t).toLocaleString("zh-CN", {
    month: "numeric",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
const groups = ["语境词义", "句子结构", "转折与立场", "细节定位", "推断边界"];
const url = "/grow.html";
let model;
function diagnostic(a) {
  if (!a?.count && !a?.resume) return "";
  const recent = a.tracks.filter(t => t.started).sort((l,r) =>
    r.evidence.at(-1)[2] - l.evidence.at(-1)[2])[0];
  const pending = a.tracks.filter(t => t.due).sort((l,r) => l.due - r.due)[0];
  const focus = pending || recent;
  const when = pending ? ' · '+date(pending.due)+' 起' : '';
  return `<section class="diagnostic">
    <h3>动态测评</h3>
    ${focus ? '<p><b>'+focus.name+'</b>　'+focus.status+when+'</p>' : ''}
    <details><summary>查看六项能力与选题依据</summary>
    ${a.next?'<a href="/grow.html#explore">继续探测 · '+a.next+'</a>':''}
    <p>${a.reason||'本轮探测已结束'}</p>
    ${a.tracks.map(t=>`<h4>${t.name} · ${t.status}</h4>
      ${t.method?`<p>${t.method.strategy} ${t.method.note}</p>`:''}
      ${t.evidence.map(([,r,at])=>`<p>${date(at)} · ${r}</p>`).join('')}`).join('')}
    </details>
  </section>`;
}
export function dashboard(p, review = false, again = false) {
  model = p;
  const { items, labels, change: c, day, active, i, screen, screenSize } = p;
  const counts = labels.map(
    (_, k) => items.filter((a) => a.state === k).length,
  );
  const post = again ? null : p.post,
    pre = again ? null : p.pre;
  const aim = Math.max(8, (pre ?? 0) + 2);
  const step =
    post != null || (active && day >= 7 && p.canPost) ? 2 : active ? 1 : 0;
  const item = items[i];
  const resume = p.paused ? "继续" : "开始";
  const mark = c ? items[c.i] : null;
  const target =
    p.ceiling && !again
      ? "难卷上限"
      : post != null
        ? "复测 " + post + "/10"
        : "复测目标 " + aim + "/10";
  const retest =
    '<button class="zprimary" ' +
    (location.pathname === "/" ? 'data-c="start"' : "data-posttest") +
    ">开始复测 · " +
    p.limit +
    " 分钟 →</button>";
  const next =
    active && p.canPost && day >= 7 && !p.paused
      ? "<b>两篇 · 10 题</b>" + retest
      : active && item
        ? "<b>" +
          p.mode +
          " · " +
          item.name +
          '</b><div><input aria-label="本次练习分钟" id="growTime" type="number" min="1" max="120" value="' +
          p.minutes +
          '"> 分钟 <button class="goGrow">' +
          resume +
          "短练 →</button></div>"
        : active
          ? "<b>" +
            (items.every((a) => a.empty)
              ? "待补新题"
              : items.some((a) => a.due && !a.empty)
                ? "下次验证　" +
                  date(
                    Math.min(
                      ...items
                        .filter((a) => a.due && !a.empty)
                        .map((a) => a.due),
                    ),
                  )
                : "本次已练完") +
            "</b>" +
            (p.canPost ? retest : "")
          : p.ceiling
            ? review
              ? '<a href="/">查看本轮结果 →</a>'
              : again
                ? ""
                : '<b>已到难卷上限</b><button class="zprimary" data-c="again">换一套新卷 →</button>'
            : post != null
              ? review
                ? '<a href="/">查看本轮结果 →</a>'
                : ""
              : !review
                ? ""
                : '<a href="/">查看备考计划</a>';
  const untouched = counts[4] === items.length;
  return `<section class="zpanel" aria-label="仔细阅读掌握度">
 ${diagnostic(p.adaptive)}
 <div class="zrow"><h2>短练掌握度</h2><a href="/words.html">大纲词表 ↗</a></div>

 ${!p.ceiling && (active || review || pre != null) ? `<div class="zroute">${[p.hard ? "难卷前测" : pre == null ? "前测 10 题" : "前测 " + pre + "/10", day ? "练弱项 · " + (day > 7 ? "第 " + day : day + "/7") + " 天" : "练弱项", target].map((t, k) => '<span class="' + (step === k ? "zactive" : "") + '"><i>' + (step > k ? "✓" : k + 1) + "</i>" + t + "</span>").join("<hr>")}</div>` : ""}
 <div class="zrow mastery-head"><h3>${untouched ? "未测 · " + items.length + " 项" : "独立通过　" + counts[0] + " / " + items.length}</h3><button data-evidence="all">全部目标 ›</button></div>
 <div class="zbar" aria-hidden="true">${counts.map((n, k) => ('<i class="zs' + k + '"></i>').repeat(n)).join("")}</div>
 ${untouched ? "" : `<div class="zlegend">${counts.map((n, k) => '<button data-evidence="' + k + '"><i class="zs' + k + '"></i><span>' + labels[k] + "</span><b>" + n + "</b></button>").join("")}</div>`}
 ${mark ? `<button class="zchange" data-evidence="all"><b>${p.today ? "今日新增 " + p.today + " 项　" : ""}${mark.name}</b><span>${c.from === c.to ? "再次验证通过" : c.from + " → " + c.to}</span></button>` : ""}
 ${next ? '<div class="zrow zaction">' + next + "</div>" : ""}
 <details class="mastery-info"><summary>掌握标准</summary><p>两次独立答对同一目标的新题，间隔至少 24 小时。提示、重做、精讲和长文测验不计入。</p></details>
 ${hasChapters ? `<a class="shelf" href="/chapters.html">真题精讲 <span>${Object.keys(chapterProgress()).length} / 10 题 ›</span></a>` : ""}
 </section>`;
}
document.addEventListener("click", async (e) => {
  const test = e.target.closest("[data-posttest]");
  if (test) {
    test.disabled = true;
    try {
      const r = await fetch("/lab", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "sprint",
          op: "start",
          rev: model.rev,
          minutes: model.limit,
        }),
      });
      if (!r.ok) throw Error((await r.json()).error);
      location.assign("/");
    } catch (err) {
      test.textContent = err.message;
      test.disabled = false;
    }
    return;
  }

  if (e.target.closest(".goGrow")) {
    const m = document.querySelector("#growTime");
    if (!m.value || !m.reportValidity()) {
      m.focus();
      return;
    }
    location.assign(url + "#" + m.value);
  }
  const b = e.target.closest("[data-evidence]");
  if (!b) return;
  const k = b.dataset.evidence;
  const dialog = document.createElement("dialog");
  dialog.className = "zevidence";
  const rows = model.items.filter((a) => k === "all" || a.state === +k);
  dialog.innerHTML =
    '<div class="zrow zevhead2"><h2>' +
    (model.labels[k] || "本轮目标") +
    " · " +
    rows.length +
    '</h2><button class="zclose" aria-label="关闭">关闭 ×</button></div>' +
    rows
      .map(
        (
          a,
        ) => `<article><div class="zrow zevhead"><b>${a.name}</b><span class="zstate"><i class="zs${a.state}"></i>${a.gap || model.labels[a.state]}</span></div><div class="zmeta">${groups[a.group]} · <a href="/words.html#${a.word === "linked" ? "link" : a.word}">${a.word}<span>　PDF ${a.source.replace("-", " 页 · 第 ")} 行 ↗</span></a></div>
 ${model.items[model.i] === a ? "<strong>优先练　" + model.reason + "</strong>" : ""}
 ${a.evidence.map(([at, out, n]) => '<div class="zevrow"><span>' + date(at) + "</span>　情境 " + n + " · " + out + "</div>").join("")}
 ${a.first ? '<div class="zevrow">首次独立通过　' + date(a.first) + "</div>" : ""}
 <div class="znext">下一步　<b>${a.empty ? "待补新题" : a.due ? "换题验证 · " + date(a.due) : a.state === 3 ? "回补" + a.gap : a.state === 2 ? "撤提示换题" : a.gap ? "定位卡点" : "独立试做"}</b></div></article>`,
      )
      .join("");
  document.body.append(dialog);
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();
});

// Primary destinations stay in the same slots across study areas.
export function navigation(area) {
  const header = document.querySelector("header");
  header.innerHTML = `<div class="bar">
    <a class="brand" href="/" aria-label="Zuno 首页"><img src="/reader.svg" alt="Zumi" title="Zumi"><span>Zuno<small>四级备考</small></span></a>
    <nav aria-label="主要导航">
      <a href="/" data-area="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0zM12 6v14"/></svg>备考计划</a>
      <a href="/review.html" data-area="review"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/></svg>全科复习</a>
      <a href="/#source" data-area="source"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20V5h5v15zM9 6h4v14H9zm5-1 4-1 4 15-4 1zM4 9h3"/></svg>资料库</a>
      <a href="/review.html#records" data-area="records"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v6l4 2"/></svg>学习记录</a>
    </nav>
    <div class="site-tools"><button id="tour">新手指南</button><button id="lookup">查词</button></div>
  </div>`;
  guide(header);
  header
    .querySelector('[data-area="' + area + '"]')
    .setAttribute("aria-current", "page");
}

const tourSteps = [
  {
    url: "/",
    sel: ".fast-track summary",
    act: "展开「长文限时测验」",
    title: "已经能读长文？",
    text: "展开后不会计时。",
  },
  {
    url: "/",
    sel: ".fast-track .choice button:not(.on)",
    spot: ".fast-track .choice",
    act: "点一个没选中的时限",
    title: "给自己留多久？",
    text: "正式前测开始后，暂离也计时。",
  },
  {
    url: "/",
    sel: ".brief.rules summary",
    act: "点「测评规则」展开",
    title: "看懂测评规则",
    text: "前测只看仔细阅读。普通卷答对至少 8 题，再用难卷确认。",
  },
  {
    url: "/",
    sel: "nav [data-area='review']",
    act: "点「全科复习」",
    title: "今天练哪一科？",
    text: "",
  },
  {
    url: "/review.html",
    sel: ".course.word-course",
    act: "点「词汇」板块",
    title: "选一个分科板块",
    text: "圆环看累计练过多少。重做同一份材料，进度只算一次。",
  },
  {
    url: "/review.html#word",
    sel: "nav [data-area='records']",
    act: "点「学习记录」",
    title: "练过的题去哪儿看？",
    text: hasChapters
      ? "练习量与独立通过分开记录。"
      : "在这里回看交卷记录和加入复习的词。",
  },
  {
    url: "/review.html#records",
    sel: hasChapters ? ".report-heading a[href='#plan']" : "main .hub-back",
    act: hasChapters ? "点「测评与计划」" : "点「全科复习」",
    title: hasChapters ? "按目标安排练习" : "回到选科页",
    text: hasChapters
      ? "目标和剩余时间会改变每周题量。"
      : "阅读测练单独记录，其他板块从这里进入。",
  },
  {
    url: hasChapters ? "/review.html#plan" : "/review.html",
    sel: "nav [data-area='source']",
    act: "点「资料库」",
    title: "核对资料来源",
    text: hasChapters ? "查原卷、解析和大纲词表。" : "这里可以查试用词表。",
  },
  {
    url: "/#source",
    sel: "nav [data-area='home']",
    act: "点「备考计划」",
    title: "回到阅读起点",
    text: "",
  },
  {
    url: "/",
    sel: "#begin-plan",
    act: "点主按钮开始第一步",
    title: "开始第一步",
    text: "先选开始日期和时间，计划会自动保存。",
  },
];

const recordSteps = [
  {
    sel: ".full-breakdown > summary",
    title: "我学了多少？",
    act: "点「各题型与词汇进度」",
  },
  {
    sel: ".attempts > summary",
    title: "我进步了吗？",
    act: "点「单次成绩与复测条件」",
  },
  {
    sel: ".mock-rules > summary",
    title: "我准备好了吗？",
    act: "展开整卷达标条件",
  },
];

// Guide actions use the controls available at this point in the learner's
// own course. Never select an answer or start a countdown on their behalf.
function homeAction() {
  if (document.querySelector(".fast-track") && document.querySelector(tourSteps.at(-1).sel)) return tourSteps.at(-1);
  if (document.querySelector(".start-guide .coach"))
    return {
      sel: ".start-guide .brief:not(.rules) > summary",
      title: "看短句检查结果",
      text: "短句已做完。先看哪句卡住了，再用新句跟练。",
      act: "点「基础检查」",
    };
  if (document.querySelector(".start-guide .rules"))
    return {
      sel: ".start-guide .rules > summary",
      title: "下一步测长文",
      text: "先核对规则。只有点开始测验，才会进入倒计时。",
      act: "点「测评规则」",
    };
  return {
    sel: ".zpanel [data-evidence='all']",
    title: "查看阅读短练掌握度",
    text: "查看每项的独立作答和提示记录，再决定先练什么。",
    act: "点「全部目标」",
  };
}

function startGuide() {
  if (document.querySelector(".report-view")) return showTour(0, recordSteps);
  if (document.querySelector(".fast-track")) return showTour();
  if (document.querySelector(".start-guide"))
    return showTour(0, [homeAction()]);
  if (document.querySelector(".reading-plan,.finish"))
    return showTour(0, [
      {
        sel: ".mastery-info > summary",
        title: "怎样算独立通过？",
        text: "同一个目标，至少隔 24 小时再独立答对一道新题。",
        act: "点「掌握标准」",
      },
      homeAction(),
    ]);
  // Re-enter the original walkthrough at a visible destination.
  if (samePage("/review.html") && document.querySelector(".word-course"))
    return showTour(4);
  if (samePage("/review.html#word")) return showTour(5);
  if (samePage("/review.html#plan")) return showTour(7);
  if (samePage("/#source")) return showTour(8);
  if (samePage("/review.html#records")) return showTour(6);
  if (document.querySelector("#mock-form"))
    return showTour(0, [
      {
        sel: "#mock-form [name=name]",
        title: "记录一份整卷",
        text: "用年份和套号区分试卷。还没批改的写译可以先留待确认。",
        act: "点试卷名称",
      },
    ]);
  return showTour(0, [
    {
      sel: "nav [data-area='home']",
      title: "回到阅读任务",
      text: "从首页查看下一步，随时可以重看指南。",
      act: "点「备考计划」",
    },
  ]);
}

const samePage = (url, href = location.href) => {
  const u = new URL(url, location.origin),
    c = new URL(href, location.origin);
  return u.pathname === c.pathname && u.hash === c.hash;
};
let tourControl;

function showTour(start = 0, steps = tourSteps, reading = false) {
  const box = document.createElement("div");
  box.className = "zuno-tour";
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-labelledby", "zt-title");
  box.setAttribute("aria-describedby", "zt-text");
  box.innerHTML = `<div class="zt-veil" aria-hidden="true"><div></div><div></div><div></div><div></div></div>
  <div class="zt-spot" aria-hidden="true"></div>
  <section class="zt-card">
    <div class="zt-body" aria-live="polite">
      <div class="zt-head"><strong id="zt-step"></strong><button class="zt-skip">跳过</button></div>
      <h2 id="zt-title"></h2>
      <p id="zt-text"></p>
    </div>
    <footer><button class="zt-prev">上一步</button><span class="zt-hint"></span></footer>
  </section>
  <div class="zt-read" hidden>

    <div class="zt-actions"><button class="zt-end">结束引导</button><button class="zt-continue">看完了，继续 →</button></div>
  </div>`;
  document.body.append(box);
  const spot = box.querySelector(".zt-spot"),
    veil = [...box.querySelectorAll(".zt-veil div")],
    card = box.querySelector(".zt-card"),
    hint = box.querySelector(".zt-hint"),
    stepEl = box.querySelector("#zt-step"),
    title = box.querySelector("#zt-title"),
    text = box.querySelector("#zt-text"),
    prev = box.querySelector(".zt-prev");
  const dock = box.querySelector(".zt-read");
  let step = start,
    retry,
    current;
  const locate = () =>
    current && document.querySelector(current.spot || current.sel);
  function position() {
    if (!box.isConnected || !dock.hidden) return;
    const target = locate();
    if (!target || !target.getClientRects().length) return;
    const rect = target.getBoundingClientRect();
    const pad = 4,
      w = innerWidth,
      h = innerHeight,
      gap = 16,
      margin = 12;
    const l = Math.max(0, rect.left - pad),
      t = Math.max(0, rect.top - pad),
      r = Math.min(w, rect.right + pad),
      b = Math.min(h, rect.bottom + pad);
    Object.assign(spot.style, {
      left: l + "px",
      top: t + "px",
      width: r - l + "px",
      height: b - t + "px",
    });
    Object.assign(veil[0].style, {
      left: "0px",
      top: "0px",
      width: w + "px",
      height: t + "px",
    });
    Object.assign(veil[1].style, {
      left: "0px",
      top: b + "px",
      width: w + "px",
      height: Math.max(0, h - b) + "px",
    });
    Object.assign(veil[2].style, {
      left: "0px",
      top: t + "px",
      width: l + "px",
      height: Math.max(0, b - t) + "px",
    });
    Object.assign(veil[3].style, {
      left: r + "px",
      top: t + "px",
      width: Math.max(0, w - r) + "px",
      height: Math.max(0, b - t) + "px",
    });
    const clamp = (v, min, max) => Math.max(min, Math.min(v, max));
    const cardW = Math.min(326, w - 2 * margin);
    card.style.width = cardW + "px";
    card.style.maxHeight = h - 2 * margin + "px";
    const cardH = card.offsetHeight;
    const cx = rect.left + rect.width / 2,
      cy = rect.top + rect.height / 2;
    const right = w >= 740 && w - rect.right - gap - margin >= cardW;
    const below = h - rect.bottom >= cardH + gap + margin;
    const above = rect.top >= cardH + gap + margin;
    let x, y, side;
    if (right) {
      x = rect.right + gap;
      y = clamp(cy - cardH / 2, margin, h - cardH - margin);
      side = "right";
    } else if (below || !above) {
      x = clamp(cx - cardW / 2, margin, w - cardW - margin);
      y = below ? rect.bottom + gap : h - cardH - margin;
      side = below ? "below" : "float";
    } else {
      x = clamp(cx - cardW / 2, margin, w - cardW - margin);
      y = rect.top - cardH - gap;
      side = "above";
    }
    card.style.left = x + "px";
    card.style.top = y + "px";
    card.dataset.side = side;
    card.style.setProperty(
      "--arrow",
      (side === "right"
        ? clamp(cy - y, 22, cardH - 22)
        : clamp(cx - x, 22, cardW - 22)) + "px",
    );
  }
  function showResult(index, anchor) {
    clearTimeout(retry);
    step = index;
    box.classList.add("reading");
    box.hidden = false;
    dock.hidden = false;
    box.setAttribute("aria-label", "查看操作结果");
    box.removeAttribute("aria-labelledby");
    box.removeAttribute("aria-describedby");
    dock.querySelector(".zt-continue").focus({ preventScroll: true });
    if (anchor)
      requestAnimationFrame(() => {
        if (dock.hidden || !box.isConnected) return;
        const el = document.querySelector(anchor);
        if (el) window.scrollBy(0, el.getBoundingClientRect().top - 86);
      });
  }
  function update(tries = 0) {
    dock.hidden = true;
    box.classList.remove("reading");
    box.setAttribute("aria-labelledby", "zt-title");
    box.setAttribute("aria-describedby", "zt-text");
    clearTimeout(retry);
    if (!box.isConnected) return;
    const s = steps[step] === tourSteps.at(-1) ? homeAction() : steps[step];
    const action = document.querySelector(s.sel);
    // Backtracking to a disclosure should always leave it ready to open.
    if (action?.matches("summary")) action.parentElement.open = false;
    if (action?.closest(".fast-track .choice"))
      action.closest("details").open = true;
    current = s;
    const target = locate();
    if (!target || !target.getClientRects().length) {
      box.hidden = true;
      if (tries >= 40) return finish();
      retry = setTimeout(() => update(tries + 1), 50);
      return;
    }
    box.hidden = false;
    const label = steps === recordSteps ? "学习记录" : "Zuno 新手引导";
    stepEl.textContent = `${label} · ${step + 1} / ${steps.length}`;
    title.textContent = s.title;
    text.textContent = target.dataset.tourNote || s.text;
    text.hidden = !text.textContent;
    hint.textContent = s.act;
    prev.disabled = step === 0;
    card.querySelector(".zt-body").scrollTop = 0;
    target.scrollIntoView({ block: "center" });
    position();
    requestAnimationFrame(position);
  }
  const control = {};
  const move = (i) => {
    if (i < 0 || i >= steps.length) return finish();
    const s = steps[i];
    if (s.url && !samePage(s.url)) {
      localStorage.setItem("zuno-tour-resume", String(i));
      return location.assign(s.url);
    }
    step = i;
    update();
  };
  const onClick = (e) => {
    if (
      !box.isConnected ||
      box.hidden ||
      !dock.hidden ||
      e.target.closest(".zt-card")
    )
      return;
    if (!e.target.closest(current.sel)) return;
    const next = step + 1;
    if (next >= steps.length) return finish();
    if (e.target.closest("a[href]") || e.target.closest(".word-course")) {
      localStorage.setItem("zuno-tour-resume", "read:" + next);
      return;
    }
    showResult(step, current.spot || current.sel);
  };
  const onKey = (e) => {
    if (e.key === "Escape") finish();
  };
  const ro = new ResizeObserver(position);
  ro.observe(card);
  const cleanup = () => {
    clearTimeout(retry);
    ro.disconnect();
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("scroll", position, true);
    window.removeEventListener("resize", position);
  };
  function finish() {
    localStorage.removeItem("zuno-tour-resume");
    cleanup();
    box.remove();
    if (tourControl === control) tourControl = null;
  }
  dock.querySelector(".zt-end").onclick = finish;
  dock.querySelector(".zt-continue").onclick = () => move(step + 1);
  prev.onclick = () => move(step - 1);
  box.querySelector(".zt-skip").onclick = finish;
  tourControl = control;
  control.jump = (i, reading) => (reading ? showResult(i - 1) : move(i));
  document.addEventListener("click", onClick, true);
  document.addEventListener("keydown", onKey);
  window.addEventListener("scroll", position, true);
  window.addEventListener("resize", position);
  control.jump(start, reading);
}

function guide(header) {
  const launch = header.querySelector("#tour");
  const key = "zuno-guide-v1";
  if (!localStorage.getItem(key)) launch.classList.add("fresh-guide");
  launch.onclick = () => {
    localStorage.setItem(key, "1");
    launch.classList.remove("fresh-guide");
    if (!tourControl) startGuide();
  };
  setInterval(() => {
    const raw = localStorage.getItem("zuno-tour-resume");
    if (raw == null || document.hidden) return;
    const reading = raw.startsWith("read:");
    const pending = Number(reading ? raw.slice(5) : raw);
    if (reading && pending < 1) return;
    if (!Number.isInteger(pending) || !tourSteps[pending]) return;
    if (!samePage(tourSteps[pending].url)) return;
    localStorage.removeItem("zuno-tour-resume");
    localStorage.setItem(key, "1");
    launch.classList.remove("fresh-guide");
    if (tourControl) tourControl.jump(pending, reading);
    else showTour(pending, tourSteps, reading);
  }, 80);
}
