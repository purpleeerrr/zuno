const origin = (process.env.ZUNO_ORIGIN || "").replace(/\/$/, "");
const token = process.env.ADMIN_TOKEN || "";
if (!origin || !token) throw Error("请设置 ZUNO_ORIGIN 和 ADMIN_TOKEN");

async function api(path, init = {}) {
  const res = await fetch(origin + path, {
    ...init,
    headers: {
      Authorization: "Bearer " + token,
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error(`${res.status} ${text.slice(0, 160)}`);
  }
  if (!res.ok) throw Error(data.error || `HTTP ${res.status}`);
  return data;
}

const [cmd, ...rest] = process.argv.slice(2);
const time = (t) => (t ? new Date(t).toLocaleString("zh-CN", { hour12: false }) : "从未登录");

if (!cmd) {
  console.log(JSON.stringify(await api("/admin/api/invite", { method: "POST", body: "{}" })));
} else if (cmd === "add") {
  console.log(
    JSON.stringify(
      await api("/admin/api/invite", {
        method: "POST",
        body: JSON.stringify({ label: rest[0] || "", batch: rest[1] || "" }),
      }),
    ),
  );
} else if (cmd === "list") {
  const { people } = await api("/admin/api/people");
  if (!people.length) console.log("暂无试用码");
  else
    for (const r of people)
      console.log(
        [r.id, "…" + r.tail, r.label || "（未备注）", r.batch || "", time(r.created), time(r.seen)].join(
          "\t",
        ),
      );
} else if (cmd === "delete" && rest[0]) {
  const { removed } = await api("/admin/api/revoke", {
    method: "POST",
    body: JSON.stringify({ id: rest[0] }),
  });
  console.log(removed ? "已删除" : "未找到");
} else {
  throw Error('用法：node invite.js | node invite.js add "备注" "批次" | node invite.js list | node invite.js delete 用户ID');
}
