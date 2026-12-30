# Zuno · Cloudflare Workers + D1 版

这一版把 Zuno 内测站整个放到 Cloudflare：页面由 Workers Static Assets 提供，数据放进 D1（SQLite 兼容），账号、试用码摘要、会话、学习进度和事件流水都在 D1。**不需要常驻电脑、隧道或本地数据库。**

## 首次部署（一次性）

在项目根目录执行：

```bash
npm install
npx wrangler login
npx wrangler d1 create zuno
```

把输出里的 `database_id` 填进 `release/Zuno-worker/wrangler.jsonc` 的 `d1_databases[0].database_id`。同一文件里把 `vars.ZUNO_ORIGIN` 改成你实际使用的 HTTPS 地址（建议自定义域名；`*.workers.dev` 在部分国内网络打不开，内测前用手机流量实测）。

然后：

```bash
cd release/Zuno-worker
npx wrangler secret put ADMIN_TOKEN      # 粘贴一串至少 32 位的长口令
npx wrangler deploy
```

自定义域名：Cloudflare 后台 → Workers & Pages → zuno → Settings → Domains & Routes → Add custom domain；也可以写进 `wrangler.jsonc` 的 `routes`。地址必须与 `ZUNO_ORIGIN` 完全一致。

部署后验证：

```bash
curl https://你的域名/healthz     # 预期输出 ok
```

数据库表在第一次请求时自动创建（`CREATE TABLE IF NOT EXISTS`），不需要手动执行迁移。

## 发码、看后台

```bash
cd release/Zuno-worker
export ZUNO_ORIGIN=https://你的域名
export ADMIN_TOKEN=同一串长口令

node invite.js add "我自己" "第一批"
node invite.js add "四级备考" "第一批"
node invite.js list
node invite.js delete 用户ID
```

后台地址 `https://你的域名/admin/login`，输入 `ADMIN_TOKEN`。功能与原内测版一致：列表、个人时间线、摘要、两份 CSV。数据库只保存试用码的 SHA-256 摘要与末四位，不保存完整码。

发码和备份两个命令走 HTTPS 管理接口 `/admin/api/*`，用 `Authorization: Bearer ADMIN_TOKEN` 鉴权；它们不需要 wrangler 登录，在任何有 Node 22+ 的机器上都能跑（当前目录需能访问 `node invite.js`）。

## 备份与恢复

- 导出不含会话的 JSON 备份：

  ```bash
  node backup.js /自己选的目录/zuno-backup-20261224.json
  ```

  文件包含两位试用者的账号元数据、试用码摘要、学习进度和全部事件；不含登录会话与管理员会话。权限 600，请加密保存到异地。
- 误删或改坏数据：优先用 Cloudflare 控制台的 D1 Time Travel（时间点恢复，保留窗口随套餐）回滚。
- JSON 备份当前用于留档与审计，未提供一键恢复脚本。

## 本地运行（开发与检查用）

```bash
cd release/Zuno-worker
npx wrangler dev --ip 127.0.0.1 --port 8787 \
  --var ZUNO_ORIGIN:http://127.0.0.1:8787 --var ADMIN_TOKEN:dev-token
```

另一个终端：

```bash
cd release/Zuno-worker
ZUNO_ORIGIN=http://127.0.0.1:8787 ADMIN_TOKEN=dev-token node invite.js add "测试" "本地"
```

本地 D1 数据存在 `.wrangler/state/`，删除该目录即可重置；与线上数据库无关。

## 与旧版（Node + SQLite）的差异

- 取消 `ZUNO_DB`、`ZUNO_ORIGIN` 启动校验、`backup.js` 的 SQLite 备份和 Cloudflare Tunnel。
- 发码与备份从直接改本地库改成调用线上管理接口；命令用法相同。
- `backup.js` 产物从 SQLite 文件变成 JSON（不含会话）。
- 其余页面、`/lab` 接口、学习规则、后台口径与原版一致。

## 安全与注意

- 所有响应带 `Cache-Control: no-store` 与 CSP `default-src 'self'; frame-ancestors 'none'`。
- `POST` 非管理接口要求 `Origin` 与 `ZUNO_ORIGIN` 一致；`/admin/api/*` 用 Bearer 口令，不校验 `Origin`。
- 应用内没有登录限流；后台暴露在公网时建议加 Cloudflare Rate limiting 或 Access。`ADMIN_TOKEN` 换新后旧管理员会话最长 12 小时后失效，换新后同步更新命令行环境变量。
- 数据保存位置、保留时间与删除：`invite.js delete` 会同时删除该账号、会话和事件；备份按你的保留周期清理。
