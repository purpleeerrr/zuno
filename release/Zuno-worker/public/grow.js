import { dashboard } from "./panel.js";
const root = document.querySelector("main"),
  toast = document.querySelector("#toast");
let data,
  busy = false;
const btn = (op, t, cls = "", v = "") =>
  `<button class="${cls}" data-op="${op}" data-value="${v}">${t}</button>`;
function render() {
  const a = data.screening ? data : data.task,
    p = data.panel;
  if (!a || a.paused) {
    root.innerHTML =
      '<div class="zstudy"><div class="zrow"><h2>' +
      (a?.paused ? "已保存进度" : p.active ? "本次练习完成" : "小测完成") +
      '</h2><a href="/">返回阅读 →</a></div>' +
      (!p.active
        ? p.screen
            .map(
              ([name, right]) =>
                '<div class="zrow zword">' +
                name +
                "<b>" +
                (right ? "✓" : "再练") +
                "</b></div>",
            )
            .join("") + '<a class="zprimary" href="/">阅读前测 · 10 题 →</a>'
        : "") +
      "</div>" +
      dashboard(p);
    return;
  }
  const screen = !!data.screening;
  const phase = a.probe ? "补基础" : a.help ? "给帮助" : a.phase;
  const wrong = !screen && !a.feedback && a.selected != null;
  const stages = [
    "自己试",
    a.probe ? "补基础" : "给帮助",
    "撤提示",
    "隔日验证",
  ];
  root.innerHTML = `<section class="zstudy">
 <div class="zrow">${screen ? "<b>基础小测　" + data.index + " / " + p.screenSize + "</b>" : "<b>第 " + (a.count + (a.feedback ? 0 : 1)) + ' 题　<span id="left"></span></b>'}${btn("pause", "暂停并保存", "zquiet")}</div>
 ${screen ? "" : '<div class="zsteps">' + stages.map((t, k) => '<span class="' + (phase === t ? "here" : "") + '">' + (k + 1) + " " + t + "</span>").join("") + "</div>"}
 ${a.probe ? "<strong>基础探测 · " + a.name + "</strong>" : ""}<div class="zline">${a.line.replace(/\*([^*]+)\*/g, "<mark>$1</mark>")}</div>
 ${a.demo ? '<div class="zfeedback">' + a.demo + "</div>" : ""}
 <h3>${a.q}</h3>
 ${a.opts.map((t, k) => (a.feedback ? '<div class="zopt ' + (a.answer === t ? "correct" : k === a.selected ? "wrong" : "") + '">' + (a.answer === t ? "✓ " : "") + t + "</div>" : btn("answer", "AB"[k] + "　" + t, "zopt " + (a.selected === k ? "wrong" : ""), k))).join("")}
 ${
   a.feedback
     ? '<div class="zrow zverdict ok"><strong>' +
       a.feedback +
       "</strong>" +
       btn("next", "下一题 →", "zprimary") +
       "</div>"
     : wrong
       ? '<div class="zverdict"><strong>未答对 · 再看高亮线索</strong></div>'
       : ""
 }
 ${
   a.feedback || screen
     ? ""
     : '<div class="zrow zactions">' +
       (a.probe
         ? ""
         : a.help < 2
           ? btn("hint", a.help ? "看示范" : "给我线索")
           : btn("reveal", "看答案")) +
       btn("seen", "见过这题") +
       btn("skip", "跳过") +
       "</div>"
 }
</section>`;
  tick();
}
async function send(op, value) {
  if (busy) return;
  busy = true;
  toast.hidden = true;
  try {
    const r = await fetch("/lab", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "grow", op, rev: data?.rev, value }),
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    data = d;
    if (op === "pause") {
      const from = new URL(document.referrer || location.origin);
      location.replace(from.origin === location.origin && from.pathname === "/review.html" ? "/review.html" : "/");
      return;
    }
    if (op !== "get") render();
  } catch (e) {
    toast.textContent = e.message;
    toast.hidden = false;
    if (!data) root.innerHTML = '<a href="/">返回阅读</a>';
  } finally {
    busy = false;
  }
}
function tick() {
  const el = document.querySelector("#left");
  if (!el) return;
  const n = Math.max(0, Math.ceil((data.task.deadline - Date.now()) / 1000));
  el.textContent = Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0");
  if (!n && !busy) send("pause");
}
root.onclick = (e) => {
  const b = e.target.closest("[data-op]");
  if (b)
    send(b.dataset.op, b.dataset.value === "" ? undefined : +b.dataset.value);
};
await send("get");
const arg = location.hash.slice(1);
if (data) {
  if (
    arg === "diagnose" &&
    data.panel.screen.length < data.panel.screenSize &&
    !data.panel.active
  )
    await send("diagnose");
  else if (+arg > 0 && data.panel.active) await send("start", +arg);
  else render();
  history.replaceState(null, "", "/grow.html");
}
setInterval(tick, 500);
