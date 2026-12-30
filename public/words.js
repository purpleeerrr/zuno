import { navigation } from "./panel.js";
navigation("source");
const main = document.querySelector("main");
const escape = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const from = new URL(document.referrer || location.origin);
const parent = from.origin === location.origin && from.pathname === "/review.html"
  ? "/review.html" : "/#source";
let page = 1,
  rev,
  q = decodeURIComponent(location.hash.slice(1)),
  busy = false;
main.innerHTML =
  '<div class="zstudy"><a id="back" href="/#source">‹ 返回资料库</a><h2>四级大纲 · 识义练习</h2><a href="/review.html#word">去练核心词 →</a><form><input type="search" placeholder="单词、异拼、派生词或 PDF 页码" aria-label="搜索词表"><button class="zprimary">查找</button></form><div id="list"></div></div>';
const back = main.querySelector("#back");
if (document.referrer && from.origin === location.origin) {
  back.href = parent;
  back.textContent = "‹ 返回上一页";
}
back.onclick = event => {
  if (from.origin===location.origin && document.referrer && history.length>1 &&
      ["/","/review.html","/index.html"].includes(from.pathname) && !event.metaKey && !event.ctrlKey) {
    event.preventDefault();
    history.back();
  }
};
async function call(args) {
  const r = await fetch("/lab", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ rev, ...args }),
  });
  const d = await r.json();
  if (!r.ok) throw Error(d.error);
  rev = d.rev;
  return d;
}
function fail(e) {
  const t = document.querySelector("#toast");
  t.hidden = false;
  t.textContent = e.message;
}
async function show() {
  if (busy) return;
  busy = true;
  try {
    const d = await call({ action: "outline", query: q, page });
    const pages = Math.ceil(d.count / 20);
    document.querySelector("#list").innerHTML =
      `<div class="zrow"><b>${q ? "匹配 " + d.count + " 行" : d.size + " 行 · " + d.words + " 个可练拼写"}</b>
 <a target="_blank" rel="noreferrer" href="https://cet.neea.edu.cn/res/Home/1704/55b02330ac17274664f06d9d3db8249d.pdf#page=20">大纲原表 ↗</a></div>
 ${d.rows.map((r) => `<div class="zword"><div class="zrow"><b>${escape(r.raw)}</b><button data-pin="${r.word}">＋ 加入复习</button></div><div>${r.band} · 样本 ${r.frequency}/32 篇 · PDF 第 ${r.p} 页 · 第 ${r.row} 行</div><details><summary>核对词义与相关词</summary>${escape(r.meaning)}${r.derived.length ? r.related.map((v) => '<div class="zword"><div class="zrow"><strong>' + escape(v.raw) + '</strong><button data-pin="' + v.word + '">＋ 加入复习</button></div>' + escape(v.meaning) + "</div>").join("") : ""}</details></div>`).join("")}
 <div class="zrow">${page > 1 ? '<button data-page="-1">上一页</button>' : ""}${pages ? page + " / " + pages : "未找到匹配词"}${page < pages ? '<button data-page="1">下一页</button>' : ""}</div>
 <div class="zword">2016 版词表无星标行 · 释义按拼写合并 · ECDICT</div>`;
    for(const el of main.querySelectorAll("[data-pin]")) if(d.pins?.includes(el.dataset.pin)){
      el.dataset.added="yes";el.textContent="撤销加入";
    }
    window.scrollTo(0, 0);
  } catch (e) {
    fail(e);
  } finally {
    busy = false;
  }
}
main.onsubmit = (e) => {
  e.preventDefault();
  q = main.querySelector("input").value.trim();
  page = 1;
  show();
};
main.onclick = async (e) => {
  const b = e.target;
  if (b.dataset.page) {
    page += +b.dataset.page;
    show();
  }
  if (b.dataset.pin && !busy) {
    busy = true;
    try {
      const d = await call({
        action: "practice",
        op:b.dataset.added?"unpin":"pin",
        word: b.dataset.pin,
      });
      if (!d.word) throw Error("当前无法修改复习计划");
      for(const el of main.querySelectorAll("[data-pin]")) if(el.dataset.pin===b.dataset.pin){
        el.dataset.added=d.pinned?"yes":"";
        el.textContent=d.pinned?"撤销加入":"＋ 加入复习";
      }
    } catch (e) {
      fail(e);
    } finally {
      busy = false;
    }
  }
};
main.querySelector("input").value = q;
await show();

document.querySelector("#lookup").onclick = () =>
  main.querySelector("input").focus();
