# Zuno · 验收报告（原名芽点）


## 最新验收 · Cloudflare Workers + D1 迁移（2026-12-24）

- **存档**：v1 Node + SQLite 内测包冻结到 `archive/Zuno-v1/Zuno-v1-trial.zip`，SHA-256 `b40ebe98bf03cde67409c03e8dc34e3d78dfb26d52857ce20d8b4cdb06922c7a`；同目录保存当时操作清单与恢复说明。
- **实现**：新增 `cloudflare-src/`（`worker.js`、`d1.js`、`invite.js`、`backup.js`、`wrangler.jsonc`、`README.md`），`release/build_cloudflare.py` 生成 `release/Zuno-worker/` 并打包 `release/Zuno-worker.zip`。学习规则、页面、`/lab` 返回结构与后台口径沿用原模块；数据层改为 D1 异步查询；发码/备份改为 Bearer 调用 `/admin/api/*`。
- **单元测试**：`npm test` 67 项通过（原 64 项 + `cloudflare.test.js` 3 项：Bearer 管理 API 与级联删除、登录/隔离/跨账号读取被拒、学习流程事件/后台时间线/CSV/备份不含会话摘要）。`ZPD_EVIDENCE=1 npm test` 67 项通过。
- **真实运行检查**：`node checks/cloudflare.cjs` 通过——`wrangler dev` 本地 D1 持久化与 Static Assets、`invite.js add/list/delete`、`backup.js` 导出（拒绝覆盖）、双账号隔离、前测 0/10 → grow 答错/线索/暂停 → 查词/翻译草稿提交 → blocked 操作，后台时间线含“查词「however」”“操作未完成”等 12 类文案，CSV 带 BOM 且不含草稿与完整试用码，管理员 Cookie 不能调 `/lab`，Playwright 完成学员登录、首页、手机阅读练习页、后台列表与个人页，控制台 0 报错。旧版 `node checks/admin.cjs` 仍通过。
- **数据边界**：`private/study.json`（`b5495c14…`）与 `progress.json`（`0a7dfdf1…`）与开工前一致；测试全部使用临时目录与本地 D1。
- **截图**：`cloudflare-login.png`、`cloudflare-home.png`、`cloudflare-grow-mobile.png`、`cloudflare-admin-list.png`、`cloudflare-admin-user.png`、`cloudflare-admin-user-mobile.png`。
- **未验证（不计入通过）**：真实 Cloudflare 账号部署（`wrangler login`、`wrangler d1 create`、自定义域名、Secret 写入、`wrangler deploy`）、线上 D1 延迟与配额、`*.workers.dev` 国内可达性、真实手机、两位试用者实际使用与第 7 天复测。

## 最新验收 · 两人内测观测后台（2026-12-24）

`npm test` 64 项通过（原 55 项 + 9 项新增：发码备注/迁移、事件隔离与级联、阶段摘要、grow/practice/test/records 事件映射、统计、CSV）。`ZPD_EVIDENCE=1 npm test` 64 项通过。`node checks/admin.cjs` 通过：两个试用码带备注/批次与码尾号；登录/失败登录/退出、页面打开、限时测验开始与交卷（0/10）、阅读练习开始/答错/线索/暂停、查词、翻译提交、被拦截操作都进入时间线；两个账号数据相互隔离，用 B 的登录读 A 的存档返回 400；无口令、学员 Cookie、错口令都被挡在 `/admin` 外；管理员 Cookie 不能调 `/lab`，后台 POST 返回 404 且不改进度；CSV 带 BOM、含中文时间线、不含草稿文本与完整试用码；`backup.js` 备份中 sessions/admins 为 0，students=2、events≥15。从 `release/Zuno` 新版试用包单独运行 `checks/release.cjs` 通过；`checks/growth.cjs`、`checks/navigation.cjs` 回归通过。`private/study.json`（`b5495c14…`）与 `progress.json`（`0a7dfdf1…`）与开工前一致。

截图（隔离演练库）：[试用者列表](admin-list.png)、[个人过程](admin-user.png)、[手机列表](admin-list-mobile.png)、[手机个人页](admin-user-mobile.png)。浏览器控制台 0 报错，320–1440 无横向溢出。

未验证（不计入通过）：真实部署环境（HTTPS、反向代理、持久卷、平台登录限流）、管理员口令强度、两位试用者的实际使用与第 7 天复测、后台在更大用户量下的性能。2 人样本只用于发现卡点，不用于报告学习效果。

## 最新验收 · 全科分层与词汇（2026-12-24）

独立存档运行 `npm test` 共 74 项通过。八组 Chrome 检查均通过，涉及双首页、旧档、阅读专项、全科与原声、模拟一周、旧路由及回滚、六档导航位置和移动端词汇。撤销与恢复仅在副本验证。本人存档和原型进度校验值均与本轮开工前一致。

[手机选科](hub-mobile.png) · [词汇初试](vocab-mobile.png) · [分层帮助](vocab-help-mobile.png)。截图来自隔离测试。真机、真实上手理解及学习效果仍待验证。

## 上一轮验收存档

**结论（2026-12-24）**　软件验收通过：67 项单元测试、30 条路径用例、7 天隔离存档、旧档恢复与全科回归全部通过，两首页的掌握度面板一致。真实学习效果、真人首屏测试、真机与等时随机对照尚未验证，逐项列在第 4 节。

验收只用独立存档文件与模拟时钟，未写入 `private/study.json` 和 `progress.json`。开工前后校验和一致：

- `private/study.json` `adfd2122bdf45db28ee319731c1f8454e83147fa879ab5abfbce249ab5af7b1f`
- `progress.json` `0a7dfdf1b10e5eb982d7e193a110fb29d76db0eebb3196901c5bdd3b43cebaae`

## 1. 软件验收

| 验收项 | 命令 | 结果 | 证据 |
|---|---|---|---|
| 单元测试与规则 | `npm test` | 67 通过，0 失败 | 终态输出见下 |
| 三类路径回放 | `ZPD_EVIDENCE=1 npm test` | 67 通过；独立、线索、基础各 10 条，共 30 条轨迹 | `paths.json` |
| 跨 7 天隔离存档 | `node checks/growth.cjs` | Chrome 通过，7 天逐日推进 | `week.json`、`verified-desktop.png`、`verified-mobile.png`、`first-mobile.png`、`hint.png`、`probe.png`、`review-desktop.png`、`review-mobile.png` |
| 旧存档恢复 | `node checks/restore.cjs` | 通过，320/375/390/768/1440 无横向溢出 | 旧字段完整保留；仅复制 `private/backups/before-zpd-20261223-234911/study.json` |
| 阅读技巧专项 | `node checks/sprint.cjs` | Chrome 通过，桌面与手机、刷新、自定义时长、续练、复测、回原文 | 折叠栏先展开再操作 |
| 全科复习与原声 | `node checks/practice.cjs` | 通过，4 套 MP3 逐字节、Range、续听、日练 | 输出见下 |
| 旧实验页 | `node checks/browser.cjs` | 通过 | 覆盖地图、导入、提示、7 题、暂停、FDE、沟通 |

`npm test` 终态：`# tests 67`、`# pass 67`、`# fail 0`。

`week.json` 摘要：模拟前测 6/10、复测 8/10（达标）；七天首次独立通过目标数依次为 0、2、2、3、3、3、3；第 7 天复测使用与前测不重叠的试卷。第 1 天出现待定位 → 需提示，经基础探测回到需提示，第 2 天隔日独立通过。全程为模拟证据，不代表真实提分。

浏览器检查视口：`growth.cjs` 390 宽手机、`restore.cjs` 320–1440、`sprint.cjs` 1360 与 390。均为桌面 Chrome 的模拟视口，未上真机。

## 2. 本轮界面修订（2026-12-24）

用户要求把 UI/UX 优化到可正常使用，取舍已追加到[决策记录](decisions.md)第 11–15 条。

| 问题 | 改动 | 复查 |
|---|---|---|
| 前测后首页并列两个主按钮（继续练习、开始专项），与 PRD「下一步一个可直接开始的动作」冲突 | 前测后只保留掌握度面板的「开始练习 / 继续练习」；「阅读技巧专项」改为折叠栏 `details.drill`，有进行中会话或 5 组完成时自动展开 | `sprint.cjs` 展开后全部通过；`growth.cjs` 首页无需展开面板 |
| 选项悬停呈绿色、选中也是绿色，与「答对」同色 | hover 改中性描边；当前选择用蓝灰；绿色只标正确答案并带 ✓ | 截图 `hint.png`、`verified-mobile.png` |
| 首次答错只把选项变红，没有文字回应 | 答错即显示「未答对 · 再看高亮线索」，同时高亮原句线索 | `growth.cjs` 新增断言通过 |
| 学习页「暂停并保存」和底部三个操作是纯文字，手机热区小 | 暂停改描边按钮；底部操作最小高度 44px；补 `a:focus-visible` | 390/320 无溢出 |
| 证据弹窗在手机上换行凌乱；词表页 `details` 套卡片过大；操作是纯文字 | 弹窗条目改为标题+状态+来源+证据+下一步；词表行内展开，加入复习与翻页按钮化 | 见 `research/feedback/` 下截图及手检 |
| 各入口请求 favicon 返回 404 | 五个 HTML 入口补 `<link rel="icon">` | 浏览器控制台 0 报错、0 个 4xx |

## 3. 可复核的判定规则

- 独立通过需当天与至少 24 小时后各在不同陌生情境首次无帮助答对；后一次无查词、无提示、未见答案。
- 原题重做、看过答案、跳过、查词、带提示答对、超时均不升级独立通过（见 `growth.test.js` 对应用例）。
- 两首页同一份阅读证据：`review.html` 与 `/` 的 `.zpanel` 文本去掉空白后逐字相同（`growth.cjs` 第 2 天断言）。
- 任何任务区不出现解释性小字：首页 `.zpanel small, .zaction p` 计数为 0；静态稿禁用句式检查通过。

## 4. 未验证与失败项（不计入通过）

| 项目 | 状态 | 说明 |
|---|---|---|
| 真人首屏理解测试 | 待做 | PRD 第 5 节要求新用户从桌面和手机各进一次，尚未招人测试 |
| 真实七天学习效果 | 待验证 | 现有 30 条与 7 天结果是规则级模拟；原声听力、真题成绩与个人提分未测 |
| 个性化优势（等时随机对照） | 待验证 | 未做同人同日随机分配，不能报告方向 |
| 真机 | 待做 | 只跑了 Chrome 模拟视口 |
| 口述、拍照、文字导入目标 | 未实现 | PRD 列为规划入口 |
| 离线快照与失败重试界面 | 未实现 | 保存失败仅在服务端防写坏档；页面提示仍待做 |
| 首次短测题量 | 固定 4 题 | 分层追问只在正式前测后的补弱环节 |
| 卷面等值与难度校准 | 未完成 | 十题正确数不换算四级总分；难卷高分标量程上限 |

## 5. 重跑方式

在本目录依次运行：

```
npm test
ZPD_EVIDENCE=1 npm test
node checks/growth.cjs
node checks/restore.cjs
node checks/sprint.cjs
node checks/practice.cjs
node checks/browser.cjs
node checks/practice-week.cjs
node checks/navigation.cjs
node checks/word-mobile.cjs
node checks/admin.cjs
node checks/cloudflare.cjs   # 需先 npm install 与 npm run worker:build
```

都需要本机 Chrome 与可解析的 Playwright；默认读取 `playwright`，可用 `PLAYWRIGHT_PATH` 指向模块。`checks/admin.cjs` 不依赖浏览器，用隔离 SQLite 与 HTTP 请求完成。其余浏览器检查各自使用临时存档，结束时打印 PASS 并刷新 `research/feedback/` 中的截图与 `paths.json`、`week.json`。真实存档不会被写入。

## 用户画像验收（2026-12-24，模拟，仅软件验收）

脚本 `checks/personas.cjs`，独立 LAB_FILE、模拟时钟与浏览器上下文，结果 `personas.json`，截图 `persona-*.png`。9 个画像共 59 项判定，53 项通过，6 项未通过归为 5 个待修问题。全部证据来自模拟作答，不代表真实提分。

| 画像 | 覆盖流程 | 判定 |
|---|---|---|
| 只看不学的新人（390px） | 首屏、证据弹窗、词表溯源、离开 | 8/8 通过；单主行动、无任务小字、无横向溢出、0 报错 |
| 低分依赖型（前测 2/10） | 可选小测、答错线索、暂停、查词加词撤销 | 7/7 通过；提示、查词、暂停均未升级独立通过 |
| 中等卡题型（前测 6/10） | 两首页一致、7 天隔日、第 7 天陌生卷复测 | 6/6 通过；复测卷与前测 0 重叠，10/10 达标 |
| 高分全对型（前测 10/10 + 难卷 10/10） | 换难卷、量程上限、后续动作 | 5/7；2 项未通过，见问题 1 |
| v2 全错低分型 | 诊断 6 步、假设、7 天计划、复测修订 | 6/7；未命中词汇假设，见问题 2 |
| v2 高信心错题型 | 稳定误解假设、可证伪指标、复测修订 | 7/7 通过 |
| v2 全对型 | 兜底「限时综合」假设与计划 | 7/7 通过（任务内容为占位） |
| v2 每天 15 分钟 / 每周 5 天 | 时间预算与可学天数约束 | 6/8；2 项未通过，见问题 3、4 |
| v2 中途退出 | 作答保存与重开续练 | 1/2；未通过，见问题 5 |

待修问题：

1. 线上内测版高分路径：结果区写「换用独立外卷继续验证」，界面没有独立外卷入口；掌握度面板 `.zaction` 为空，只剩「开启新一轮」和「回原文找证据」。决策 38 的「全对也要有进阶路径」在线上版尚未落地。
2. `prototype/v2/diagnostic.html` 的 `buildHypotheses` 按单题权重排序，词汇 0/6 时权重 60 排在定位 85、推断 70、听力 70 之后，全错画像拿不到「词汇句中义」假设。
3. `prototype/v2/plan.html` 的 `buildWeek` 未把每天分钟数用于压缩任务，设定 15 分钟时每日排到 15/23/18/20/18/20/25 分钟。
4. `prototype/v2/plan.html` 固定生成 7 天，`goal.days` 仅展示，未参与排程（PRD-v2 §3、§6 要求受每周可学天数约束）。
5. `prototype/v2/diagnostic.html` 的 `step` 未写入 localStorage，刷新后回到「目标」，作答保留但无法续到中断步骤（PRD-v2 §3「中途退出保留已完成部分」、决策 05「重开续练」）。

同轮全量回归：`npm test` 67/67、`ZPD_EVIDENCE=1 npm test` 67/67（30 条路径轨迹），`checks/` 下 12 组脚本全过；`private/study.json` `b5495c14…` 与 `progress.json` `0a7dfdf1…` 与开工前一致。

### 修复与复验（2026-12-24 15:30，决策 41）

5 个问题全部修完，`node checks/personas.cjs` 9 个画像 59/59 通过，`npm test` 67/67、`ZPD_EVIDENCE=1 npm test` 67/67、`checks/` 12 组脚本全过。

- 高分上限：`public/score.js` 文案改为「换一套新卷继续验证」；`public/panel.js` 在 `ceiling` 时显示「已到难卷上限」+「换一套新卷 →」按钮，点击回到前测起点并显示「换一套新卷再测」。线上已 `wrangler deploy`，用登录会话核对 `/panel.js`、`/score.js` 为新版。
- v2 词汇权重：`buildHypotheses` 词汇权重改为 `60 + (6 - vc) × 4`，全错画像进入前 3。
- v2 时间预算与可学天数：`plan.html` 新增紧凑时长档（每日 ≤15 分钟）与按周天数的休息日（5 天休周三/周六，6 天休周六）；休息日复测顺延到下一个学习日，超预算按优先级移出任务并在页头写明「预算未排」。v2-busy 复验每日 9/13/0/8/10/0/13 分钟，学习日 5、休息日 2。
- v2 续练：`step` 写入 localStorage，刷新回到中断步骤。
- 构建脚本：`release/build_cloudflare.py` 重建时保留已部署的 `database_id` 与 `ZUNO_ORIGIN`。本轮重建曾把 `release/Zuno-worker/wrangler.jsonc` 覆盖回模板占位值，已恢复并部署；后续重建不会再丢。

以上仍为模拟画像的软件验收，真实学习效果与真人首屏未验证。
