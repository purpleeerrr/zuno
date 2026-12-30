# 当前推进见 [持续交付计划](zpd-roadmap.md)
以下保留历史交接。
# Zuno 四级阅读
当前阶段：Zuno 已备好独立邀请试用包，未发布。决策 28–32。76 项单测及 9 组浏览器检查，见 release/验收记录.md。
已完成：词表、双首页、growth.js、分层题库、三类路径各 10 条、跨 7 天隔离存档、旧档恢复、阅读技巧专项与全科原声回归。界面修订见 acceptance.md 第 2 节。
目标：PRD.md、research/ZPD-plan.md，两首页共享掌握度，撤提示后隔日陌生题，四级词表溯源。
决策见 research/feedback/decisions.md 16–22。旧版入口已下线，保留阅读第 7 天复测。用户要求只做回滚功能，禁止代为撤销。
快照：private/backups/before-zpd-20261223-234911/ 含旧稿和存档及 SHA256SUMS。
验收：三类路径各十例、跨七天隔离存档、手机桌面视口（320–1440，桌面 Chrome 模拟）。禁止操作本人进度做测试。
下一步（待验证，不算通过）：真人首屏理解测试、真实七天提分、等时随机对照、真机、口述/拍照/文字导入目标、失败重试离线快照。
边界：不生成听力，不把模拟证据当成真实提分，FDE 和沟通延后。
导航与首次使用修订见决策 16–17。启动默认阅读页，主站共用导航，资料库 /#source。新增 node checks/navigation.cjs 核对六档宽度、首屏、历史及查词。真人首次理解和学习效果仍待验证。
新增新手指南、加词撤销、邀请码与 SQLite。只外发 release/Zuno-trial.zip。两支视频在 demo/Zuno*，原声线仅预览，另有 FX 版。真机与真实学习效果待验。

两人小范围内测已备好（2026-12-24）：只读后台 `/admin`（独立 `ADMIN_TOKEN`）、每人事件流水（SQLite `events`，白名单字段）、发码备注/批次/码尾号（`invite.js add/list/delete`）。操作清单 `handoff/内测准备.md`；`npm test` 64 项、`node checks/admin.cjs` 通过，试用包已重建。下一步由作者部署 `release/Zuno-trial.zip`、设 `ZUNO_DB`/`ZUNO_ORIGIN`/`ADMIN_TOKEN`，发两个码（本人 + 四级备考）。后台报告见 `research/feedback/admin-*.png`。

Cloudflare 迁移（2026-12-24）：先存档 v1 到 `archive/Zuno-v1/`（zip SHA-256 `b40ebe98…22c7a`）。当前内测版为 `release/Zuno-worker/`（Cloudflare Workers + D1）：`cloudflare-src/` 为源，`npm run worker:build` 生成并打包 `release/Zuno-worker.zip`。`npm test` 67 项通过；`node checks/cloudflare.cjs` 用真实本地 `wrangler dev` + D1 验证发码、登录、学习流程、后台、CSV、隔离、浏览器页面，通过；旧版 `checks/admin.cjs` 仍通过。待用户执行：`npx wrangler login` → `npx wrangler d1 create zuno` → 填 `wrangler.jsonc` 的 `database_id` 与 `ZUNO_ORIGIN` → 绑定自定义域名 → `npx wrangler secret put ADMIN_TOKEN` → `npx wrangler deploy` → 用 `invite.js` 发两个码。操作清单见 `handoff/内测准备.md`。

上线后产品诊断见 [四级规划草案](cet4-plan.md)，决策 38。现网尚未改动。

v2 草案与原型（2026-12-24，决策 40）：`PRD-v2.md` 新增证据基线、首次诊断（30–40 分钟，目标/词汇分层/限时阅读/听力/写译）、六类错因、个人假设（≤3 条，带证据与可证伪指标）、一周计划生成与 24h/72h/7d 复测调度；学习引擎改造排期 M1 数据与判定 → M2 诊断引擎 → M3 计划引擎 → M4 页面与内测，本轮不改引擎代码。可点原型 `prototype/v2/diagnostic.html` + `plan.html`（`shared.css`；示例题自编、听写用合成语音、演示数据明示，localStorage 保存）。自检：Playwright 走通演示与手动两条流程、空状态、复测通过/未通过生成修订记录、任务完成标记、390px 无横向溢出，控制台 0 报错；截图 `research/feedback/v2-*.png`。线上内测版、本人存档与现有学习模块均未改动。

用户画像验收（2026-12-24，决策 38/40 复核）：新增 `checks/personas.cjs`，9 个模拟画像线上内测版 4 个、v2 原型 5 个，59 项判定 53 项通过，5 个待修问题记在 `research/feedback/acceptance.md` 末节与 `personas.json`。线上核心路径（首屏、低分/help 不升级、7 天隔日陌生卷复测）与 v2 诊断/计划/复测修订骨架通过；高分进阶路径、v2 词汇缺口权重、时间预算、每周天数、续练步骤为待修。线上 `healthz` ok；「我自己」码有冒烟登录，「四级备考」码 `seen=0` 未使用。本轮不改引擎，真实学习效果与真人首屏仍待验证。

画像问题已修（2026-12-24 15:30，决策 41）：高分面板加「换一套新卷」入口并改文案、v2 词汇权重、每日预算/每周天数排程、诊断步骤续练全部修完，9 画像 59/59 通过；`build_cloudflare.py` 改为保留线上 `database_id` 与 `ZUNO_ORIGIN`，重建后已重新部署（Version 7758ce7b）。`npm test` 67/67、`ZPD_EVIDENCE=1 npm test` 67/67、`checks/` 12 组全过；真实学习效果与真人首屏仍待验证。

决策 42–43｜本地章节试学（未上线）。首页 /chapters.html 入口，server.js /chapter-data 只取 202606-1 两篇非计分材料，若进入 approved 自动禁用。答案匹配，题干未交叉核验，第 52 题只辨析。5 章共 10 题，浏览器按用户保存首答，独立 LAB_FILE，npm test 67/67、checks/chapters.cjs 与 navigation.cjs 通过。邀请包保持原创，未更换 v2。后续需补独立新卷、核验题干和授权、真人验证不同基础学习者能否迁移；不能据此宣称提分。

决策 44｜调研完成，见 research/四级首次使用调研.md。下一步把 /、/grow.html 与 /chapters.html 接通，验证首次理解所需信息、局部作答与进阶分支。
决策 44 已实施｜本地 / 引导已接 4 句、10 题、报告、推荐章节、短练与换卷。题型逐题标注见 flow.js，精讲保留本机记录。验收和模拟样例见 research/feedback/reading-start/README.md（71 单测与 6 组浏览器）。未发布，未验证真人理解或提分。下一步用不同基础学习者做无讲解首测，记录卡点与陌生题表现，线上原创题库仍需单独重做。

决策 45｜本地首页、测评报告和精讲已分层。首屏仅突出短句检查，长文时限按需展开，保留掌握度。独立存档 71 单测与 6 组浏览器通过，见 research/feedback/reading-start/README.md。未上线，真人理解与提分待验证。

决策 46–47｜题库盘点、分层训练与验证进度见 bank-plan.md。
决策 48｜学习进度、实测水平和考前准备见 readiness.md。
决策 49–51｜累计去重、分项对照与手动点击引导已接通，详见 readiness.md。

动态测评研究与离线原型见 [评估设计](../research/zpd-assessment.md)，决策 ZPD-1 至 ZPD-3。下一步先审核一个能力的平行材料并做口述试测。尚未上线。

决策 53–54｜视频对照、首页与复习页精简见 [界面交接](ui-details.md)。
