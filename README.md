# Zuno · 四级复习

**Grow at your own pace.**　小猫 Zumi 陪你练英语。

[产品初心与需求 PRD](PRD.md)　[验收与截图](research/feedback/acceptance.md)　[ZPD 实验设计](research/ZPD-plan.md)

[历次需求与红框反馈](research/feedback/decisions.md)　[继续工作](handoff/zpd-plan.md)　[大纲词表](http://127.0.0.1:4177/words.html)

[全科复习](http://127.0.0.1:4177/review.html)　[阅读前测与复测](http://127.0.0.1:4177/)　[听力来源与核验](research/listening.md)

双击「启动练习.command」进入阅读测练。选一个连续时段开始前测，或点「先体验小测」做 4 题。听力、词汇等练习从顶部「全科复习」进入。音频、题目和词典保存在本机。查阅外部原卷和解析链接需要联网。

从导航进入[学习记录](http://127.0.0.1:4177/review.html#records)，查看分科实测、近七天练习量和章节进度。在「整卷验证」中可以单独补充线下模考与写译批改。见[状态示意与验收](research/feedback/readiness/README.md)。

### [全科复习](http://127.0.0.1:4177/review.html)

- 先选词汇、听力、阅读、翻译或写作，再选时长和题型。圆环统计已交卷的不同材料所占比例。练过的题目不重复计数。可以从首页继续未完成的练习。
- [核心词练习](http://127.0.0.1:4177/review.html#word)每组最多 5 词。优先复习到期错词、提示词和收藏。遇到困难可先看提示，再看示范。独立通过需要两次间隔至少 24 小时的新语境首答成功。例句不足时标记待换题。旧版未完成词组可单独继续。
- [学习记录](http://127.0.0.1:4177/review.html#records)可查看交卷历史，撤销或恢复列出的测练条目。请先核对日期与范围，专项按当前组进度整体撤销。出现冲突时禁止覆盖新进度。已见文章仍保持已见。

- [我的备考计划](http://127.0.0.1:4177/review.html#plan)按目标、周数与分科首测结果安排新题。见[备考依据和真人试用](research/四级题库与分层备考.md)。
- 本机有 20 份听力原声共 500 题。新存档可日常练习 18 份或 144 段，另有 2 份留给首测与复测。交卷后可重听提问，整套录音还可以按题号跳段。整套和分段使用同一份题，同题重练不代表陌生题提升。
- 共 36 篇选词填空、36 篇长篇匹配及 62 篇有解析的仔细阅读。仔细阅读避开已预留试卷，默认给两轮对照测验留出 8 篇，实际可用数量随存档变化。识义练习覆盖已提取的 6,120 个去重拼写，含关联词。正文点词可查词并加入复习。阅读和听力的错题次日重新出现，使用原题。
- 写作 36 题、翻译 32 题，支持自动保存初稿、查看参考思路或范文、保留修改稿。按自评处理。复习记录可回看最近 120 组，完整本地存档在 private/study.json。
- 运行 `npm run bank:check` [核对题库](research/题库审计.md)。使用 `node checks/prep.cjs` 与 `node checks/practice.cjs` 验证日常复习、原声与断点续听。测试使用隔离存档。仅供个人学习。

## 阅读专项

[进入精练](http://127.0.0.1:4177/)　[资料质量记录](research/quality.md)

服务关闭后双击「启动练习.command」或在本目录运行 npm start。本机单人使用，已见试卷记录保留在 private/study.json。progress.json 保留原型记录。重启不会清空数据。新练习为本地编写的教学流程，无需在线模型。

## 从前测到复测

1. **先测水平。** 选 15、20 或 30 分钟，做两篇共 10 题。开始后连续计时，刷新保留答案。普通卷答对至少 8 题，换更难的卷重测。难卷仍答对至少 8 题会提示当前测验的上限。
2. **交卷看计划。** 分数、目标、训练顺序和进度都在首页。可以直接离开，下次打开再练。错题按题干词语与长度粗分为五类，错误数多的优先，同分参考已有误答。空题计错，排序时排除。分类只是训练线索。
3. **补弱与验证。** 首屏「基础小测」可先做 4 题再离开。正式前测后在掌握面板选 1 到 120 分钟，按推荐练。独立失败后高亮原句，仍不会就看示范、测词义和句法条件，再换题。独立通过需在两道未见过的情境中无帮助答对，间隔至少 24 小时。点「全部目标」看证据和大纲行号。这里只统计 10 项能力。
4. **阅读技巧专项。** 展开首页折叠栏「阅读技巧专项」，快选或自填 1 到 120 分钟。每组依次试做、跟练、独立做、换题验证。答错会触发短练，答对补练不覆盖首次成绩。每组结束自动接下一组，暂停后可继续或重新选时长。关闭页面后只补计最近一次同步以来最多 15 秒。全部 5 组完成后提前结束，24 小时后可做隔日回忆。新一轮会重用教学例题，练习正确数不能当作陌生题成绩。
5. **同限时换卷复测。** 有独立新题答对或已完成技巧专项一组即可提前复测。第七天满足条件，面板直接提供复测。复测至少 8 题且比前测多答对至少 2 题才达标。成绩页可以回原文选证据，再核对答案。文章按平均句长和长词比例粗配，尚未用外部样本校准难度。十题正确数不能直接换算为四级总分。

[Zuno 45 秒速览](demo/Zuno-45s.mp4) 与 [USP 介绍片](demo/Zuno-USP.mp4) 使用隔离存档、模拟材料和模拟成绩。真实提分效果待验证。

旧版「芽点」阶段的交接、录屏、研究与原型代码已归档到 `archive/芽点/`，不参与当前运行与测试。

## 验证与设计参考

运行 `npm test`。新路径的自动化见 `ZPD_EVIDENCE=1 npm test` 与 `node checks/growth.cjs`；Cloudflare 版另跑 `npm run worker:build && node checks/cloudflare.cjs`；本轮验收结论、证据与待验证项见[验收报告](research/feedback/acceptance.md)。首页在前测后只保留掌握度面板一个主行动，阅读技巧专项默认折叠在其下。安装 Playwright 并准备 Chrome 后，运行 `node checks/sprint.cjs` 和 `node checks/browser.cjs`，可通过环境变量 `PLAYWRIGHT_PATH` 指定模块位置。浏览器测试使用独立存档。

首页参考 [USWDS 步骤指示器](https://designsystem.digital.gov/components/step-indicator/) 和 [NN/g 识别优于回忆](https://www.nngroup.com/articles/recognition-and-recall/)，持续呈现当前步骤和下一步。组内采用[阅读理解策略示范与独立练习](https://educationendowmentfoundation.org.uk/education-evidence/teaching-learning-toolkit/reading-comprehension-strategies)，把线索放在原句和选项对照里。

## 邀请试用

**当前版本：Cloudflare Workers + D1。** [部署与运维说明](release/Zuno-worker/README.md) · [Worker 目录](release/Zuno-worker) · [两人内测准备](handoff/内测准备.md) · [本轮验收](release/验收记录.md)。数据在 Cloudflare D1，不需要常驻电脑或隧道；页面、`/lab`、只读后台 `/admin` 与旧版一致。`npm run worker:build` 从 `cloudflare-src/` 与试用题库重新生成 `release/Zuno-worker/`。

**旧版存档：** Node + SQLite 内测包在 `archive/Zuno-v1/`（原始 `Zuno-v1-trial.zip`、校验和与当时操作清单，不在本仓库内）。个人版本机版仍用本机 `private/study.json`，不受影响。

## 交给别人继续开发

**启动。** 需要 Node 22+，在项目根目录执行 `npm install && npm start`，打开 http://127.0.0.1:4177/。macOS 双击「启动练习.command」等价。端口用 `PORT` 覆盖。

**路径约定。** 源码读取 `private/`、`research/`、`public/` 时全部基于源码文件所在目录解析，支持从任意工作目录启动：`node /你的路径/server.js`。`LAB_FILE` 环境变量可指定学习存档位置，默认 `private/study.json`；该文件首次启动自动生成，仓库里不含任何个人学习存档、备份或部署凭据。验收脚本 `checks/` 与 `npm test` 默认在项目根目录运行。

**数据。** `private/` 里随仓库提供题目、词表、听力原声 mp3 与词典 `ecdict.csv`，`research/` 提供线索、核对表与验收记录。公开分发前请自行确认真题音频、文本与第三方词典的版权与授权范围；`research/ECDICT-LICENSE` 是词典许可说明。

**验收。** `npm test`（根目录全部单元测试）、`npm run bank:check`（题库与音频校验）、`node checks/prep.cjs`、`node checks/practice.cjs`。涉及浏览器与 Playwright 的检查见上文「验证与设计参考」。

### 上传到 Cloudflare（Workers + D1）

页面由 Workers Static Assets 提供，账号、试用码摘要、会话、学习进度和事件流水放在 D1。部署后不需要常驻电脑或隧道。以下命令在项目根目录执行，需要 Node 22+。源码在 `cloudflare-src/`，`npm run worker:build` 从源码与试用题库生成 `release/Zuno-worker/`；重建时会保留已填好的 `database_id` 与 `ZUNO_ORIGIN`。

1. 安装依赖并登录 Cloudflare：

   ```bash
   npm install
   npx wrangler login
   ```

2. 生成 Worker 包并创建 D1 数据库：

   ```bash
   npm run worker:build
   npx wrangler d1 create zuno
   ```

3. 填配置。把上一步输出的 `database_id` 填进 `release/Zuno-worker/wrangler.jsonc` 的 `d1_databases[0].database_id`（仓库里是占位符 `REPLACE_WITH_YOUR_D1_DATABASE_ID`），把 `vars.ZUNO_ORIGIN` 改成实际使用的 HTTPS 地址。访问地址必须与 `ZUNO_ORIGIN` 完全一致，否则 Host 校验会返回 400。`*.workers.dev` 在部分国内网络打不开，建议绑定自定义域名；在 Cloudflare 后台 → Workers & Pages → zuno → Settings → Domains & Routes → Add custom domain 添加，地址与 `ZUNO_ORIGIN` 保持一致。

4. 设置管理口令并部署：

   ```bash
   cd release/Zuno-worker
   npx wrangler secret put ADMIN_TOKEN      # 一串至少 32 位的长口令
   npx wrangler deploy
   ```

   数据库表在第一次请求时自动创建。验证：`curl https://你的域名/healthz` 输出 `ok`。

5. 发试用码与登录。仍在该目录执行，换成自己的域名和口令：

   ```bash
   export ZUNO_ORIGIN=https://你的域名
   export ADMIN_TOKEN=同一串长口令
   node invite.js add "我自己" "第一批"
   node invite.js list
   node invite.js delete 用户ID
   ```

   学员打开 `https://你的域名/login` 输入试用码；后台在 `/admin/login` 输入 `ADMIN_TOKEN`。数据库只保存试用码的 SHA-256 摘要与末四位。应用内没有登录限流，后台暴露在公网时建议加 Cloudflare Rate limiting 或 Access。

6. 本地调试与备份：

   ```bash
   cd release/Zuno-worker
   npx wrangler dev --ip 127.0.0.1 --port 8787 \
     --var ZUNO_ORIGIN:http://127.0.0.1:8787 --var ADMIN_TOKEN:dev-token
   ZUNO_ORIGIN=http://127.0.0.1:8787 ADMIN_TOKEN=dev-token node invite.js add "测试" "本地"
   ```

   本地 D1 数据存在 `.wrangler/state/`，删除该目录即重置，与线上数据库无关。线上导出不含会话的 JSON 备份：`node backup.js /自己选的目录/zuno-backup-日期.json`（权限 600，加密保存）；误删或改坏数据优先用 Cloudflare 控制台的 D1 Time Travel 回滚。更完整的运维说明见 [Worker 说明](release/Zuno-worker/README.md)。
