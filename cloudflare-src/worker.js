import { grow, panel } from "./growth.js";
import { findRows } from "./lex.js";
import { practice, tracks, markWordLookup, pinList } from "./practice.js";
import { sprint } from "./sprint.js";
import { manageRecords, recordList } from "./records.js";
import { summary, stats, eventText, toCsv } from "./insight.js";
import { trace } from "./trace.js";
import { loginPage, listPage, userPage } from "./admin.js";
import { makeStore, ensureSchema, sameToken } from "./d1.js";

const ASSET_NAMES = [
  "session.js", "index.html", "growth.css", "panel.js", "grow.js",
  "grow.html", "words.html", "words.js", "review.html", "review.js",
  "review.css", "agenda.js", "score.js", "score.css", "reader.svg", "pond.svg",
];
const TYPES = { js: "text/javascript", html: "text/html", css: "text/css", svg: "image/svg+xml" };
const typeFor = (name) => TYPES[name.split(".").pop()] + "; charset=utf-8";
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json;charset=utf-8" },
  });
const redirect = (location) => new Response(null, { status: 303, headers: { Location: location } });
const htmlRes = (body, status = 200) =>
  new Response(body, { status, headers: { "Content-Type": "text/html;charset=utf-8" } });

const stampFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});
const stamp = (t) => (t ? stampFmt.format(new Date(t)) : "");
const minPage = (msg) =>
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/admin.css"><body class="admin"><main class="awrap"><section class="acard"><h1>${msg}</h1><p><a href="/admin">← 回到后台</a></p></section></main></body></html>`;

function finalize(res) {
  const headers = new Headers(res.headers);
  headers.set("Cache-Control", "no-store");
  headers.set("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
}

async function asset(env, request, path, type) {
  const u = new URL(request.url);
  u.pathname = path;
  u.search = "";
  const res = await env.ASSETS.fetch(new Request(u.toString(), { method: "GET" }));
  if (!res.ok) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  if (type) headers.set("Content-Type", type);
  return new Response(res.body, { status: 200, headers });
}

async function labOf(store, id) {
  try {
    return JSON.parse((await store.body(id)) || "{}");
  } catch {
    return {};
  }
}

async function adminPeople(store, now = Date.now()) {
  const people = await store.people();
  return await Promise.all(
    people.map(async (p) => {
      const all = await store.events(p.id, { limit: 100000, order: "ASC" });
      return {
        ...p,
        summary: summary(await labOf(store, p.id), now),
        stats: stats(all),
        eventCount: all.length,
        lastAt: all.at(-1)?.at ?? null,
        lastLogin: all.filter((e) => e.type === "login_ok").at(-1)?.at ?? null,
      };
    }),
  );
}

async function adminApi(request, env, store) {
  const auth = request.headers.get("authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!env.ADMIN_TOKEN || !(await sameToken(token, env.ADMIN_TOKEN)))
    return json({ error: "需要管理员口令" }, 401);
  const path = new URL(request.url).pathname;
  if (path === "/admin/api/people" && request.method === "GET")
    return json({ people: await store.people() });
  if (path === "/admin/api/invite" && request.method === "POST") {
    const text = await request.text();
    if (text.length > 2000) throw Error("请求过长");
    const x = JSON.parse(text || "{}");
    return json(await store.invite({ label: x.label || "", batch: x.batch || "" }));
  }
  if (path === "/admin/api/revoke" && request.method === "POST") {
    const text = await request.text();
    if (text.length > 2000) throw Error("请求过长");
    const x = JSON.parse(text || "{}");
    return json({ removed: await store.revoke(String(x.id || "")) });
  }
  if (path === "/admin/api/backup" && request.method === "GET")
    return json(await store.backup());
  return json({ error: "未知接口" }, 404);
}

async function adminRoutes(request, env, store, origin, secure) {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path === "/admin.css") {
    if (request.method !== "GET") return new Response(null, { status: 405 });
    return await asset(env, request, "/admin.css", "text/css;charset=utf-8");
  }
  if (path === "/admin/login") {
    if (request.method === "GET") {
      if (await store.admin(request)) return redirect("/admin");
      const q = url.searchParams;
      return htmlRes(loginPage(q.has("invalid") ? "invalid" : q.has("missing") ? "missing" : ""));
    }
    if (request.method === "POST") {
      if (request.headers.get("origin") !== origin.origin) return new Response(null, { status: 403 });
      return await store.adminLogin(request, secure);
    }
    return new Response(null, { status: 405 });
  }
  if (path === "/admin/logout" && request.method === "POST") {
    if (request.headers.get("origin") !== origin.origin) return new Response(null, { status: 403 });
    return await store.adminLogout(request, secure);
  }
  if (!(await store.admin(request))) {
    if (request.method === "GET") return redirect("/admin/login");
    return json({ error: "需要管理员口令" }, 401);
  }
  if (path === "/admin" && request.method === "GET") {
    const now = Date.now();
    return htmlRes(listPage(await adminPeople(store, now), now));
  }
  if (path === "/admin/user" && request.method === "GET") {
    const id = url.searchParams.get("id") || "";
    const person = await store.person(id);
    if (!person) return htmlRes(minPage("没有这个试用者"), 404);
    const [all, events, lab] = await Promise.all([
      store.events(id, { limit: 100000, order: "ASC" }),
      store.events(id, { limit: 500, order: "DESC" }),
      labOf(store, id),
    ]);
    return htmlRes(
      userPage({
        person: { ...person, lastLogin: all.filter((e) => e.type === "login_ok").at(-1)?.at ?? null },
        s: summary(lab),
        stats: stats(all),
        events,
        now: Date.now(),
      }),
    );
  }
  if (path === "/admin/users.csv" && request.method === "GET") {
    const rows = await adminPeople(store);
    const csv = toCsv([
      ["备注", "批次", "码尾号", "用户ID", "当前阶段", "前测", "复测", "独立通过", "首次独立通过", "基础小测", "全科交卷", "已练词汇", "最近登录", "最近活跃", "登录次数", "事件总数", "建档时间"],
      ...rows.map((p) => {
        const s = p.summary;
        return [
          p.label, p.batch, "…" + (p.tail || ""), p.id, s.stage, s.pre ?? "", s.post ?? "",
          s.independent, s.passed, `${s.screen.done}/${s.screen.total}（对 ${s.screen.ok}）`,
          s.practice.submissions, s.practice.words, stamp(p.lastLogin), stamp(p.lastAt),
          p.stats.logins, p.eventCount, stamp(p.created),
        ];
      }),
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": 'attachment; filename="zuno-users.csv"',
      },
    });
  }
  if (path === "/admin/events.csv" && request.method === "GET") {
    const id = url.searchParams.get("id") || "";
    const rows = id
      ? await store.events(id, { limit: 100000, order: "ASC" })
      : (await store.recent(100000)).reverse();
    const cache = new Map();
    const personOf = async (sid) => {
      if (!sid) return null;
      if (!cache.has(sid)) cache.set(sid, await store.person(sid));
      return cache.get(sid);
    };
    const lines = [];
    for (const e of rows) {
      const p = await personOf(e.student);
      lines.push([
        stamp(e.at), p?.label || "未登录尝试", p?.batch || "", e.type,
        eventText(e.type, e.data || {}), e.page || "",
      ]);
    }
    const csv = toCsv([
      ["时间（北京时间）", "试用者", "批次", "事件类型", "说明", "页面/动作"],
      ...lines,
    ]);
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv;charset=utf-8",
        "Content-Disposition": `attachment; filename="zuno-events${id ? "-" + id.slice(0, 6) : ""}.csv"`,
      },
    });
  }
  return htmlRes(minPage("页面不存在"), 404);
}

async function handle(request, env) {
  if (!env.ZUNO_ORIGIN) return new Response("缺少 ZUNO_ORIGIN", { status: 500 });
  const origin = new URL(env.ZUNO_ORIGIN);
  if (origin.protocol !== "https:" && origin.hostname !== "127.0.0.1")
    return new Response("需要 HTTPS", { status: 500 });
  const reqHost = request.headers.get("host") || new URL(request.url).host;
  if (reqHost !== origin.host) return new Response(null, { status: 400 });
  const secure = origin.protocol === "https:";
  const store = makeStore(env.DB, env.ADMIN_TOKEN || "");
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "GET" && path === "/healthz") return new Response("ok");

  if (path.startsWith("/admin/api/")) {
    try {
      return await adminApi(request, env, store);
    } catch (e) {
      return json({ error: e.message }, 400);
    }
  }
  if (request.method === "POST" && request.headers.get("origin") !== origin.origin)
    return new Response(null, { status: 403 });
  if (path === "/admin" || path === "/admin.css" || path.startsWith("/admin/"))
    return await adminRoutes(request, env, store, origin, secure);
  if (request.method === "POST" && (path === "/login" || path === "/logout")) {
    try {
      return await store.login(request, secure);
    } catch (e) {
      return json({ error: e.message }, 400);
    }
  }

  const uid = await store.current(request);
  let actor = uid ?? null;
  let activity = null;
  try {
    if (uid) await store.touch(uid);
    if (request.method === "GET" && path === "/login" && (!url.search || url.search === "?invalid")) {
      const res = await asset(env, request, "/login.html", "text/html;charset=utf-8");
      if (!res.ok) return res;
      const text = (await res.text()).replace(
        "<!--error-->",
        url.search ? "试用码无效，请重新输入" : "",
      );
      return htmlRes(text);
    }
    if (!uid && !["/reader.svg", "/score.css", "/growth.css"].includes(path)) {
      if (request.method === "GET") return redirect("/login");
      return json({ error: "请登录" }, 401);
    }
    if (request.method === "GET") {
      if (["/week.html", "/classic.html", "/decision.html"].includes(path))
        return new Response(null, { status: 302, headers: { Location: "/" } });
      const name = path === "/" ? "index.html" : path.slice(1);
      if (!ASSET_NAMES.includes(name)) return new Response(null, { status: 404 });
      const type = typeFor(name);
      if (name.endsWith(".html")) {
        await store.log(uid, "page_view", name.replace(".html", ""), { page: name });
        const res = await asset(env, request, "/" + name, type);
        if (!res.ok) return res;
        const tag = '<meta name="zuno-user" content="' + uid + '"><script src="/session.js"></script>';
        const text = (await res.text()).replace("<title>", tag + "<title>");
        return new Response(text, { headers: { "Content-Type": type } });
      }
      return await asset(env, request, "/" + name, type);
    }
    if (
      request.method !== "POST" || path !== "/lab" ||
      request.headers.get("content-type") !== "application/json"
    )
      throw Error("无效请求");
    const body = await request.text();
    if (body.length > 20000) throw Error("内容过长");
    const before = await store.read(request, uid);
    let lab = before;
    const x = JSON.parse(body);
    activity = { action: x.action, op: x.op };
    if (!["practice", "sprint", "grow", "outline", "records"].includes(x.action))
      throw Error("此功能已停用，请刷新页面");
    if (
      !(x.action === "outline" && (x.rev == null || !lab.growth?.task)) &&
      !(["sprint", "practice", "grow"].includes(x.action) && x.op === "get") &&
      x.rev !== lab.rev
    )
      throw Error("另一窗口更新了进度，请刷新");
    const next = structuredClone(lab);
    if (x.action === "outline" && next.sprint?.exam) throw Error("请先交卷");
    if (
      next.growth?.task && !next.growth.task.feedback &&
      (x.action === "outline" || ["word", "dictionary", "pin"].includes(x.op))
    ) {
      grow(next, { op: "lookup" });
    }
    if (x.action === "sprint" && x.op === "word")
      markWordLookup(next, String(x.word).trim().toLowerCase());
    if (x.action === "records") manageRecords(next, x);
    const dto =
      x.action === "outline"
        ? findRows(x.query, x.page)
        : x.action === "grow"
          ? grow(next, x)
          : x.action === "practice"
            ? practice(next, x)
            : x.action === "sprint"
              ? sprint(next, x)
              : practice(structuredClone(next), { op: "get" });
    if (x.action === "outline")
      for (const row of dto.rows)
        for (const w of [row, ...row.related]) markWordLookup(next, w.word);
    if (
      !(["practice", "grow"].includes(x.action) && x.op === "get") &&
      JSON.stringify(next) !== JSON.stringify(lab)
    ) {
      next.rev++;
      await store.save(uid, next);
      lab = next;
    }
    try {
      const ev = trace(x, dto, before, next);
      if (ev) await store.log(uid, ev.type, x.action, ev.data ?? null);
    } catch (e) {
      console.error("事件记录失败:", e.message);
    }
    return json({
      ...dto,
      ...(x.action === "outline" ? { pins: pinList(lab.practice) } : {}),
      panel:
        ["practice", "sprint", "grow", "records"].includes(x.action) && !lab.sprint?.exam
          ? panel(lab)
          : undefined,
      rev: lab.rev,
      manageable:
        ["practice", "records"].includes(x.action) && !lab.sprint?.exam
          ? recordList(lab)
          : undefined,
    });
  } catch (e) {
    if (actor && activity && activity.op !== "get" && !/^无效请求/.test(e.message)) {
      try {
        await store.log(actor, "blocked", activity.action, {
          action: activity.action, op: activity.op, error: e.message,
        });
      } catch {}
    }
    return json({ error: e.message }, 400);
  }
}

export default {
  async fetch(request, env) {
    try {
      await ensureSchema(env.DB);
      return finalize(await handle(request, env));
    } catch (e) {
      return finalize(json({ error: e.message || "服务错误" }, 400));
    }
  },
};
