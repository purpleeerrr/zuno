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
          "练习 →</button></div>"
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
            : (!review && screen.length < screenSize
                ? ""
                : screen.length < screenSize
                  ? '<a class="zsecondary" href="' +
                    url +
                    '#diagnose">' +
                    (screen.length ? "继续小测" : "基础小测") +
                    " · " +
                    screenSize +
                    " 题</a>"
                  : "<b>" +
                    (p.suggested
                      ? "优先练 · " + p.suggested
                      : "基础小测 " + screen.length + "/" + screenSize) +
                    "</b>") +
              (review
                ? '<a class="zprimary" href="/">先选时长，做阅读前测 →</a>'
                : "");
  return `<section class="zpanel" aria-label="仔细阅读掌握度">
 <div class="zrow"><h2>原创阅读</h2><a href="/words.html">试用词表 ↗</a></div>
 <div class="zroute">${[p.hard ? "难卷前测" : pre == null ? "前测 10 题" : "前测 " + pre + "/10", day ? "练弱项 · " + (day > 7 ? "第 " + day : day + "/7") + " 天" : "练弱项", target].map((t, k) => '<span class="' + (step === k ? "zactive" : "") + '"><i>' + (step > k ? "✓" : k + 1) + "</i>" + t + "</span>").join("<hr>")}</div>
 <div class="zrow"><h3>独立通过　${counts[0]} / ${items.length}</h3><button data-evidence="all">全部目标 ›</button></div>
 <div class="zbar" aria-hidden="true">${counts.map((n, k) => ('<i class="zs' + k + '"></i>').repeat(n)).join("")}</div>
 <div class="zlegend">${counts.map((n, k) => '<button data-evidence="' + k + '"><i class="zs' + k + '"></i><span>' + labels[k] + "</span><b>" + n + "</b></button>").join("")}</div>
 ${mark ? `<button class="zchange" data-evidence="all"><b>${p.today ? "今日新增 " + p.today + " 项　" : ""}${mark.name}</b><span>${c.from === c.to ? "再次验证通过" : c.from + " → " + c.to}</span></button>` : ""}
 ${next ? '<div class="zrow zaction">' + next + "</div>" : ""}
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
        ) => `<article><div class="zrow zevhead"><b>${a.name}</b><span class="zstate"><i class="zs${a.state}"></i>${a.gap || model.labels[a.state]}</span></div><div class="zmeta">${groups[a.group]} · <a href="/words.html#${a.word === "linked" ? "link" : a.word}">${a.word}<span>　词条 ${a.source.replace("-", " 页 · 第 ")} 行 ↗</span></a></div>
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
    <a class="brand" href="/" aria-label="Zuno 首页"><img src="/reader.svg" alt="Zumi" title="Zumi"><span>Zuno<small>Grow at your own pace.</small></span></a>
    <nav aria-label="主要导航">
      <a href="/" data-area="home"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 5q4-2 9 1 5-3 9-1v15q-4-2-9 0-5-2-9 0zM12 6v14"/></svg>阅读测练</a>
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

function guide(header) {
  const launch=header.querySelector("#tour");
  const key="zuno-guide-v1";
  if(!localStorage.getItem(key)) launch.classList.add("fresh-guide");
  launch.onclick=()=>{
    const box=document.createElement("dialog");
    box.className="tour";
    const steps=[
      ["我是 Zumi，今天想怎么开始？","选一个适合你现在的起点。",[
       ["/grow.html#diagnose","先体验一下","基础小测 · 4 题"],
       ["/","测阅读水平","选时长 · 2 篇 10 题"],
       ["/review.html","直接练一科","词汇、翻译、写作"]]],
      ["卡住了，就点「给我提示」","词汇练习先自己猜，再把四个选项缩到两个。还没想通就看示范。下次换个句子，再试着独立答对。", [["/review.html#word","试试核心词","每组 5 词"]]],
      ["下次接着练","全科练习点「保存并返回」。圆环显示练过多少，阅读面板显示独立掌握情况。限时测验暂离仍会计时。",[["/review.html#records","学习记录","查看结果、管理手动复习"]]]
    ];
    let i=0;
    function draw(){
      const [title,copy,links]=steps[i];
      box.innerHTML=`<div class="zrow"><img width="52" src="/reader.svg" alt="Zumi"><b>新手指南　${i+1} / 3</b><button id="skip">关闭 ×</button></div><h2>${title}</h2><p>${copy}</p>${links.map(([url,name,sub])=>`<a href="${url}"><b>${name} ›</b><span>${sub}</span></a>`).join("")}<div class="zrow"><button id="prev">${i?"上一步":"跳过"}</button><button class="primary" id="forward">${i===2?"知道了":"下一步 →"}</button></div>`;
      box.querySelector("#skip").onclick=()=>box.close();
      box.querySelector("#prev").onclick=()=>{if(!i)return box.close();i--;draw()};
      box.querySelector("#forward").onclick=()=>{if(i===2)return box.close();i++;draw()};
      box.querySelectorAll("a").forEach(a=>a.onclick=()=>box.close());
    }
    document.body.append(box); draw();box.onclose=()=>box.remove();box.showModal();
    localStorage.setItem(key,"1");launch.classList.remove("fresh-guide");
  };
}
