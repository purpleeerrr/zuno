import {DatabaseSync} from "node:sqlite";
import {randomBytes,createHash,timingSafeEqual} from "node:crypto";
import {fresh} from "./lab.js";
const digest=x=>createHash("sha256").update(String(x)).digest("hex");
const secret=()=>randomBytes(24).toString("base64url");
const clean=(s,n=60)=>String(s??"").replace(/[\u0000-\u001f]/g,"").trim().slice(0,n);
function cookies(req){
  const out={};
  for(const part of (req.headers.cookie||"").split(";")){
    const i=part.indexOf("=");
    if(i>0)out[part.slice(0,i).trim()]=part.slice(i+1).trim();
  }
  return out;
}
const same=(a,b)=>timingSafeEqual(Buffer.from(digest(a)),Buffer.from(digest(b)));

export function accounts(file, adminToken=process.env.ADMIN_TOKEN){
  process.umask(0o077);
  const db=new DatabaseSync(file);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS students(id TEXT PRIMARY KEY, invite TEXT NOT NULL UNIQUE, rev INTEGER NOT NULL, body TEXT NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE, until INTEGER NOT NULL) STRICT;
    CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY AUTOINCREMENT, student TEXT REFERENCES students(id) ON DELETE CASCADE, at INTEGER NOT NULL, type TEXT NOT NULL, page TEXT NOT NULL DEFAULT '', data TEXT NOT NULL DEFAULT '') STRICT;
    CREATE INDEX IF NOT EXISTS events_student_at ON events(student, at);
    CREATE INDEX IF NOT EXISTS events_at ON events(at);
    CREATE TABLE IF NOT EXISTS admins(token TEXT PRIMARY KEY, until INTEGER NOT NULL) STRICT;`);
  const cols=db.prepare("PRAGMA table_info(students)").all().map(c=>c.name);
  const add={
    label:"TEXT NOT NULL DEFAULT ''",
    batch:"TEXT NOT NULL DEFAULT ''",
    tail:"TEXT NOT NULL DEFAULT ''",
    created:"INTEGER NOT NULL DEFAULT 0",
    seen:"INTEGER NOT NULL DEFAULT 0",
  };
  for(const [name,def] of Object.entries(add))
    if(!cols.includes(name))db.exec(`ALTER TABLE students ADD COLUMN ${name} ${def}`);
  const q=sql=>db.prepare(sql);
  const cookie="zuno_sid";
  const sid=req=>req.headers.cookie?.match(/(?:^|; *)zuno_sid=([\w-]{32})(?:;|$)/)?.[1]||"";
  const session=req=>digest(sid(req));
  const current=req=>q("SELECT student FROM sessions WHERE token=? AND until>?").get(session(req),Date.now())?.student;

  const api={
    invite({label="",batch="",now=Date.now()}={}){
      const code=secret(), id=secret();
      q("INSERT INTO students(id,invite,rev,body,label,batch,tail,created,seen) VALUES(?,?,0,?,?,?,?,?,0)")
        .run(id,digest(code),JSON.stringify(fresh()),clean(label,40),clean(batch,40),code.slice(-4),now);
      return {id,code,tail:code.slice(-4),label:clean(label,40),batch:clean(batch,40)};
    },
    revoke(id){return q("DELETE FROM students WHERE id=?").run(id).changes},
    people(){
      return q("SELECT id,label,batch,tail,created,seen FROM students ORDER BY created,rowid").all();
    },
    person(id){return q("SELECT id,label,batch,tail,created,seen FROM students WHERE id=?").get(id)},
    body(id){return q("SELECT body FROM students WHERE id=?").get(id)?.body},
    current,
    read(req,id){
      if(!id||current(req)!==id||req.headers["x-zuno-user"]!==id) throw Error("登录已变化，请刷新");
      return JSON.parse(q("SELECT body FROM students WHERE id=?").get(id).body)
    },
    save(id,next){
      if(q("UPDATE students SET body=?,rev=? WHERE id=? AND rev=?").run(JSON.stringify(next),next.rev,id,next.rev-1).changes!==1)
        throw Error("另一窗口更新了进度，请刷新");
    },
    touch(id,now=Date.now()){
      q("UPDATE students SET seen=? WHERE id=? AND seen<?").run(now,id,now-60000);
    },
    log(student,type,page="",data=null){
      q("INSERT INTO events(student,at,type,page,data) VALUES(?,?,?,?,?)")
        .run(student??null,Date.now(),String(type).slice(0,40),String(page).slice(0,40),data==null?"":JSON.stringify(data));
    },
    events(student,{limit=500,order="DESC"}={}){
      const dir=order==="ASC"?"ASC":"DESC";
      return q(`SELECT id,student,at,type,page,data FROM events WHERE student=? ORDER BY at ${dir}, id ${dir} LIMIT ?`)
        .all(student,limit)
        .map(e=>({...e,data:e.data?JSON.parse(e.data):null}));
    },
    recent(limit=500){
      return q("SELECT id,student,at,type,page,data FROM events ORDER BY at DESC, id DESC LIMIT ?")
        .all(limit).map(e=>({...e,data:e.data?JSON.parse(e.data):null}));
    },
    async login(req,res,secure){
      let data="";
      for await(const chunk of req){data+=chunk;if(data.length>512)throw Error("请检查试用码")}
      const logout=req.url==="/logout";
      const who=current(req);
      if(logout){
        if(who)api.log(who,"logout");
        q("DELETE FROM sessions WHERE token=?").run(session(req));
        res.setHeader("Set-Cookie",cookie+"=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0"+(secure?"; Secure":""));
        res.writeHead(303,{Location:"/login"}).end();
        return;
      }
      const raw=new URLSearchParams(data).get("code")?.trim()||"";
      const user=raw?q("SELECT id FROM students WHERE invite=?").get(digest(raw)):null;
      if(!user){
        api.log(null,"login_fail");
        return res.writeHead(303,{Location:"/login?invalid"}).end();
      }
      q("DELETE FROM sessions WHERE token=? OR until<=?").run(session(req),Date.now());
      const token=secret(),age=7*86400,now=Date.now();
      q("INSERT INTO sessions VALUES(?,?,?)").run(digest(token),user.id,now+age*1000);
      q("UPDATE students SET seen=? WHERE id=?").run(now,user.id);
      api.log(user.id,"login_ok");
      res.setHeader("Set-Cookie",cookie+"="+token+"; HttpOnly; Path=/; SameSite=Lax; Max-Age="+age+(secure?"; Secure":""));
      res.writeHead(303,{Location:"/"}).end();
    },
    async adminLogin(req,res,secure){
      if(!adminToken){
        res.writeHead(303,{Location:"/admin/login?missing"}).end();
        return;
      }
      let data="";
      for await(const chunk of req){data+=chunk;if(data.length>512)throw Error("请求过长")}
      const token=new URLSearchParams(data).get("token")?.trim()||"";
      if(!token||!same(token,adminToken)){
        res.writeHead(303,{Location:"/admin/login?invalid"}).end();
        return;
      }
      const now=Date.now(), t=secret(), age=12*3600;
      q("DELETE FROM admins WHERE until<=?").run(now);
      q("INSERT INTO admins VALUES(?,?)").run(digest(t),now+age*1000);
      res.setHeader("Set-Cookie","zuno_admin="+t+"; HttpOnly; Path=/admin; SameSite=Strict; Max-Age="+age+(secure?"; Secure":""));
      res.writeHead(303,{Location:"/admin"}).end();
    },
    admin(req){
      const t=cookies(req).zuno_admin;
      if(!t||!/^[\w-]{32}$/.test(t))return false;
      return !!q("SELECT 1 AS ok FROM admins WHERE token=? AND until>?").get(digest(t),Date.now());
    },
    adminLogout(req,res,secure){
      const t=cookies(req).zuno_admin;
      if(t)q("DELETE FROM admins WHERE token=?").run(digest(t));
      res.setHeader("Set-Cookie","zuno_admin=; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=0"+(secure?"; Secure":""));
      res.writeHead(303,{Location:"/admin/login"}).end();
    },
  };
  return api;
}
