import { grow, panel } from "./growth.js";
import { findRows } from "./lex.js";
import { practice, tracks, markWordLookup, pinList } from "./practice.js";
import { sprint } from "./sprint.js";
import { approved, source } from "./standards.js";
import { papers, fresh } from "./lab.js";
import { manageRecords, recordList } from "./records.js";
import { summary, stats, eventText, toCsv } from "./insight.js";
import { trace } from "./trace.js";
import { loginPage, listPage, userPage } from "./admin.js";
import http from "node:http";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const fromRoot = (p) => fileURLToPath(new URL(p, import.meta.url));
const labfile = process.env.LAB_FILE || fromRoot("private/study.json");
const shared = !!process.env.ZUNO_DB;
const origin = shared ? new URL(process.env.ZUNO_ORIGIN) : null;
if (shared && origin.protocol !== "https:" && origin.hostname !== "127.0.0.1")
  throw Error("需要 HTTPS");
if (!shared && process.env.NODE_ENV === "production")
  throw Error("需要配置 ZUNO_DB 和 ZUNO_ORIGIN");
const db = shared ? (await import("./accounts.js")).accounts(process.env.ZUNO_DB) : null;
if (shared && !process.env.ADMIN_TOKEN)
  console.warn("未设置 ADMIN_TOKEN：/admin 后台不可登录（学习功能不受影响）");
let localLab =
  !shared && fs.existsSync(labfile) ? JSON.parse(fs.readFileSync(labfile)) : fresh();
const port = Number(process.env.PORT || 4177);
const secure = shared && origin.protocol === "https:";
const stampFmt = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Shanghai", year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
});
const stamp = (t) => (t ? stampFmt.format(new Date(t)) : "");

function labFor(id) {
  try {
    return JSON.parse(db.body(id) || "{}");
  } catch {
    return {};
  }
}
function adminPeople(now = Date.now()) {
  return db.people().map((p) => {
    const all = db.events(p.id, { limit: 100000, order: "ASC" });
    return {
      ...p,
      summary: summary(labFor(p.id), now),
      stats: stats(all),
      eventCount: all.length,
      lastAt: all.at(-1)?.at ?? null,
      lastLogin: all.filter((e) => e.type === "login_ok").at(-1)?.at ?? null,
    };
  });
}
const minPage = (msg) =>
  `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/admin.css"><body class="admin"><main class="awrap"><section class="acard"><h1>${msg}</h1><p><a href="/admin">← 回到后台</a></p></section></main></body></html>`;

async function adminRoutes(req, res) {
  const url = new URL(req.url, "http://admin.local");
  const path = url.pathname;
  const html = (body, status = 200) => {
    res.writeHead(status, { "Content-Type": "text/html;charset=utf-8" });
    res.end(body);
  };
  if (path === "/admin.css") {
    if (req.method !== "GET") return res.writeHead(405).end();
    res.writeHead(200, { "Content-Type": "text/css;charset=utf-8" });
    return res.end(fs.readFileSync(fromRoot("public/admin.css")));
  }
  if (path === "/admin/login") {
    if (req.method === "GET") {
      if (db.admin(req)) return res.writeHead(303, { Location: "/admin" }).end();
      const q = url.searchParams;
      return html(loginPage(q.has("invalid") ? "invalid" : q.has("missing") ? "missing" : ""));
    }
    if (req.method === "POST") {
      if (req.headers.origin !== origin.origin) return res.writeHead(403).end();
      return await db.adminLogin(req, res, secure);
    }
    return res.writeHead(405).end();
  }
  if (path === "/admin/logout" && req.method === "POST") {
    if (req.headers.origin !== origin.origin) return res.writeHead(403).end();
    return db.adminLogout(req, res, secure);
  }
  if (!db.admin(req)) {
    if (req.method === "GET") return res.writeHead(303, { Location: "/admin/login" }).end();
    return res.writeHead(401).end(JSON.stringify({ error: "需要管理员口令" }));
  }
  if (path === "/admin" && req.method === "GET")
    return html(listPage(adminPeople(), Date.now()));
  if (path === "/admin/user" && req.method === "GET") {
    const id = url.searchParams.get("id") || "";
    const person = db.person(id);
    if (!person) return html(minPage("没有这个试用者"), 404);
    const all = db.events(id, { limit: 100000, order: "ASC" });
    return html(
      userPage({
        person: { ...person, lastLogin: all.filter((e) => e.type === "login_ok").at(-1)?.at ?? null },
        s: summary(labFor(id)),
        stats: stats(all),
        events: db.events(id, { limit: 500, order: "DESC" }),
        now: Date.now(),
      }),
    );
  }
  if (path === "/admin/users.csv" && req.method === "GET") {
    const rows = adminPeople();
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
    res.writeHead(200, {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": 'attachment; filename="zuno-users.csv"',
    });
    return res.end(csv);
  }
  if (path === "/admin/events.csv" && req.method === "GET") {
    const id = url.searchParams.get("id") || "";
    const rows = id
      ? db.events(id, { limit: 100000, order: "ASC" })
      : db.recent(100000).reverse();
    const csv = toCsv([
      ["时间（北京时间）", "试用者", "批次", "事件类型", "说明", "页面/动作"],
      ...rows.map((e) => {
        const p = e.student ? db.person(e.student) : null;
        return [stamp(e.at), p?.label || "未登录尝试", p?.batch || "", e.type, eventText(e.type, e.data || {}), e.page || ""];
      }),
    ]);
    res.writeHead(200, {
      "Content-Type": "text/csv;charset=utf-8",
      "Content-Disposition": `attachment; filename="zuno-events${id ? "-" + id.slice(0, 6) : ""}.csv"`,
    });
    return res.end(csv);
  }
  return html(minPage("页面不存在"), 404);
}

http
  .createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'",
    );
    let actor = null, activity = null;
    try {
      if (shared && req.headers.host !== origin.host) return res.writeHead(400).end();
      if (shared && req.method === "POST" && req.headers.origin !== origin.origin)
        return res.writeHead(403).end();
      if (shared && req.url === "/healthz" && req.method === "GET") return res.end("ok");
      const path = req.url.split("?")[0];
      if (shared && (path === "/admin" || path === "/admin.css" || path.startsWith("/admin/")))
        return await adminRoutes(req, res);
      if (shared && req.method === "POST" && ["/login", "/logout"].includes(req.url))
        return await db.login(req, res, secure);
      const uid = db?.current(req);
      if (shared) actor = uid ?? null;
      if (shared && uid) db.touch(uid);
      if (shared && req.method === "GET" && ["/login", "/login?invalid"].includes(req.url)) {
        res.setHeader("Content-Type", "text/html;charset=utf-8");
        return res.end(fs.readFileSync(fromRoot("public/login.html"), "utf8").replace("<!--error-->", req.url.includes("?") ? "试用码无效，请重新输入" : ""));
      }
      if (shared && !uid && !["/reader.svg", "/score.css", "/growth.css"].includes(req.url)) {
        if (req.method === "GET") return res.writeHead(303, { Location: "/login" }).end();
        return res.writeHead(401).end(JSON.stringify({ error: "请登录" }));
      }
      if (!shared && !["127.0.0.1:" + port, "localhost:" + port].includes(req.headers.host))
        throw Error("限本机访问");
      if (req.method === "GET") {
        if (["/week.html", "/classic.html", "/decision.html"].includes(req.url.split("?")[0])) {
          res.writeHead(302, { Location: "/" }).end();
          return;
        }
        const track = tracks.find((t) => req.url === "/recording/" + t.id + ".mp3");
        if (track) {
          const path = fromRoot("private/" + track.id + ".mp3"),
            size = fs.statSync(path).size;
          let start = 0, end = size - 1;
          res.setHeader("Content-Type", "audio/mpeg");
          res.setHeader("Accept-Ranges", "bytes");
          if (req.headers.range) {
            const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
            if (m) {
              start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
              if (m[1] && m[2]) end = Math.min(size - 1, Number(m[2]));
            }
            if (!m || start > end || !Number.isSafeInteger(start) || !Number.isSafeInteger(end))
              return res.writeHead(416, { "Content-Range": "bytes */" + size }).end();
            res.statusCode = 206;
            res.setHeader("Content-Range", "bytes " + start + "-" + end + "/" + size);
          }
          res.setHeader("Content-Length", end - start + 1);
          const stream = fs.createReadStream(path, { start, end });
          res.on("close", () => stream.destroy());
          stream.on("error", () => res.destroy());
          return stream.pipe(res);
        }
        if (req.url === "/chapter-data") {
          const set = [0, 1].map(i => papers.find(p => p.id === "202606-1-" + i));
          if (set.some(p => !p || approved(p))) return res.writeHead(404).end();
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify(set.map(({ txt, qs, source: url }) => ({
            txt, url, pdf: source.find(s => s.url === url)?.pdf,
            qs: qs.map(({ q, opts, key }) => ({ q, opts, key }))
          }))));
        }
        const name = req.url === "/" ? "index.html" : req.url.slice(1);
        if (
          ![
            "chapters.html", "chapters.css", "chapters.js", "session.js", "index.html", "growth.css", "panel.js", "grow.js",
            "grow.html", "words.html", "words.js", "review.html", "review.js",
            "review.css", "agenda.js", "score.js", "score.css", "reader.svg", "pond.svg",
          ].includes(name)
        ) {
          res.writeHead(404).end();
          return;
        }
        res.setHeader(
          "Content-Type",
          { js: "text/javascript", html: "text/html", css: "text/css", svg: "image/svg+xml" }[
            name.split(".").pop()
          ] + "; charset=utf-8",
        );
        if (shared && name.endsWith(".html")) {
          db.log(uid, "page_view", name.replace(".html", ""), { page: name });
          const tag = '<meta name="zuno-user" content="' + uid + '"><script src="/session.js"></script>';
          return res.end(fs.readFileSync(fromRoot("public/" + name), "utf8").replace("<title>", tag + "<title>"));
        }
        return res.end(fs.readFileSync(fromRoot("public/" + name)));
      }
      if (
        req.method !== "POST" || req.url !== "/lab" ||
        req.headers["content-type"] !== "application/json" ||
        (!shared && req.headers.origin && req.headers.origin !== "http://" + req.headers.host)
      )
        throw Error("无效请求");
      let body = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 20000) throw Error("内容过长");
      }
      if (req.url === "/lab") {
        const before = shared ? db.read(req, uid) : localLab;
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
          if (shared) db.save(uid, next);
          else {
            fs.writeFileSync(labfile + ".tmp", JSON.stringify(next), { mode: 0o600 });
            if (fs.existsSync(labfile)) {
              const backup = labfile + ".prev-" + (lab.rev % 5);
              fs.copyFileSync(labfile, backup + ".tmp");
              fs.renameSync(backup + ".tmp", backup);
            }
            fs.renameSync(labfile + ".tmp", labfile);
            localLab = next;
          }
          lab = next;
        }
        if (shared) {
          try {
            const ev = trace(x, dto, before, next);
            if (ev) db.log(uid, ev.type, x.action, ev.data ?? null);
          } catch (e) {
            console.error("事件记录失败:", e.message);
          }
        }
        return res.end(
          JSON.stringify({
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
          }),
        );
      }
    } catch (e) {
      if (shared && actor && activity && activity.op !== "get" && !/^无效请求/.test(e.message)) {
        try {
          db.log(actor, "blocked", activity.action, { action: activity.action, op: activity.op, error: e.message });
        } catch {}
      }
      res.writeHead(400).end(JSON.stringify({ error: e.message }));
    }
  })
  .listen(port, shared && origin.protocol === "https:" ? "0.0.0.0" : "127.0.0.1", () =>
    console.log("http://127.0.0.1:" + port),
  );
