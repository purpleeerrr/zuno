import fs from "node:fs";

const origin = (process.env.ZUNO_ORIGIN || "").replace(/\/$/, "");
const token = process.env.ADMIN_TOKEN || "";
const out = process.argv[2];
if (!origin || !token) throw Error("请设置 ZUNO_ORIGIN 和 ADMIN_TOKEN");
if (!out || fs.existsSync(out)) throw Error("需要未使用的备份路径");

const res = await fetch(origin + "/admin/api/backup", {
  headers: { Authorization: "Bearer " + token },
});
const text = await res.text();
if (!res.ok) throw Error("备份失败：" + res.status + " " + text.slice(0, 160));
const data = JSON.parse(text);
fs.writeFileSync(out, text, { mode: 0o600 });
console.log(
  `备份完成：${data.students.length} 位试用者、${data.events.length} 条事件（不含登录会话与管理员会话）`,
);
