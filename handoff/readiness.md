# 学习记录与分步指引 · 决策 48–51
阶段为本地软件验收完成，未部署，尚未验证真实学习效果。
入口 /review.html#records。题库累计用原题去重，分开记录短句、精讲和短练，近七天收在明细内。配对测评和自报整卷互不污染，参见 PRD.md。
public/panel.js、public/growth.css 保留决策 50 的真实点击、十步高亮与跨页续播。学习记录就地重看改为三步。已测用户按当前进度收尾，指南不替用户答题或启动计时。
public/review.js 进入记录时取最新存档，独立短句进度与题库分开。prep.js、practice.js、sprint.js 处理分项对照、材料去重和累计留存。
独立 LAB_FILE 下 npm test 90 项、npm run bank:check、readiness、reading-start、release、prep、navigation、restore、practice-week、sprint、chapters、practice 通过。隔离原创试用构建也通过引导验证。
截图与复验见 research/feedback/readiness/README.md。4368 使用已有预览档，没有恢复已撤销的成绩，重启与读取前后文件校验一致。
下一步请不同基础的真实学生自行查看进度、复测与整卷要求，记录能否正确说明下一步。无真实提分和过级概率证据。
决策 52 已实施。展开、切时限、换页后停留阅读，主动确认才定位下一步。隔离档 90 项单测和 release、reading-start、readiness 三组 Chrome 检查通过。未发布，真人学习效果待验证。
