// Original prompts for the optional within-person pilot. Each block uses two
// matched pairs. A row has an initial task, one clue, teaching and a held-out task.
// The three choices in each stored question start with the key.
export const pairs = [
[
 ['charge','The hostel charges a dollar for towels.|毛巾怎么收费？|一美元|不收钱|押金可退','看金额和 for 后面的服务。','charge + 金额 + for 表示为某服务收取费用。停车标牌 We charge by the hour 指按小时收费。','Delivery is included, but we charge extra for assembly.|哪项要加钱？|组装|送货|两项都要'],
 ['fine','Late returns carry a small fine.|迟还书有什么后果？|罚款|延期|好评','看 late 触发的后果。','a fine 作名词常指罚金。A parking fine was issued 表示开了违停罚单。','The factory avoided a fine by fixing the leak in time.|及时修好后免去了什么？|经济处罚|维修工作|工厂检查'],
 ['book','Please book a seat before Friday.|周五前要做什么？|预订位置|取走课本|提交报告','看 seat 是什么动作的对象。','book 在名词前可以作动词。I booked a room 指我预订了房间。','Every court was booked, so we took a walk instead.|为什么没打球？|球场全被预订|球场缺少设备|必须先散步'],
 ['draw','The show drew a large crowd.|演出带来了什么？|吸引许多观众|画了一群人|疏散观众','看人群与演出的关系。','draw 的对象是人或注意力时，可表示吸引。Bright signs draw attention 指醒目的招牌吸引注意。','What first drew Mara to geology was a box of stones.|石头对 Mara 有何影响？|引起兴趣|妨碍学习|帮助毕业']
],
[
 ['unless','Do not enter unless the light is green. It is red.|能进去吗？|不能|可以|只能步行','找出进入所必需的条件。','unless 后接例外。No refund unless you show a ticket 表示没有票就不退款。','Unless we hear from you, the order will stand.|不回复会怎样？|订单保留|订单取消|收到退款'],
 ['provided','Members can bring guests provided they register them first.|带客人需要什么？|事先登记|事后备案|另买会员卡','看 provided 引出的动作。','provided 后面限定前面的许可。You can stay provided you keep quiet 指保持安静才可以留下。','The grant continues provided attendance stays above 80%. It has fallen to 70%.|能否满足续发条件？|不能|仍能|取决于收入'],
 ['until','The desk will not open until noon.|上午十点能办理吗？|不能|能|只能预约','留意 not 和时间的关系。','not until 表示到某一刻才发生。She did not leave until six 表示她六点才走。','It was not until the train left that I noticed the bag.|什么时候注意到包？|列车开走时才发现|上车之前|购票时'],
 ['by','Send the form by Tuesday.|最迟哪天交表？|周二|周一|周三','判断所给日期是期限还是开始。','by 加时间表示不晚于。Finish by five 允许五点完成。','By the time the doctor arrived, the pain had gone.|医生赶到时怎样？|疼痛已经消失|刚开始疼|治疗刚起效']
],
[
 ['despite','Despite the fog, the ferry sailed.|渡船怎样了？|开航|停航|搁浅','看逗号后陈述的事实。','despite 引出阻力。Despite losing money, the shop stayed open 指亏损仍营业。','The crop grew well despite a shortage of rain.|哪个描述成立？|雨少但长势好|雨多且长势好|少雨导致歉收'],
 ['yet','The room is tiny, yet it feels bright.|说话人强调什么反差？|小却明亮|大却阴暗|小而阴暗','看两个分句的评价方向。','yet 连接反差。He is young, yet experienced 表示年轻却有经验。','Sales rose, yet profits fell as costs grew.|成本上升时出现了什么？|销量升利润降|销量利润都升|销量下降'],
 ['rather','She cycled rather than took the bus.|用了哪种交通方式？|骑车|公交|先公交后骑车','看 rather than 前面保留的动作。','rather than 后面是舍弃的选择。Use glass rather than plastic 表示选玻璃。','The delay reflected caution rather than a lack of funds.|延误的原因是什么？|谨慎|缺钱|两者并重'],
 ['instead','The lake froze. We swam indoors instead.|原计划有什么变化？|改到室内游泳|仍在湖里游|放弃所有运动','找最终采取的行动。','instead 标记替代。The shop was shut, so I ordered online instead 指改为网购。','Instead of raising fares, the company reduced night services.|公司采取了什么措施？|减少夜间班次|提高票价|增开班次']
],
[
 ['few','Few seats were left when we arrived.|剩下的座位多吗？|很少|很多|恰好一半','看 few 前面有没有 a。','few 强调少。Few people agreed 表示赞同者很少。','Many applied, but few met both requirements.|符合两项要求的人怎样？|很少|大多数|所有人'],
 ['hardly','I could hardly hear the speaker.|听得怎样？|几乎听不见|听得很清楚|完全理解','区分 hardly 与 hard。','hardly 有近似否定的意义。It hardly moves 指它几乎不动。','There was hardly any change after the repairs.|维修后效果如何？|几乎没变化|明显改善|彻底损坏'],
 ['most','Most of the guests stayed overnight.|能确定什么？|超过一半的人留下|全部离开|恰好一半留下','注意数量范围。','most 指大多数，不能据此断定全部。Most apples were sold 只说明大部分售出。','Most, though not all, routes now accept cards.|刷卡覆盖怎样？|多数线路支持|所有线路支持|少数线路支持'],
 ['neither','Neither proposal won enough votes.|通过了几项？|零项|一项|两项','比较 neither 和 either。','neither 同时否定两项。Neither key fits 表示两把钥匙都不合适。','The villages share a bus line, but neither has a station.|车站分布如何？|两村都没有|仅一村有|两村都有']
],
[
 ['lead','Poor drainage led to flooding.|什么先引发问题？|排水不畅|洪水|修路','找 led to 左边的原因。','A leads to B 表示 A 带来 B。Practice leads to improvement 指练习带来进步。','Which change led to fewer accidents? Better lighting, the report says.|报告把事故减少归因于什么？|照明改善|交通减少|道路拓宽'],
 ['result','The closure resulted from a power cut.|停业的原因是什么？|停电|缺人|设备更新','看 from 指向的来源。','A results from B 中 B 是原因。The delay resulted from snow 表示下雪导致晚点。','Savings resulting from shorter journeys paid for new tools.|买工具的钱从哪里省下？|缩短行程|出售工具|延长工时'],
 ['risk','New insulation may reduce heating bills.|能确认什么？|可能省钱|肯定省钱|一定涨价','判断 may 表达的把握。','may 表示可能。The train may be late 并未确认晚点。','A smaller class may help shy students speak up.|作者如何看待小班作用？|存在帮助的可能|保证人人发言|已证实无效'],
 ['suggest','The figures suggest a recovery.|数据对复苏提供了什么？|初步迹象|绝对证明|明确否定','区分线索与确定结论。','suggest 用于证据时表达提示。Tracks suggest a fox passed here 表示脚印提示可能有狐狸经过。','The pattern suggests that birds follow rivers. Further tests are planned.|研究处于什么阶段？|有待验证的推测|已确认的定律|假说已被否定']
]]
