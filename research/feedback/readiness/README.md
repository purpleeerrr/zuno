# 学习记录 · 累计进度、分项复测与新手指南

[桌面首屏](progress-1280.png) · [手机首屏](progress-390.png) · [只做过短句](short-progress.png) · [换卷复测](paired.png) · [模考录入](entry.png) · [两次达标示意](both.png)

在学习记录点新手指南，依次体验[累计进度](guide-390-1.png)、[分项复测](guide-390-2.png)和[整卷要求](guide-390-3.png)。截图均为隔离模拟存档。

- `npm test` 中的 readiness.test.js 覆盖跨周、超过 120 条提交、整卷与片段重合、部分作答、撤销恢复、不同难度、辅助作答、同日、同卷、过期、题型权重、缺批改与目标切换。
- `node checks/readiness.cjs` 检查 320、390、1280 三种宽度，验证指南与真实目标对齐、上一步、跳过、整卷记录与复测相互隔离。前测已过去 15 天时，周量为零，累计仍为 10 题。换卷交卷后经导航回到记录，累计更新为 20 题，答对数从 6 到 8，无需重载。
- `node checks/reading-start.cjs` 与 `node checks/release.cjs` 覆盖新手十步、已完成短句后重看、已交阅读卷后查看掌握标准、账号隔离和恢复进度。另用隔离构建确认原创试用包在无计划页时返回选科页。
- 同时通过 `npm run bank:check` 和 prep、navigation、restore、practice、practice-week、sprint、chapters 浏览器检查。软件通过不代表真实学习增益，自报整卷参考线的预测效度待验证。

决策 52 已验证[点击后停留](reading-390.png)。在 320、390、1280 宽度下点击展开，等待后检查原题型列表仍在视口，确认阅读后再定位复测条件。
