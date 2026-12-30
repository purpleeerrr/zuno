import { fresh } from "./lab.js";

const enc = new TextEncoder();
const hex = (buf) =>
  [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");

export const digest = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", enc.encode(String(s))));

const secret = () => {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  let s = "";
  for (const x of b) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

const clean = (s, n = 60) =>
  String(s ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, n);

const parseCookies = (request) => {
  const out = {};
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
};

export const sameToken = async (a, b) => {
  const x = new TextEncoder().encode(await digest(a ?? ""));
  const y = new TextEncoder().encode(await digest(b ?? ""));
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
};

export const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS students(id TEXT PRIMARY KEY, invite TEXT NOT NULL UNIQUE, rev INTEGER NOT NULL, body TEXT NOT NULL, label TEXT NOT NULL DEFAULT '', batch TEXT NOT NULL DEFAULT '', tail TEXT NOT NULL DEFAULT '', created INTEGER NOT NULL DEFAULT 0, seen INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, student TEXT NOT NULL, until INTEGER NOT NULL)",
  "CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, student TEXT, at INTEGER NOT NULL, type TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '')",
  "CREATE INDEX IF NOT EXISTS events_student_at ON events(student, at)",
  "CREATE INDEX IF NOT EXISTS events_at ON events(at)",
  "CREATE TABLE IF NOT EXISTS admins(token TEXT PRIMARY KEY, until INTEGER NOT NULL)",
];
export const SCHEMA_SQL = SCHEMA.join(";\n") + ";";

let schemaPromise = null;
export async function ensureSchema(db) {
  if (!schemaPromise) {
    schemaPromise = db.batch(SCHEMA.map((sql) => db.prepare(sql))).catch((e) => {
      schemaPromise = null;
      throw e;
    });
  }
  await schemaPromise;
}

const redirect = (location, cookie) =>
  new Response(null, {
    status: 303,
    headers: { Location: location, ...(cookie ? { "Set-Cookie": cookie } : {}) },
  });

export function makeStore(db, adminToken = "") {
  const stmt = (sql, ...args) => db.prepare(sql).bind(...args);
  const first = async (sql, ...args) => (await stmt(sql, ...args).first()) || null;
  const all = async (sql, ...args) => (await stmt(sql, ...args).all()).results || [];
  const run = async (sql, ...args) => await stmt(sql, ...args).run();
  const changes = (r) => r?.meta?.changes ?? r?.changes ?? 0;

  const cookie = "zuno_sid";
  const sidOf = (request) =>
    request.headers.get("cookie")?.match(/(?:^|; *)zuno_sid=([\w-]{32})(?:;|$)/)?.[1] ||
    "";
  const sessionKey = async (request) => digest(sidOf(request));

  const api = {
    async invite({ label = "", batch = "", now = Date.now() } = {}) {
      const code = secret();
      const id = secret();
      await run(
        "INSERT INTO students(id,invite,rev,body,label,batch,tail,created,seen) VALUES(?,?,0,?,?,?,?,?,0)",
        id, await digest(code), JSON.stringify(fresh()), clean(label, 40), clean(batch, 40),
        code.slice(-4), now,
      );
      return { id, code, tail: code.slice(-4), label: clean(label, 40), batch: clean(batch, 40) };
    },
    async revoke(id) {
      const out = await db.batch([
        stmt("DELETE FROM events WHERE student=?", id),
        stmt("DELETE FROM sessions WHERE student=?", id),
        stmt("DELETE FROM students WHERE id=?", id),
      ]);
      return changes(out[2]);
    },
    async people() {
      return await all(
        "SELECT id,label,batch,tail,created,seen FROM students ORDER BY created,rowid",
      );
    },
    async person(id) {
      return await first(
        "SELECT id,label,batch,tail,created,seen FROM students WHERE id=?",
        id,
      );
    },
    async body(id) {
      return (await first("SELECT body FROM students WHERE id=?", id))?.body;
    },
    async current(request) {
      if (!sidOf(request)) return null;
      const row = await first(
        "SELECT student FROM sessions WHERE token=? AND until>?",
        await sessionKey(request), Date.now(),
      );
      return row?.student ?? null;
    },
    async read(request, id) {
      if (!id || (await api.current(request)) !== id || request.headers.get("x-zuno-user") !== id)
        throw Error("登录已变化，请刷新");
      const row = await first("SELECT body FROM students WHERE id=?", id);
      if (!row) throw Error("登录已变化，请刷新");
      return JSON.parse(row.body);
    },
    async save(id, next) {
      const r = await run(
        "UPDATE students SET body=?,rev=? WHERE id=? AND rev=?",
        JSON.stringify(next), next.rev, id, next.rev - 1,
      );
      if (changes(r) !== 1) throw Error("另一窗口更新了进度，请刷新");
    },
    async touch(id, now = Date.now()) {
      await run("UPDATE students SET seen=? WHERE id=? AND seen<?", now, id, now - 60000);
    },
    async log(student, type, page = "", data = null) {
      await run(
        "INSERT INTO events(student,at,type,page,data) VALUES(?,?,?,?,?)",
        student ?? null, Date.now(), String(type).slice(0, 40), String(page ?? "").slice(0, 40),
        data == null ? "" : JSON.stringify(data),
      );
    },
    async events(student, { limit = 500, order = "DESC" } = {}) {
      const dir = order === "ASC" ? "ASC" : "DESC";
      const rows = await all(
        `SELECT id,student,at,type,page,data FROM events WHERE student=? ORDER BY at ${dir}, id ${dir} LIMIT ?`,
        student, limit,
      );
      return rows.map((e) => ({ ...e, data: e.data ? JSON.parse(e.data) : null }));
    },
    async recent(limit = 500) {
      const rows = await all(
        "SELECT id,student,at,type,page,data FROM events ORDER BY at DESC, id DESC LIMIT ?",
        limit,
      );
      return rows.map((e) => ({ ...e, data: e.data ? JSON.parse(e.data) : null }));
    },
    async backup() {
      return {
        version: 1,
        exportedAt: new Date().toISOString(),
        students: await all(
          "SELECT id,invite,rev,body,label,batch,tail,created,seen FROM students ORDER BY created,rowid",
        ),
        events: await all(
          "SELECT student,at,type,page,data FROM events ORDER BY id",
        ),
      };
    },
    async adminPeople(now = Date.now()) {
      const people = await api.people();
      return await Promise.all(
        people.map(async (p) => {
          const allEvents = await api.events(p.id, { limit: 100000, order: "ASC" });
          let lab = {};
          try {
            lab = JSON.parse((await api.body(p.id)) || "{}");
          } catch {}
          return {
            ...p,
            lab,
            events: allEvents,
            eventCount: allEvents.length,
            lastAt: allEvents.at(-1)?.at ?? null,
            lastLogin: allEvents.filter((e) => e.type === "login_ok").at(-1)?.at ?? null,
          };
        }),
      );
    },
    async login(request, secure) {
      const url = new URL(request.url);
      const logout = url.pathname === "/logout";
      const text = await request.text();
      if (text.length > 512) throw Error("请检查试用码");
      const who = await api.current(request);
      const suffix = secure ? "; Secure" : "";
      if (logout) {
        if (who) await api.log(who, "logout");
        await run("DELETE FROM sessions WHERE token=?", await sessionKey(request));
        return redirect(
          "/login",
          cookie + "=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0" + suffix,
        );
      }
      const raw = new URLSearchParams(text).get("code")?.trim() || "";
      const user = raw ? await first("SELECT id FROM students WHERE invite=?", await digest(raw)) : null;
      if (!user) {
        await api.log(null, "login_fail");
        return redirect("/login?invalid");
      }
      const now = Date.now();
      const token = secret();
      const age = 7 * 86400;
      await db.batch([
        stmt("DELETE FROM sessions WHERE token=? OR until<=?", await sessionKey(request), now),
        stmt(
          "INSERT INTO sessions(token,student,until) VALUES(?,?,?)",
          await digest(token), user.id, now + age * 1000,
        ),
        stmt("UPDATE students SET seen=? WHERE id=?", now, user.id),
      ]);
      await api.log(user.id, "login_ok");
      return redirect(
        "/",
        cookie + "=" + token + "; HttpOnly; Path=/; SameSite=Lax; Max-Age=" + age + suffix,
      );
    },
    async adminLogin(request, secure) {
      if (!adminToken) return redirect("/admin/login?missing");
      const text = await request.text();
      if (text.length > 512) throw Error("请求过长");
      const token = new URLSearchParams(text).get("token")?.trim() || "";
      if (!token || !(await sameToken(token, adminToken))) {
        return redirect("/admin/login?invalid");
      }
      const now = Date.now();
      const t = secret();
      const age = 12 * 3600;
      await db.batch([
        stmt("DELETE FROM admins WHERE until<=?", now),
        stmt("INSERT INTO admins(token,until) VALUES(?,?)", await digest(t), now + age * 1000),
      ]);
      return redirect(
        "/admin",
        "zuno_admin=" + t + "; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=" + age +
          (secure ? "; Secure" : ""),
      );
    },
    async admin(request) {
      const t = parseCookies(request).zuno_admin;
      if (!t || !/^[\w-]{32}$/.test(t)) return false;
      return !!(await first(
        "SELECT 1 AS ok FROM admins WHERE token=? AND until>?",
        await digest(t), Date.now(),
      ));
    },
    async adminLogout(request, secure = false) {
      const t = parseCookies(request).zuno_admin;
      if (t) await run("DELETE FROM admins WHERE token=?", await digest(t));
      return redirect(
        "/admin/login",
        "zuno_admin=; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=0" +
          (secure ? "; Secure" : ""),
      );
    },
  };

  return api;
}
