// Original diagnostic tasks. Each answer includes the reason. First option is
// the key in storage only. Stable ids survive reordering. No exam material.
export const skills = ['判断规则与例外','区分证据和推论','从上下文辨词义','读出句子主干','分清作者立场','定位并核对细节']
const rows = [
[
['gate','Only staff may use this lift. A visitor has a ticket.','访客能搭这部电梯吗？','不能，限员工使用','能，持票即可','能，员工优先但不限访客','找出限制使用者的词。','Only 把允许的人限定在 staff。'],
['refund','Keep your receipt. No refunds without it.','收据丢了，能按这条规定退款吗？','不能，收据是必要条件','能，只要带回商品','能，收据只用于换货','it 指向什么？','without it 指没有收据。No refunds 排除了这种情况。'],
['age','The race is open to runners aged 16 and over.','刚满 16 岁能参加吗？','能，起点包括 16 岁','不能，必须超过 16 岁','不能，仅限未成年人','判断边界值是否算在内。','16 and over 包括 16 本身。'],
['rain','Unless it rains, the play will take place outdoors. The forecast is dry.','按预报，演出在哪儿？','室外，没有触发例外','室内，预报无雨就改场地','取消，无雨无法演出','先把 unless 后的情况单独列出。','unless 表示除非。预报无雨，原来的室外安排有效。'],
['print','Printing is free for students. Colour pages cost 20 cents each for everyone.','学生打印彩页要付费吗？','要，彩页收费适用于所有人','不用，学生一律免费','不用，只有非学生付费','两句的适用范围有什么不同？','for everyone 把学生也包括在彩页收费范围内。'],
['guest','All labs require a booking. Visitors must also be accompanied by staff. Lee is visiting and has booked.','Lee 能独自进入吗？','不能，还需要员工陪同','能，预约就够了','不能，访客一律禁止进入','找出 Lee 的两个身份条件。','also 增加了条件。预约满足第一条，独自进入不满足第二条。'],
['route','The express stops at Hill Road on request. After dark it runs straight to Central. It is now midnight.','此时向司机提出要求，能在 Hill Road 下车吗？','不能，夜间直达 Central','能，提出要求即可','能，直达只在白天执行','对照当前时间和班次。','midnight 属于 after dark，此时直达。'],
['loan','Loan period: books 14 days, films 3 days. A film comes with a printed guide. Both must be returned together when the film is due.','指南能单独留两周吗？','不能，两件须随影片归还','能，印刷品都是两周','能，影片可以保留两周','看最后一句约束哪些物品。','Both 和 together 将指南的归期绑定到影片。'],
['award','Applicants need two references. A supervisor’s letter counts as both. Nina has only that letter.','Nina 还缺推荐信吗？','不缺，这一封算两封','缺一封，任何信都只算一封','缺两封，导师信不算','留意 counts as 的对象。','both 指前面要求的两封推荐信。'],
['meal','Breakfast is included in the room price. Guests leaving before six receive a packed meal instead. Jo checks out at five.','Jo 得到什么？','打包餐，提前离店触发替代安排','两份餐，打包餐是额外赠送','没有餐，五点离店取消资格','instead 表示叠加还是替代？','五点早于六点，打包餐替代常规早餐。'],
['badge','Entry requires a blue badge. Sam has a blue badge.','Sam 满足这条要求吗？','满足，证件颜色相符','不满足，蓝证禁止入场','无法判断，未说明颜色','比较规定和实际持有的证件。','requires 指要求，Sam 持有要求的蓝证。'],
['closed','The pool is closed on Mondays. Today is Monday.','今天能游泳吗？','不能，今天是闭馆日','能，周一才开馆','能，只有周末闭馆','确认 closed 的意思。','closed 指关闭，今天恰逢周一。']
],
[
['sample','Of the 40 volunteers, 30 preferred tea.','调查直接支持哪项？','这组人多数偏爱茶','全市多数人偏爱茶','茶让人更愿意做志愿者','先圈出调查对象。','数据只覆盖 40 位志愿者，30 超过一半。'],
['forecast','Engineers expect the bridge to open in May.','可以确认什么？','五月通车是预期','五月通车已成事实','通车肯定延期','找出描述确定性的动词。','expect 表达预期，实际结果尚未发生。'],
['quote','One customer called the new design confusing.','原文确认了什么？','有顾客觉得设计难懂','设计导致销量下降','顾客普遍反对改版','谁在表达意见？','One customer 只代表一位顾客。'],
['sleep','Students who slept longer scored higher. They also spent more time reviewing.','能认定多睡导致高分吗？','不能，复习时间也不同','能，睡眠是唯一差异','能，复习完全没有影响','找出两组之间的其他差异。','复习时间也变化，无法单独确定睡眠的作用。'],
['rate','Orders rose from 100 to 200. Returns rose from 10 to 12.','退货比例怎样变化？','下降，分母增长更快','上升，退货多了两件','不变，两项都增加','分清数量和占比。','退货比例从 10/100 降到 12/200。'],
['noise','A quieter street was reported after trucks were banned. Measurements were taken only on Sundays.','关于工作日能得出什么？','缺少工作日测量','工作日一定同样安静','禁令只在周日执行','检查测量时间和结论范围。','only on Sundays 限制了测量覆盖的日期。'],
['vote','Of 500 residents invited, 80 replied. All replies supported the park.','可确认哪项？','回复者一致赞成','500 人都赞成','其余 420 人都反对','区分受邀人数与实际回复。','all replies 只覆盖 80 份回复，其余人态度未知。'],
['pilot','A café cut prices in June. Sales rose that month, when a festival brought thousands of visitors to town.','降价的作用能单独确定吗？','不能，节日客流也可能影响销量','能，先降价就证明有效','能，节日一定没有影响','找同期发生的另一件事。','节日也带来客流，销量增长可能有多个原因。'],
['gap','The two groups had the same average travel time. Individual journeys ranged from 5 to 90 minutes.','可以说每个人通勤时间相同吗？','不能，平均值掩盖了个体差异','能，两组平均值相同','能，所有人都用时 90 分钟','比较 average 和 individual。','平均相同与个人相同含义不同，实际有 5 到 90 分钟的差异。'],
['trial','The app worked on all six phones tested. None of those phones was more than a year old.','能保证它在旧手机上运行吗？','不能，旧手机没有参与测试','能，所有测试都成功','不能，已证明旧手机运行失败','检查 all 的范围。','全部成功仅限六部较新的设备，旧机表现未知。'],
['plan','The club hopes to build a garden.','哪一点有依据？','建花园是愿望','花园已经开放','花园已获批准','观察 hopes。','hopes 描述愿望，审批和建成情况未知。'],
['count','Three buses arrived late this morning.','哪项得到支持？','今天上午有车晚点','每天都有三辆车晚点','所有车都晚点了','找出时间范围。','this morning 只说明今天上午。']
],
[
['branch','The bank opened a branch near campus.','branch 指什么？','分行','树枝','学科','谁在开设 branch？','bank 是银行，校区旁开设的是分行。','campus 校园 · bank 银行'],
['spring','The village gets drinking water from a spring.','村里的饮用水来自哪里？','泉水','春季','弹簧','看 water 的来源。','from 后面是供水来源，这里的 spring 指泉。','drinking water 饮用水 · village 村庄'],
['issue','I bought the latest issue of a travel magazine.','买了什么？','最新一期杂志','一项争议','一张通行证','issue 后面接什么出版物？','杂志按期发行，issue 指一期。','latest 最新的 · magazine 杂志'],
['plant','The plant used to make engines. Now its roof is covered with grass.','plant 在第一句指什么？','工厂','草木','播种','不要被第二句的 grass 带走，检查第一句的动作。','制造发动机的是工厂，屋顶上的草是后来增加的。','engine 发动机 · roof 屋顶'],
['account','Mira had no bank account. Yet the newspaper trusted her account of the fire because she was there.','第二个 account 指什么？','亲历者的叙述','银行账户','赔偿金额','想一想亲临现场能提供什么。','她在火灾现场，报社据此相信她对事件的叙述。','trust 相信 · fire 火灾'],
['run','The buses run every hour. The woman who runs the service cycles to work.','第二句里的 runs 表示什么？','管理运营','跑步上班','按时发车','看 runs 后的对象。','她管理公交服务，骑车通勤。这里的 runs 支配 service。','service 服务 · cycle 骑车'],
['draft','A cold draft blew across the desk. Lia held down the first draft of her novel.','Lia 按住的是什么？','小说初稿','一股冷风','一张汇票','看第二个 draft 属于什么。','小说有初稿，穿堂风是第一个 draft 的含义。','novel 小说 · hold down 按住'],
['match','The match was cancelled. We stayed home looking for a sock to match the one I was wearing.','后一个 match 在做什么？','给袜子配对','进行比赛','点燃火柴','比较两个 match 的词性。','to match 表示和已有的一只配成一双。','sock 袜子 · cancel 取消'],
['light','The tent lets in very little light, but it is light enough to carry all day.','帐篷适合携带的原因是什么？','重量轻','光线足','颜色浅','从 carry 反推形容词。','全天携带与重量相关，前面的 light 才指光线。','tent 帐篷 · carry 携带'],
['field','The farm sold its last field to a scientist whose field is ancient history.','第二个 field 是什么？','研究领域','农田','运动场','谁的 field？后面如何定义它？','古代史是研究方向，与卖掉的田地不同。','ancient 古代的 · scientist 科学家'],
['fan','A fan kept the kitchen cool.','fan 在这里是什么？','风扇','球迷','偶像','看它对温度的作用。','能给厨房降温的是风扇。','cool 凉爽 · kitchen 厨房'],
['date','Write the date at the top of the page.','要写什么？','日期','约会对象','椰枣','哪一种信息通常写在页首？','页首填写的时间标记是日期。','top 顶部 · page 页']
],
[
['passive','The guide was thanked by the tourists.','谁表达感谢？','游客','导游','双方互相感谢','注意 by 后面的人。','被动结构里 by 引出动作发出者，游客感谢导游。','guide 导游 · tourist 游客'],
['actor','The nurse called the driver after lunch.','谁打了电话？','护士','司机','午餐店老板','找 called 前的主语。','The nurse 是动作发出者，the driver 是接电话的人。','nurse 护士 · driver 司机'],
['relative','The boy who waved is my cousin.','谁挥了手？','我的表亲','我','另一位路人','who 和前面哪个人相连？','who 指男孩，男孩就是我的表亲。','wave 挥手 · cousin 堂表亲'],
['parcel','The parcel that the neighbours left by my door was collected by a courier.','最终是谁取走了包裹？','快递员','邻居','我','暂时去掉 that 到 door 的部分。','主干是 The parcel was collected by a courier。邻居放下包裹，快递员取走。','parcel 包裹 · courier 快递员'],
['chair','The scientist the students invited could not attend, so her assistant gave the talk.','学生原本邀请了谁？','科学家','助理','其他学生','在 scientist 后补回 whom。','the students invited 修饰 scientist，助理后来代讲。','attend 出席 · assistant 助理'],
['author','Asked to review the book, the editor recommended a historian who had worked with the author.','最先被请去审书的是谁？','编辑','历史学家','作者','开头的 Asked 描述逗号后的谁？','被请求的人是主句主语 editor。历史学家由编辑推荐。','review 评审 · historian 历史学家'],
['bridge','What surprised the builders was that the bridge survived the storm.','什么令人意外？','桥经受住了风暴','工人改变了设计','风暴摧毁了桥','留意 was 后面的完整事件。','that 从句说明惊讶的具体内容，桥在风暴中无恙。','survive 挺过 · storm 风暴'],
['portrait','In the portrait painted by her brother, the violinist holds the instrument her father made.','谁制作了琴？','父亲','兄弟','小提琴手','分别找出修饰画和琴的部分。','painted by her brother 修饰肖像，her father made 修饰琴。','portrait 肖像 · instrument 乐器'],
['injury','It was the coach, not the player injured in training, who requested a second opinion.','谁要求再听一位医生的意见？','教练','受伤的运动员','训练师','将 not 插入语暂时划去。','强调结构 It was the coach who requested 指明提出请求的是教练。','coach 教练 · injured 受伤的'],
['studio','The studio where the actors rehearsed was rented by the mother of one of the writers.','谁租的排练室？','一位编剧的母亲','演员们','其中一位编剧','找 was rented 的施事者，注意 of 的范围。','where 从句说明地点用途，by 后的核心名词是 mother。','rehearse 排练 · rent 租用'],
['invite','Owen received an invitation from Pat.','谁发出邀请？','Pat','Owen','双方共同发出','看 from 表示的来源。','Owen 收到邀请，Pat 发出邀请。','receive 收到 · invitation 邀请'],
['ticket','A ticket was handed to June by Max.','谁把票递出去？','Max','June','没有说明','区分 to 和 by 后面的人。','to 引出接收者，by 引出递票者。','hand 递给 · ticket 票']
],
[
['opinion','I welcome the decision to plant more trees.','说话人持何态度？','支持','反对','没有表态','看表达评价的动词。','welcome 用于决定时表示赞同。','decision 决定 · plant 栽种'],
['worry','The cost of the project worries me.','说话人如何看待费用？','担忧','满意','毫不在意','注意感受由哪个词表达。','worries 表明费用令人担心。','cost 费用 · project 项目'],
['praise','What a clever solution to a difficult problem!','说话人在做什么？','赞赏办法','批评办法','询问价格','分清评价办法和形容问题的词。','clever 修饰办法，difficult 修饰问题。','solution 办法 · difficult 困难的'],
['editorial','The mayor describes the road as essential. I see little reason to build it while the existing road stands empty.','作者本人怎么看？','质疑修路必要性','认为必须修建','认为现有路太拥挤','区分市长和 I 的判断。','作者说现有路空着，因而看不到修路理由。','essential 必要的 · existing 现有的'],
['screen','The screen is beautiful. For anyone who travels, however, the short battery life makes this laptop hard to recommend.','作者会推荐给常出差的人吗？','不太会，续航短','会，屏幕漂亮','会，电池很耐用','判断 however 后的评价指向谁。','优点是屏幕，短续航影响给旅行者的最终建议。','battery life 续航 · recommend 推荐'],
['pause','Some call for abandoning the trial. I would give it another month before deciding.','作者的立场是什么？','再观察一段时间','立即放弃','永久保留','找 I 引出的行动建议。','作者建议推迟决定，再观察一个月。','abandon 放弃 · trial 试验'],
['voice','Critics say the new ending is too simple. To me, its simplicity is precisely what makes it moving.','作者怎样评价结尾？','简洁使它动人','过于简单而失败','完全赞同批评者','谁在说 To me？','作者把批评者眼中的缺点视作打动人的原因。','ending 结尾 · moving 感人的'],
['school','The head teacher expects smaller classes to solve every problem. Smaller classes help, of course, but teachers need time to prepare too.','作者同意校长到什么程度？','认可部分作用','认为能解决一切','否定所有作用','注意 of course 与 but 分别让步和补充什么。','作者承认小班有用，同时指出还需要备课时间。','prepare 准备 · solve 解决'],
['tour','At first I disliked the recorded tour. By the final room I was replaying sections for the pleasure of hearing them again.','离开前态度怎样？','转为喜欢','始终厌烦','因为没听清而重播','用最后一个时间点的行为判断。','为享受内容主动重播，表明态度已改变。','replay 重播 · pleasure 乐趣'],
['parks','A reader asks why we spend money on parks when the city needs homes. A city of houses with nowhere to play would hardly be a home.','作者对公园投入持什么态度？','认为有必要','主张全部取消','仅转述读者意见','辨认提问者，再读作者对家的定义。','第二句认为缺少玩耍空间的城市难称家园，支持保留公园。','nowhere 无处 · hardly 几乎不'],
['doubt','I doubt the plan will work.','说话人对方案效果如何看？','有疑虑','非常肯定','已宣布成功','观察表达把握的词。','doubt 表达怀疑。','plan 方案 · work 奏效'],
['relief','I am glad the path is open again.','说话人的感受是什么？','高兴','生气','担心','圈出描述情绪的词。','glad 指感到高兴。','path 小路 · open 开放']
],
[
['venue','The lecture is in the garden beside the hall.','讲座地点在哪？','花园里','大厅内','教室里','先找 in 后的地点。','in the garden 定位活动地点，beside the hall 说明花园的位置。','lecture 讲座 · beside 在旁边'],
['time','The doors open at seven. Music starts at eight.','什么时候开始演奏？','八点','七点','六点','问题问的是哪个动作？','演奏对应 Music starts，七点只是开门。','door 门 · start 开始'],
['colour','A red label marks fragile goods.','易碎品用哪种标签？','红色','黄色','蓝色','找 label 前的描述。','red 直接修饰 label。','fragile 易碎的 · goods 商品'],
['move','The class was due to meet in room 8. A burst pipe forced the group downstairs to room 3. Repairs in room 8 start tomorrow.','这次实际上课地点在哪？','3 号室','8 号室','维修处','区分原安排与发生变化后的地点。','管道破裂导致小组转到 3 号室，8 号室待修。','burst pipe 爆裂的管道 · repair 维修'],
['fare','A return ticket costs £12 at the station. Online customers pay £10. A single journey costs £7 everywhere.','网上买往返票多少钱？','10 英镑','12 英镑','7 英镑','同时匹配购票方式和票种。','前两句说往返票，网上价格是 10 英镑。','return ticket 往返票 · single 单程'],
['team','Ava measured the wood while Leo drew the plans. Once the pieces arrived, Kim put them together.','谁负责组装？','Kim','Leo','Ava','找与组装同义的动作。','put them together 表示组装，主语是 Kim。','measure 测量 · plans 图纸'],
['parcelbox','Use the front desk for letters and the side gate for parcels. After six, leave both in the blue locker.','晚七点送信应放在哪里？','蓝色柜子','前台','侧门','同时核对物品和时段。','七点已过六点，both 包括信件。','parcel 包裹 · locker 储物柜'],
['platform','The train to York now leaves from platform 4, not 6. The service on platform 6 goes to Leeds via Hull.','前往 Hull 的旅客应去哪？','6 号站台','4 号站台','York 换车','找经过 Hull 的路线。','via Hull 指途经 Hull，该列车在 6 号站台。','platform 站台 · via 经由'],
['budget','Of the £900 collected, £300 went to tools. The rest paid for seeds and transport, with £100 spent on delivery.','买种子用了多少钱？','500 英镑','600 英镑','300 英镑','逐项对应已知支出，避免把余额都算作种子。','900 扣除工具 300 与配送 100，剩下 500。','rest 剩余 · delivery 配送'],
['repairdesk','For lost keys contact security. Broken locks used to be handled there too, but maintenance took over that job in May.','现在锁坏了联系谁？','维修部门','安保部门','失物招领处','that job 指代哪项工作？','接手的是修坏锁的工作，钥匙丢失才联系安保。','security 安保 · maintenance 维护'],
['floor','The café is on the third floor.','咖啡馆在几层？','三层','二层','一层','找序数词。','third 对应第三层。','floor 楼层 · café 咖啡馆'],
['size','The small box holds six cups.','小盒能放几个杯子？','六个','三个','十个','找修饰 cups 的数词。','six cups 意为六个杯子。','hold 容纳 · cup 杯子']
]
]
export const bank=rows.flatMap((group,skill)=>group.map(([id,text,q,key,a,b,hint,explain],i)=>({
  id,skill,text,q,key,options:[key,a,b],hint,explain,level:i<3||i>=10?1:2,
  use:i===7||i===8||i===10?'transfer':i===9||i===11?'delay':'probe'
})))
// Lexical support can be requested after repeated trouble. Track separately.
export const gloss={
 ...Object.fromEntries(rows.slice(2).flat().map(r=>[r[0],r[8]])),
 gate:'staff 员工 · lift 电梯',refund:'receipt 收据 · refund 退款',age:'race 比赛 · aged 年龄为',
 rain:'forecast 预报 · dry 干燥无雨',print:'printing 打印 · cents 美分',guest:'require 需要 · accompanied 有人陪同',
 route:'on request 应要求 · straight 直接',loan:'due 到期 · printed guide 纸质指南',award:'reference 推荐信 · supervisor 导师',
 meal:'packed meal 打包餐 · check out 退房',badge:'badge 徽章 · entry 入场',closed:'pool 泳池 · closed 关闭',
 sample:'volunteer 志愿者 · prefer 更喜欢',forecast:'expect 预计 · bridge 桥',quote:'customer 顾客 · confusing 令人困惑的',
 sleep:'score 得分 · review 复习',rate:'orders 订单 · returns 退货',noise:'measurements 测量 · ban 禁止',
 vote:'residents 居民 · reply 回复',pilot:'festival 节庆 · sales 销售额',gap:'average 平均 · individual 单个的',
 trial:'tested 受测的 · none 没有一个',plan:'hope 希望 · build 建造',count:'arrive 到达 · late 迟到'
}

// A worked step plus two held-out tasks, reserved for a failed basic transfer.
const repair=[
 [
 ['Only adults may sign. Ben is 12.','哪一个词限制了谁能签字？','Only','sign','may','先看 Only members，意思是仅限会员。把 members 换成 adults，限制的是年龄。','Only 限定 adults，Ben 只有 12 岁，不能签字。'],
 ['Free entry for children under five. Eva is five today.','Eva 今天能按这条规定免票吗？','不能，须未满五岁','能，包含五岁','能，所有儿童都免票','看年龄边界。','under five 指小于五岁。'],
 ['No bikes inside except folding bikes. Pat has a folding bike.','Pat 能把车带进去吗？','能，折叠车属于例外','不能，所有车都禁止','无法判断车型','找一般规定的例外。','except 将折叠车排除在禁令之外。']
 ],[
 ['Two of our ten guests walked here.','结论可以覆盖哪群人？','这十名客人','全市居民','所有行人','示范中，three of my classmates 的范围是我的同学。先找 of 后面的人。','our ten guests 限定了观察范围。'],
 ['A survey of nurses found that half worked at night.','哪项有证据？','受访护士中一半上夜班','所有护士一半上夜班','夜班让人选择护理专业','看调查范围。','统计范围限于受访护士。'],
 ['The first train was empty on Tuesday.','已知什么？','周二首班车没人乘坐','每天首班车都空','周二所有车都空','看时间和班次。','只观察了周二的第一班车。']
 ],[
 ['Please book a seat on the train.','book 在这里做什么用？','预订','书本','阅读','看后面的对象。book a room 是订房，seat 是座位。','book a seat 是预订座位。'],
 ['The shop will close at six.','close 在这里是什么意思？','关门','亲密的','靠近','看主语的动作。','商店到六点结束营业。'],
 ['The doctor asked me to rest my arm.','rest 在这里表示什么？','让手臂休息','剩余部分','抬高手臂','看医生让你做的动作。','rest my arm 是让手臂休息。']
 ],[
 ['The boy in red waved.','谁招了招手？','男孩','红色','没有说','先看 The girl in blue smiled，遮住 in blue 后是女孩笑了。现在遮住 in red。','The boy waved 是主干。'],
 ['A box of toys fell.','什么掉下来了？','一箱玩具','一件玩具','一个人','看 of 前的中心词。','A box 是主语，of toys 补充箱内物品。'],
 ['The teacher with two bags called Lucy.','谁叫了 Lucy？','老师','Lucy','两个学生','先去掉随身物品的描述。','with two bags 修饰老师。']
 ],[
 ['Leo dislikes the song. I love it.','哪句是作者的意见？','I love it.','Leo dislikes the song.','两句都代表作者','示范中，Ann agrees 是 Ann 的意见，I disagree 才是我自己的意见。','I 表示作者本人。'],
 ['My friends want a bigger gym. I prefer a library.','作者更希望建什么？','图书馆','更大的健身房','两者都不要','分开朋友和作者。','prefer 表示本人更偏爱图书馆。'],
 ['The editor calls the film dull. To me, it was exciting.','作者如何评价这部电影？','令人兴奋','乏味','没有评价','看表达本人看法的部分。','To me 引出作者的评价。']
 ],[
 ['Tea: Room 2. Lunch: Room 5.','午餐在哪间房？','5 号房','2 号房','未说明','示范中，Coffee: Room 1 表示咖啡在 1 号房。只读 Lunch 对应的一项。','Lunch 对应 Room 5。'],
 ['The red bus leaves at 8. The blue one leaves at 9.','蓝色公交车几点出发？','9 点','8 点','未说明','定位颜色。','blue one 对应 9 点。'],
 ['Send books to Kim and bills to Ray.','账单交给谁？','Ray','Kim','两个人','寻找 bills 的接收人。','bills to Ray 表明账单交给 Ray。']
 ]
]
repair.forEach((group,skill)=>group.forEach(([text,q,key,a,b,hint,explain],index)=>{
 const use=['guided','transfer','delay'][index]
 bank.push({id:'repair-'+skill+'-'+use,skill,level:0,use,text,q,key,options:[key,a,b],hint,explain})
}))
