# 四级资料审计

## 哪些材料可以计分

[南京大学公开自测库](https://eol.nju.edu.cn/cet4/) 原始 18 套。2025 年 12 月第一、二套正文不完整，初筛排除。余下 16 套、32 篇、160 题逐项比较网页、同站原卷 PDF 和解析 PDF。

| 检查 | 数量 | 说明 |
|---|---:|---|
| 原卷文件能找到相同题干及四个选项 | 160 | 只比较英文字母序列，忽略数字、标点、大小写与空格 |
| 网页和配套解析答案字母吻合 | 160 | 属于同站录入一致性 |
| 配套解析能复核题干 | 118 | 另有 2 个差异，40 个缺失 |
| 跨网站抽查 | 39 | 38 个一致，1 个冲突。外部转载可能同源 |
| 进入计分池 | 110 | 按整篇排除，22 篇。两种练习入口共享库存 |
| 可展示解析中重复出现的原文片段 | 80 | 至少 4 个连续英文词且在原文唯一，供对照，不作为语义判定 |

2024 年 6 月第一套第 51 题，网页问部分人的观点，解析题干却问作者观点，另一网站的答案也不同。2024 年 12 月第二套第 51 题对题干的表述同样不同。两篇都隔离。2025 年 12 月第三套与 2026 年 6 月三套解析缺可直接核对的完整题干，排除八篇。排除代表证据不足，不等于断言这些题都有错。

跨站逐题结果见 [cross.json](cross.json)。从第 46 题起，Y 表示相符，X 表示冲突，短横线表示未确认。核对来源为[快易知 2024.06 第一套](https://www.kuaiyizhi.cn/zh-cn/exams/cet/2024-06-cet4-paper1-zhenti/)、[第二套](https://www.kuaiyizhi.cn/zh-cn/exams/cet/2024-06-cet4-paper2-zhenti/)、[2024.12 第一套](https://www.kuaiyizhi.cn/zh-cn/exams/cet/2024-12-cet4-paper1-zhenti/)与[新东方 2025.06 第一套](https://cet4-6.xdf.cn/202606/15227400.html)。前三份按题干归一及答案比对，新东方按题号与解析含义抽核。打开链接可能提前看到真题。

## 词汇与能力边界

本机词库取自 [ECDICT](https://github.com/skywind3000/ECDICT)，附 [MIT 许可](ECDICT-LICENSE)。保留考试标签或出现在正文中的候选词，清理后 8,225 个拼写条目，其中 3,846 个带社区 CET4 标签。32 篇正文按小写英文字母切分有 2,649 种拼写，词库覆盖 2,634 种。没有合并词形、清除专名或验证每条释义。篇次是这个样本的计数，不能当作官方考频或考纲覆盖率。[剑桥词典 afford](https://dictionary.cambridge.org/dictionary/english/can-afford)用于首课词义核对。

计分只看题目正确数。[考试院试卷结构](https://cet.neea.edu.cn/html1/report/16123/196-1.htm)及[官方分数解释](https://cet.neea.edu.cn/xhtml1/folder/19081/5124-1.htm)用于界定范围。暂不提供按时长估计报道分、相似人群提分率或及格概率。参考[四级阅读、动机和词汇研究](https://pmc.ncbi.nlm.nih.gov/articles/PMC9798900/)，个人错因仍需要通过行为验证。

## 可复查流程

项目根目录按顺序运行 python3 research/update.py、python3 research/audit.py、python3 research/lexicon.py 本地ecdict.csv路径。需要 beautifulsoup4、pypdf。audit.py 获取 PDF，对同站材料逐项检查，clues.py 只记录匹配片段位置。standards.js 在运行时拦截不合格材料。跨网站状态需重新核查后手动更新。重启后运行 npm test 和浏览器检查，新增材料需同步更新页面审计数字。已有缓存限本机学习。
