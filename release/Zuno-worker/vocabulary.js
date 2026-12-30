// Each example is written for training. No sentence is taken from an assessment.
export const contexts = {
  however: [
    "It was raining. However, the match continued.",
    "The room is small. However, it gets plenty of sunlight.",
    "Tickets were free. However, very few people came.",
  ],
  research: [
    "The team did research on sleep.",
    "Her research explains how birds find their way home.",
    "Years of research led to a better battery.",
  ],
  risk: [
    "There is a risk of ice on the road.",
    "A helmet lowers the risk of injury.",
    "The bridge is at risk of collapse.",
  ],
  likely: [
    "Rain is likely this afternoon.",
    "Students who sleep well are more likely to remember new words.",
    "Which route is most likely to save time?",
  ],
  recent: [
    "Have you read the recent report?",
    "A recent storm damaged the roof.",
    "Bus fares have risen in recent years.",
  ],
  change: [
    "We noticed a change in his voice.",
    "The new timetable is a big change for parents.",
    "Even a small change can improve the recipe.",
  ],
  provide: [
    "The trees provide shade.",
    "Does the school provide lunch?",
    "Local guides provide maps for visitors.",
  ],
  impact: [
    "The impact of the storm was clear.",
    "Tourism has a major impact on local jobs.",
    "We measured the impact of smaller classes.",
  ],
  increase: [
    "There was an increase in sales.",
    "The city saw a sharp increase in rent.",
    "We expect an increase in demand.",
  ],
  achieve: [
    "I hope to achieve my goal.",
    "What did the project achieve?",
    "Both teams worked hard to achieve the same result.",
  ],
  result: [
    "The final result surprised us.",
    "We waited for the test result.",
    "The delay was the result of heavy snow.",
  ],
  support: [
    "She needed support from friends.",
    "Public support for the plan grew.",
    "The school offers extra support during exams.",
  ],
  require: [
    "Some jobs require travel.",
    "Young plants require regular watering.",
    "These books require careful handling.",
  ],
  evidence: [
    "The police found no evidence.",
    "What evidence supports that idea?",
    "There is little evidence of a link between the two.",
  ],
  reduce: [
    "We can reduce waste by reusing bags.",
    "Trees help reduce street noise.",
    "The new route will reduce travel time.",
  ],
  affect: [
    "Can music affect your mood?",
    "High prices affect small businesses.",
    "Clouds may affect the amount of power we produce.",
  ],
  although: [
    "Although it was late, we stayed.",
    "He came to class although he felt ill.",
    "Although the box looks heavy, it is empty.",
  ],
  consider: [
    "Please consider both choices.",
    "We must consider the cost first.",
    "Did you consider moving closer to work?",
  ],
  improve: [
    "Reading can improve your writing.",
    "We plan to improve bus services.",
    "Daily practice will improve your balance.",
  ],
  benefit: [
    "One benefit of cycling is better health.",
    "The main benefit is lower rent.",
    "Is there any benefit to starting early?",
  ],
  afford: [
    "I cannot afford a new phone.",
    "Few families can afford the rent here.",
    "Can the school afford more books?",
  ],
};

// [minimum cue, worked meaning]. These match the sense used in all three examples.
export const scaffolds = {
  however: [
    "前后两句是顺着说，还是出现了意外？",
    "前一句让人有一个预期，后一句打破它。这里用 however 表示「然而」。",
  ],
  research: [
    "看看是谁在做这件事，以及他们想弄清什么。",
    "为了回答一个问题而收集、分析资料，research 在这里指「研究」。",
  ],
  risk: [
    "句中的坏结果一定会发生吗？",
    "事情还没发生，只是存在危险。risk 指发生坏结果的「风险」。",
  ],
  likely: [
    "说话人有多确定？",
    "事情发生的可能性大，但并非一定发生。likely 表示「很可能」。",
  ],
  recent: [
    "留意事件离现在有多久。",
    "说的是离现在很近的一段时间。recent 表示「最近的」。",
  ],
  change: [
    "比较前后的状态。",
    "现在和之前不一样。change 在这里是名词，指「变化」。",
  ],
  provide: [
    "找出谁给了谁什么。",
    "主语让别人能得到某种东西。provide 在这里指「提供」。",
  ],
  impact: [
    "一件事让另一件事发生了什么变化？",
    "观察前者对后者造成的作用。impact 在这里指「影响」。",
  ],
  increase: [
    "想象一下数字会向哪个方向走。",
    "数值比过去更大。an increase in 表示某项数字的「增加」。",
  ],
  achieve: [
    "找一找句中想达成的目标。",
    "强调经过努力把目标变成事实。achieve 意为「达成」。",
  ],
  result: [
    "想想事情发生后能看到什么。",
    "前面的过程有了结局。result 在这里是名词，指「结果」。",
  ],
  support: [
    "有人或某个计划得到了什么帮助？",
    "可以是实际援助，也可以是态度上的赞同。support 指「支持」。",
  ],
  require: [
    "后面列出的是可选项还是必要条件？",
    "缺少后面的条件就难以完成任务。require 表示「需要」。",
  ],
  evidence: [
    "什么能用来证明一件事？",
    "可用来判断说法是否成立的材料叫 evidence，即「证据」。",
  ],
  reduce: [
    "目标是让某个量变大还是变小？",
    "让数量或程度变小，reduce 意为「减少、降低」。",
  ],
  affect: [
    "哪个因素可能让另一个事物改变？",
    "这里需要动词，affect 表示「影响」。",
  ],
  although: [
    "两部分事实与预期相符吗？",
    "先承认一个事实，另一件事依然成立。although 表示「虽然」。",
  ],
  consider: [
    "决定之前，需要对什么动脑筋？",
    "把某件事放进决策过程，consider 表示「考虑」。",
  ],
  improve: [
    "比较行动前后的好坏。",
    "做出改变使情况更好，improve 表示「改善、提高」。",
  ],
  benefit: [
    "句中提到的结果对人有利吗？",
    "做某件事带来的积极结果叫 benefit，即「好处」。",
  ],
  afford: [
    "留意价格和手头的钱。",
    "有足够的钱负担开销，afford 表示「买得起、负担得起」。",
  ],
};
