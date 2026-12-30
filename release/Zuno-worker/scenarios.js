// Original, disjoint from the CET exam pool. Each row is a distinct use of the skill.
// Sentence (* evidence *), question, answer, distractor. The server shuffles choices.
export const targets = [
  [
    "费用由谁承担",
    0,
    "cover",
    "cover + 费用 → 承担这笔钱。余下的费用要看谁付。",
    [
      "The grant *covers tuition* but leaves housing costs to students.|学生自己付哪笔钱？|住宿费|学费",
      "A museum pass includes lunch. It *does not cover transport*.|持卡人还需要付什么？|交通费|午餐费",
      "The patient pays for glasses. Eye tests *are covered by insurance*.|保险报销什么？|检查费|眼镜费",
      "A warranty *covers parts only*. The shop charges by the hour for repairs.|顾客还得支付什么？|人工费|配件费",
      "The fee covers the guide. Meals *cost extra*.|报名费里包含什么？|导游费|餐费",
    ],
  ],
  [
    "分清下降和拒绝",
    0,
    "decline",
    "decline + 邀请 → 拒绝。数字 + decline → 下降。",
    [
      "Sales held steady, but two shops *declined our offer*.|两家店做了什么？|拒绝提议|降低售价",
      "After a new bus route opened, *taxi use declined*.|出租车的使用量怎样了？|下降|保持不变",
      "The author *declined to comment* on the new edition.|作者怎么回应？|拒绝评论|给出负面评价",
      "The village saw *a decline in births* despite a rise in population.|减少的是什么？|出生人数|总人口",
      "Demand doubled. The factory *declined the order* for lack of staff.|工厂为什么没生产？|人手不够，拒绝接单|需求下降，订单取消",
    ],
  ],
  [
    "找到主句的执行者",
    1,
    "who",
    "先把 who 引出的插入部分括起来，再把主语和主句动词连起来。",
    [
      "The nurse *who called the doctor* arranged the trip.|谁安排出行？|护士|医生",
      "The players *who trained with Lee* chose a new captain.|谁选出新队长？|球员|李教练",
      "A visitor *who overheard the guides* reported the fire.|谁报告火情？|参观者|导游",
      "The parents *who met the principal* raised the money.|谁筹到了钱？|家长|校长",
      "The workers *who questioned the manager* signed the letter.|谁签了信？|工人|经理",
    ],
  ],
  [
    "读懂被动关系",
    1,
    "by",
    "A was invited by B → B 邀请 A。by 后面的人发出动作。",
    [
      "The proposal was written by students and *approved by the dean*.|谁批准方案？|院长|学生",
      "The bridge *was designed by local engineers* and built by volunteers.|谁负责设计？|本地工程师|志愿者",
      "The singer *was interviewed by a student* for the school paper.|谁提问？|学生|歌手",
      "A plan proposed by drivers *was rejected by residents*.|谁反对方案？|居民|司机",
      "The report *was edited by a nurse* after a doctor drafted it.|谁编辑报告？|护士|医生",
    ],
  ],
  [
    "找出转折后的结论",
    2,
    "yet",
    "yet 在两个判断之间表示转折。分别看优点和最终决定。",
    [
      "The app is fast, *yet we cannot recommend it* until privacy improves.|现在推荐这款应用吗？|暂不推荐|推荐",
      "The bus is often late. *Yet most riders prefer it* to driving.|多数人更喜欢什么？|坐公交|自己开车",
      "The trial was small, *yet it justified a larger study*.|作者建议怎样做？|扩大研究|停止研究",
      "The bags look thin, *yet none broke* during testing.|实测结果如何？|全部完好|部分破损",
      "The plan looks affordable, *yet maintenance may double the cost*.|作者担心哪笔钱？|后期维护|首次购买",
    ],
  ],
  [
    "分清作者与他人观点",
    2,
    "argue",
    "先找发言人。I 表示作者，critics 或 supporters 指其他人。",
    [
      "Critics call the park wasteful. *I see it as a wise investment*.|作者觉得公园值得建吗？|值得|不值得",
      "I favor shorter meetings. *My colleagues argue for longer ones*.|谁想延长会议？|同事|作者",
      "Producers say the label is clear. *To me it remains confusing*.|作者认为标签怎样？|难懂|清晰",
      "Readers praised the ending. *I found it predictable*.|谁对结局有保留？|作者|读者",
      "Some argue that tests are unfair. *I support keeping them*.|作者希望怎么处理考试？|保留|取消",
    ],
  ],
  [
    "找出例外条件",
    3,
    "unless",
    "unless = 除非。先看通常的规定，再看哪种情况能打破规定。",
    [
      "Visitors pay for parking *unless they show a library card*.|有借书证并出示，要付费吗？|不用|要",
      "The match will go ahead *unless the field floods*.|场地没积水，比赛怎样？|照常举行|取消",
      "Refunds are denied *unless a receipt is provided*.|没有收据能退款吗？|不能|可以",
      "The alarm stays on *unless the green button is pressed*.|按下绿色按钮会怎样？|警报停止|警报继续",
      "Guests must register *unless they have an annual pass*.|哪些人可以免登记？|年票持有人|普通访客",
    ],
  ],
  [
    "定位截止时间",
    3,
    "by",
    "by Friday 包含周五。before Friday 要在周五之前。",
    [
      "Register *by Friday*. The workshop starts on Monday.|周五报名还来得及吗？|来得及|太晚了",
      "Applications close in May. Send proof *before April 1*.|4 月 1 日交证明可以吗？|不可以|可以",
      "Books must be returned *by noon*, although the desk closes at six.|下午一点还书逾期吗？|逾期|没有",
      "The train leaves at ten. Board *before 9:50*.|9:50 才上车符合要求吗？|不符合|符合",
      "Pay *by March 5* to keep the discount. Delivery is on March 8.|最晚哪天付款能打折？|3 月 5 日|3 月 8 日",
    ],
  ],
  [
    "判断结论适用范围",
    4,
    "some",
    "some 表示部分，样本的结论不能直接扩大到全体。",
    [
      "*Some residents* cycle to work. The survey covered one street.|能确定什么？|有居民骑车通勤|全城多数人骑车",
      "Every child *in the pilot class* finished the book.|哪一群孩子全读完了？|试点班|全校",
      "Of 100 farmers interviewed, *six sold online*.|证据支持哪项？|有受访者线上销售|全县只有六人线上销售",
      "The diet helped *most volunteers in one clinic*.|能确定受益的是谁？|该诊所多数志愿者|每位患者",
      "Only *two of twelve schools* changed their hours.|哪项符合数据？|多数学校没改|多数学校改了",
    ],
  ],
  [
    "区分相关与因果",
    4,
    "linked",
    "linked to 表示有关联。若两组还有其他差异，不能单凭对比认定原因。",
    [
      "Readers slept longer. *They also worked shorter hours*.|能断定阅读让人多睡吗？|不能，工时也不同|能，两组睡眠有差异",
      "Studies *linked green space to health* without testing why.|发现了什么？|有关联|已证明因果",
      "Scores rose after lunch changed. *Teachers also added tutoring*.|能单独确定午餐的作用吗？|不能|能",
      "Cyclists reported less stress, *but they lived closer to work*.|还有什么可能解释差异？|通勤距离|只有骑车能解释",
      "Higher rent was *associated with better transport*. The study measured no changes over time.|这项研究能支持什么？|两者相关|交通改善必然推高租金",
    ],
  ],
].map(([name, group, word, demo, lines], i) => ({
  name,
  group,
  word,
  demo,
  scenes: lines.map((l, j) => {
    const [line, q, yes, no] = l.split("|");
    const key = (i * 7 + j * 3 + Math.floor(j / 2) + Math.floor(i / 3)) % 2;
    return { line, q, key, opts: key ? [no, yes] : [yes, no] };
  }),
}));
export const starter = [
  ["基础词义", "Her bag is light.", "这个包怎么样？", "很亮", "很轻", 1, 0],
  [
    "语境词义",
    "The company will meet the cost of travel.",
    "公司会做什么？",
    "承担费用",
    "降低费用",
    0,
    0,
  ],
  [
    "句子结构",
    "The girl who called Tim won the prize.",
    "谁获奖了？",
    "女孩",
    "Tim",
    0,
    1,
  ],
  [
    "条件判断",
    "Only members may borrow books.",
    "没有会员资格，可以借吗？",
    "可以",
    "不可以",
    1,
    3,
  ],
];
// Prerequisite tasks are separate from the delayed transfer pool.
const meanings = [
  [
    "A ticket covers admission.",
    "cover 在这里表示什么？",
    "包含费用",
    "遮盖",
    0,
  ],
  [
    "They declined an invitation.",
    "declined 在这里表示什么？",
    "减少",
    "婉拒",
    1,
  ],
  ["The writer who left is ill.", "who 指谁？", "作者", "读者", 0],
  ["The note was sent by Jo.", "by 引出谁？", "收件人", "发件人", 1],
  ["Cheap, yet useful.", "yet 表示什么？", "转折", "结果", 0],
  [
    "Some argue that fees are high.",
    "argue 在这里表示什么？",
    "争吵",
    "认为",
    1,
  ],
  ["Unless it rains, we walk.", "unless 表示什么？", "除非", "即使", 0],
  ["Send it by Friday.", "by 包含周五吗？", "不包含", "包含", 1],
  ["Some stars are bright.", "some 指的是？", "一些", "全部", 0],
  [
    "Exercise is linked to sleep.",
    "linked to 表达什么？",
    "完全取决于",
    "有关联",
    1,
  ],
];
const syntax = [
  [
    "Mia was paid by Leo.",
    "谁付了钱？",
    "Leo",
    "Mia",
    0,
    "Mia 是收款人，by Leo 指付款人。",
  ],
  [
    "The students who met Kim laughed.",
    "谁笑了？",
    "Kim",
    "学生",
    1,
    "The students → laughed。who met Kim 修饰学生。",
  ],
  [
    "The driver thanked the doctor who called.",
    "谁打了电话？",
    "医生",
    "司机",
    0,
    "who 紧跟 the doctor，指打电话的医生。",
  ],
  [
    "The bag Ann packed was lost.",
    "什么丢了？",
    "Ann",
    "包",
    1,
    "The bag → was lost。Ann packed 修饰包。",
  ],
];
const conditions = [
  [
    "Only staff get free tea.",
    "访客能免费喝茶吗？",
    "能",
    "不能",
    1,
    "Only staff 把免费范围限定为员工。",
  ],
  [
    "Bring a pen if you want to write.",
    "想写字该带什么？",
    "笔",
    "书",
    0,
    "if 引出条件，Bring a pen 是要求。",
  ],
  [
    "The pool is closed except on Sundays.",
    "周日开放吗？",
    "不开放",
    "开放",
    1,
    "except 排除周日，所以周日开放。",
  ],
  [
    "A seat is guaranteed only with a booking.",
    "没预订就一定有座吗？",
    "不一定",
    "一定",
    0,
    "only with a booking 限定了保证有座的条件。",
  ],
];
export function prerequisite(i, n, stage) {
  const at = (i + n) % 4;
  if (!stage) return ["词义", ...meanings[i], targets[i].demo];
  return stage === 1 ? ["句法", ...syntax[at]] : ["条件", ...conditions[at]];
}
