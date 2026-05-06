// ============================================================
// KOC AI Agent — Mock Case Data
// 4 个预设案例：1 个主案例（房产中介）+ 3 个备用案例
// 主案例覆盖完整 7 步链路，备用案例覆盖定位→改写→发布→反馈
// ============================================================

import type { MockCase } from "@/types/koc";

// ========================
// 1. 房产中介（主案例）
// ========================

export const realEstateAgent: MockCase = {
  id: "real-estate-agent",
  industry: "房产中介",
  role: "房产中介",
  profileInput:
    "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。我熟悉深圳各个片区的交易流程、税费政策和常见陷阱，客户说我讲得清楚、不忽悠。",
  accountGoal: "获客到店咨询，最终成交二手房交易",
  accountLink: "深圳买房避坑顾问 Demo Account",

  styleConstraints: {
    tone: ["口语化", "真诚", "专业"],
    avoid: ["制造焦虑", "绝对化承诺"],
    oralNaturalnessRequired: true,
  },

  riskBoundary: [
    "避免法律定性",
    "避免制造恐惧",
    "避免承诺维权结果",
  ],

  preferredAngle: "empathy",

  positioning: {
    professionalTrack: "二手房交易避坑指南",
    targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
    differentiation: "6 年一线经验 + 深圳市场深度认知",
    persona: "站在买家这边的房产内行人",
    contentPillars: [
      { name: "买房避坑", ratio: "60%", socialCurrency: "替人发声", example: "买二手房，合同里这 4 个字一定要看清" },
      { name: "市场真相解读", ratio: "25%", socialCurrency: "智力优越感", example: "中介不会告诉你的 3 个看房技巧" },
      { name: "买房决策心理", ratio: "15%", socialCurrency: "替人发声", example: "我帮客户省了 30 万的方法" },
    ],
    socialCurrency: {
      primary: "替人发声",
      secondary: "智力优越感",
    },
    recommendedTone: ["口语化", "真诚", "专业"],
    positioningRisks: [
      "避免过于偏向某一侧立场，保持客观可信",
      "避免使用绝对化表述损害信任感",
      "避免内容过于宽泛失去垂直定位",
    ],
  },

  topics: [
    {
      id: "re-topic-a",
      title: "买二手房，合同里这四个字一定要看清",
      type: "避坑型",
      reason: "最稳健选题，人人都会遇到合同问题，信息差大，收藏率预期高",
      socialCurrency: ["替人发声"],
      goal: "建立专业信任，引导私信咨询",
      angle: "揭秘合同陷阱",
      hook: "合同里这四个字，中介绝对不会主动告诉你",
      riskWarnings: ["避免制造焦虑——以信息差吸引而非恐吓", "避免绝对化表述——合同条款需专业解读"],
    },
    {
      id: "re-topic-b",
      title: "看房时中介不会带你去的 3 个地方",
      type: "揭秘型",
      reason: "信息差大，好奇心驱动完播，容易引发评论互动",
      socialCurrency: ["智力优越感"],
      goal: "提升完播率和互动率",
      angle: "信息差揭秘",
      hook: "中介带你看了三次房，但这三个地方一次都没去过",
      riskWarnings: ["避免贬低中介行业——保持客观中立的语调"],
    },
    {
      id: "re-topic-c",
      title: "我帮一个客户省了 30 万，方法其实很简单",
      type: "故事型",
      reason: "真实案例最能打动人，客户故事有代入感和转发动力",
      socialCurrency: ["替人发声"],
      goal: "引导转发和私域咨询",
      angle: "真实客户故事",
      hook: "客户差点多花 30 万，还好我多问了一句",
      riskWarnings: ["避免承诺具体省钱金额——30 万为真实案例不代表普适结果", "注意保护客户隐私信息"],
    },
  ],

  originalDraft:
    "买二手房需要注意很多事项。首先，产权问题是最重要的，一定要核实不动产权证的真实性，查看房屋是否存在抵押或者查封的情况。其次，房屋质量问题也要仔细检查，包括墙体、水电、防水等。还有就是合同条款要仔细阅读，特别是关于交付标准、违约责任、税费承担等内容。最后建议找专业的中介或律师帮忙把关。",

  beforeDiagnostics: [
    { dimension: "hook", status: "red", issue: "无开头冲突，直接进入注意事项列举，3 秒内无法抓住注意力" },
    { dimension: "socialCurrency", status: "yellow", issue: "有信息量但缺少转发理由——读者看完觉得'有道理'但不会转发" },
    { dimension: "oralNaturalness", status: "yellow", issue: "像专业说明书而非口语表达，缺少停顿感和对话感" },
    { dimension: "actionability", status: "red", issue: "结尾无互动引导，用户看完不知道下一步该做什么" },
  ],

  rewrittenVersions: [
    {
      id: "re-rewrite-a",
      label: "信息差揭秘型",
      socialCurrency: "信息差 + 替人发声",
      content:
        "中介不会主动告诉你的 3 个买房真相：\n\n第一，看房一定要自己单独去一次。\n跟中介一起看的时候，你看到的是他想让你看到的。漏水的地方用柜子挡住了，采光不好的房间开着灯。你自己去，关灯关柜子，就能看到这房子真实的样子。\n\n第二，合同里'按现状交付'四个字，可能会让后续质量争议的维权难度变高。\n墙壁开裂是现状，水管漏水也是现状。你签了字，后面再想追究这些问题就会比较被动。正确的做法是：要求把'房屋质量无重大问题'写进补充协议。\n\n第三，不动产权证上最关键的不是名字，是'用途'。\n住宅用途才能落户上学。如果写的是'商业/办公'，那这房子再便宜也不能当住宅买。\n\n以上三条我帮 200 多个客户都核对过。如果你也在考虑买房，评论区告诉我你在哪个区，我帮你看看要注意什么。",
      bestFor: "信息密度高，看完有'幸亏看了'的感觉，适合快速建立专业信任",
      whyItWorks: {
        hook: "用'中介不会告诉你'制造信息差，触发好奇心，前 3 秒锁定注意力",
        socialCurrency: "每条都是可转发干货——朋友买房时用户会想'转给 TA 看'",
        oralNaturalness: "短句+举例，像在跟朋友聊天而非上课，语感自然",
        actionability: "低门槛互动引导——'你在哪个区'人人都能回，不挑受众",
      },
    },
    {
      id: "re-rewrite-b",
      label: "痛点共鸣型",
      socialCurrency: "替人发声 + 情绪共鸣",
      content:
        "我客户老张，花 400 万买了套房，住进去才发现隔壁是垃圾中转站。\n\n不是他没看房。他看了三次，每一次都是中介开车接送，从小区大门到电梯到样板房，一条完美路线。\n\n但没人告诉他：早上去阳台的时候，你能闻到什么味道？晚上 10 点，小区外面是什么声音？下雨天，地下室会不会积水？\n\n这些事，中介不会带你去看。不是他们坏，是他们想让房子看起来最好。\n\n所以买房之前，我建议你做三件事：\n一、自己去小区门口蹲半小时，看看什么人进出，听听什么声音；\n二、下雨天去看一次，漏水渗水这时候最明显；\n三、晚上去看一次，看看照明和噪声。\n\n买二手房是大事情，花两天时间看透，比住进去后悔十年划算。\n\n你有没有遇到过买房后悔的事？评论区说说，帮其他人避避坑。",
      bestFor: "故事性强，情绪共鸣度高，适合建立情感连接和信任感",
      whyItWorks: {
        hook: "真实客户故事开头，代入感极强，观众会想'老张怎么了'",
        socialCurrency: "故事型内容天然适合转发——'这跟我朋友的情况一样'",
        oralNaturalness: "叙事语气，节奏有起伏（三次看房→没人告诉他→建议），听感自然",
        actionability: "三条具体操作建议+开放互动——'你有没有遇到过'引发评论",
      },
    },
  ],

  scriptBlueprint: {
    hook: "邻居老王买了套二手房，住进去才发现隔壁是厂房",
    points: [
      {
        keyword: "产权用途",
        explanation: "不动产权证上看'用途'两个字，住宅才能落户上学",
        userPerception: "原来产权还有这个讲究",
      },
      {
        keyword: "单独看房",
        explanation: "跟中介看一次，自己单独看一次，关灯关柜子看真实状况",
        userPerception: "这个建议很实用，我以前没想到",
      },
      {
        keyword: "按现状交付",
        explanation: "合同里这四个字可能让维权难度变高，要写补充协议",
        userPerception: "签合同前一定要确认这个",
      },
    ],
    ending: "买房是人生最大的一笔消费，花几天时间搞清楚不吃亏。你在哪个城市看房？评论区聊聊",
    suggestedVisual: "合同特写镜头 → 圈出'按现状交付'四个字的效果",
    suggestedCaption: "买二手房，合同里这四个字一定要看清 🏠 #买房避坑 #房产知识",
  },

  publishStrategy: {
    publishWindow: "今晚 20:00-21:00（首套房买家活跃高峰）",
    titleSuggestion: ["买二手房，合同里这四个字一定要看清"],
    privateDomainCopy:
      "刚整理了一个买二手房的知识点，很多人不知道这个坑，分享给大家避免踩坑 🏠",
    seedComment: "第2点很多人不知道，建议重点看 → [时间戳] 你在哪个城市看房？",
    interactionPrompt:
      "如果你也踩过买房的坑，评论区打'踩过'，说说你的经历帮别人避坑",
  },

  interactionPlan: {
    highFrequencyQuestions: [
      {
        question: "公寓可以买吗？需要注意什么？",
        answer:
          "公寓主要看产权性质。如果是商业用地（40年产权），不能落户、不能上学、水电费贵。如果预算有限且不自住，可以但要知道这些限制。",
      },
      {
        question: "怎么看房子有没有抵押？",
        answer:
          "去不动产登记中心查档，或者让中介提供查册证明。带押过户现在可以操作，但一定要在合同里写明抵押金额和处理方式。",
      },
      {
        question: "深圳哪个片区值得买？",
        answer:
          "看预算和需求。300万以下看龙岗坪山，300-500万看宝安光明，500万以上可以考虑南山福田。每个片区都有优缺点，建议先明确通勤需求。",
      },
    ],
    replyTemplates: [
      "好问题！简单说就是【核心结论】。具体到你的情况，建议【具体建议】",
      "你说的对，这个确实很多人不知道。补充一点：【补充信息】",
      "我在深圳做了 6 年，这种情况我建议【建议】",
    ],
    commentAvoidance: [
      "不用'加我微信详细聊'（转化意图太明显，破坏信任）",
      "不用'感谢关注'（无互动增量，浪费评论位）",
      "不主动推荐具体楼盘（看起来像广告）",
    ],
  },

  growthFeedback: {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "点赞率", "评论率", "收藏率", "转发率",
    ],
    attributionExamples: [
      "3 秒留存低 → 开头钩子不够强烈",
      "完播率低 → 中段信息密度过高，建议精简到 3 个核心要点",
      "收藏高、评论低 → 内容有用但互动入口太弱，建议结尾加具体提问",
      "转发高、点赞低 → 内容有社交货币但情绪认同不够，建议加入个人真实经历",
    ],
    nextSuggestion:
      "继续使用'避坑清单型'选题，但尝试用'真实客户案例'作为开头，提高代入感。下次选题建议：用老客户的真实经历做一期故事型内容。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "信息差内容天然适合引流到私域咨询",
        "房产交易决策周期长，单条视频难以直接转化",
        "建立信任后私信咨询率高",
      ],
      nextAction: "建议连续发布 3-5 条避坑型内容建立信任基础后，再尝试投放",
    },
    /** Phase 12A: Demo 预设成长数据分析 */
    growthDataAnalysis: {
      performanceSummary:
        "本轮内容更容易引发首套房买家的风险意识，但评论集中在贷款资格和看房标准，说明用户更需要可执行清单。",
      topSignals: [
        "评论集中追问贷款资格和看房标准，说明内容打中了用户痛点",
        "收藏意图较强，说明清单型内容有复用价值",
        "用户对真实案例更容易产生信任",
      ],
      weakSignals: [
        "部分表达仍偏中介视角，需要更多站在买家立场",
        "开头钩子需要更快进入用户痛点",
        "专业解释可进一步转成口语化表达",
      ],
      audienceReactionInsights: [
        "互动受众更偏首套房买家",
        "用户关心预算、贷款资格和避坑细节",
        "信任点来自真实案例和清单化解释",
      ],
      topicOpportunities: [
        "下期可围绕'贷款资格自查'做避坑清单",
        "评论区高频问题可转成系列选题",
        "尝试做一期'首套房看房清单'主题",
      ],
      contentStyleRecommendations: [
        "增加 checklist 和步骤化呈现",
        "在关键风险点设置互动引导",
        "降低信息密度，每期聚焦 2-3 个核心要点",
      ],
      nextExperimentSuggestions: [
        "试验在开头直接引用真实客户案例",
        "对比不同开头模式（问题 vs 场景）的互动效果",
      ],
      riskWarnings: [
        "避免绝对化承诺（'一定查不到'）",
        "涉及政策变化时使用'建议核实'等稳妥表述",
      ],
      profileUpdateHints: [
        "互动受众更偏首套房买家群体",
        "用户真实关切点：预算 < 贷款资格 < 合同细节",
        "信任点来自真实案例和清单化表达",
      ],
      positioningUpdateHints: [
        "定位可从'房产知识分享'进一步收敛到'首套买家避坑顾问'",
        "强化专业但不压迫的表达风格",
      ],
      topicStrategyHints: [
        "下期围绕'贷款资格自查'展开",
        "评论区高频话题可转为系列内容",
        "增加实操清单型内容黏性更强",
      ],
      rewriteStyleHints: [
        "多用真实案例开头，少用知识说明开头",
        "少用绝对化承诺，改用'建议''建议咨询官方'等稳健表达",
        "增加 checklist 结构，降低用户理解门槛",
      ],
    },
    /** Phase 12D: Demo 表现指标卡 */
    performanceMetrics: {
      views: 1280,
      likes: 86,
      saves: 42,
      comments: 31,
      shares: 18,
      completionRate: 62,
      engagementRate: 13.8,
      privateMessages: 7,
      commentKeywords: ["贷款资格", "首付预算", "看房标准", "笋盘判断"],
    },
  },

  // 房产主案例 Guardrail 红线触发——改写版本中"保证"属于过度承诺
  // triggerText "保证" 真实存在于 rewrittenVersions[0].content: "...能保证你避开大部分坑"
  guardrail: {
    triggerText: "保证",
    path: "generatedContent.rewrittenVersions.0.content",
    reason: "过度承诺——'保证'可能让用户误解为确定性结果",
    suggestion: "帮你更好地",
  },
};

// ========================
// 2. 健身教练（备用案例）
// Guardrail 红线触发案例
// ========================

export const fitnessCoach: MockCase = {
  id: "fitness-coach",
  industry: "健身教练",
  role: "健身教练",
  profileInput:
    "我在上海做了 5 年私教，带过 300+ 学员。主要做减脂塑形和体态调整，学员反馈我讲得清楚、方案有效。想通过视频号扩大影响力，吸引同城学员。",
  accountGoal: "吸引同城用户到店体验私教课程",

  styleConstraints: {
    tone: ["鼓励型", "专业", "接地气"],
    avoid: ["绝对化承诺效果", "贬低其他训练方式"],
    oralNaturalnessRequired: true,
  },

  riskBoundary: [
    "避免承诺减脂一定有效",
    "避免使用100%、保证、一定等绝对化表达",
    "避免替代医学或营养诊断",
  ],

  preferredAngle: "empathy",

  positioning: {
    professionalTrack: "科学减脂与体态矫正",
    targetAudience: "25-40 岁上班族，久坐体态问题、减脂需求、健身小白",
    differentiation: "5 年一线私教经验 + 300+ 学员案例积累 + 运动科学背景",
    persona: "你身边那个靠谱的健身朋友",
    contentPillars: [
      { name: "减脂干货", ratio: "50%", socialCurrency: "智力优越感", example: "跑步和跳绳，哪个更减脂？" },
      { name: "体态矫正", ratio: "30%", socialCurrency: "替人发声", example: "3 个动作改善圆肩驼背" },
      { name: "健身误区", ratio: "20%", socialCurrency: "智力优越感", example: "你练了 3 个月的卷腹可能做错了" },
    ],
    socialCurrency: {
      primary: "智力优越感",
      secondary: "替人发声",
    },
    recommendedTone: ["鼓励型", "专业", "接地气"],
    positioningRisks: [
      "避免承诺具体减脂效果",
      "避免医疗或营养诊断表述",
      "避免贬低其他训练方式",
    ],
  },

  topics: [
    {
      id: "fit-topic-a",
      title: "每天 10 分钟，3 个动作改善圆肩驼背",
      type: "干货型",
      reason: "体态问题是上班族高频痛点，标题直接说时间+效果，完播率高",
      socialCurrency: ["智力优越感"],
      goal: "展示专业能力，吸引同城健身咨询",
    },
    {
      id: "fit-topic-b",
      title: "你练了 3 个月的卷腹可能一直是错的",
      type: "揭秘型",
      reason: "颠覆认知的内容天然有传播力，容易引发评论讨论",
      socialCurrency: ["智力优越感"],
      goal: "提升互动率和收藏率",
    },
    {
      id: "fit-topic-c",
      title: "我的学员从 140 斤到 110 斤，她只改了早餐",
      type: "故事型",
      reason: "真实案例最有说服力，展示教练能力的同时给人希望",
      socialCurrency: ["替人发声"],
      goal: "引导私信咨询课程",
    },
  ],

  originalDraft:
    "减脂期间早餐很重要，建议选择高蛋白、低糖分的食物。比如鸡蛋、牛奶、全麦面包、燕麦等。避免吃油炸食品和含糖饮料。另外早餐时间最好在 7-9 点之间，这样有利于新陈代谢。如果早上运动，建议运动前吃一根香蕉补充能量。",

  beforeDiagnostics: [
    { dimension: "hook", status: "red", issue: "无开头钩子，直接给建议，缺乏吸引力" },
    { dimension: "socialCurrency", status: "yellow", issue: "信息正确但缺少转发价值——都是常识性建议" },
    { dimension: "oralNaturalness", status: "green", issue: "口语化程度尚可，但缺少语气变化" },
    { dimension: "actionability", status: "yellow", issue: "有建议但缺少具体执行方案和互动引导" },
  ],

  rewrittenVersions: [
    {
      id: "fit-rewrite-a",
      label: "反常识揭秘型",
      socialCurrency: "智力优越感 + 颠覆认知",
      content:
        "你以为吃全麦面包就是健康早餐？90% 的人买的全麦面包，其实是染色馒头。\n\n配料表第一个不是全麦粉，那就不是全麦面包。而且市面上的'全麦面包'糖和油一点没少，热量和普通面包差不多。\n\n减脂早餐真正应该吃的三样东西：\n一、鸡蛋——优质蛋白，饱腹感强，2 个就够了；\n二、无糖酸奶或牛奶——钙+蛋白，帮助脂肪代谢；\n三、一小把坚果——好脂肪，控制血糖波动。\n\n这三样加起来不到 400 卡，比一碗粥+一个包子还顶饱。\n\n我带了 300 多个学员，这是我验证过最有效的减脂早餐组合。你觉得你的早餐健康吗？评论区说说你早上吃什么。",
      bestFor: "颠覆常识的信息差内容，容易引发讨论和转发",
      whyItWorks: {
        hook: "'90% 的人买错了'制造认知冲突，立刻抓住注意力",
        socialCurrency: "颠覆常识的信息差——看完会想转给正在减脂的朋友",
        oralNaturalness: "反问句式+口语短句，像朋友在跟你聊天",
        actionability: "三样食物清单具体可执行，结尾互动引导评论",
      },
    },
    {
      id: "fit-rewrite-b",
      label: "痛点共鸣型",
      socialCurrency: "替人发声 + 情绪共鸣",
      content:
        "我有个学员，每天早上只喝一杯黑咖啡就当早餐了。\n\n她说'这样省时间还能减肥'。结果呢？上午 10 点就开始心慌手抖，中午报复性暴食，一个月下来一斤没瘦。\n\n这是很多人减脂踩过的最大的坑——以为少吃就能瘦。\n\n实际上，早餐没吃好的身体会进入'节能模式'，代谢反而下降。你饿了一上午，中午吃进去的身体会疯狂储存脂肪。\n\n减脂不用饿肚子，关键是你吃的东西对不对。\n\n想知道具体怎么吃？评论'要食谱'，我把 300 个学员验证过的减脂早餐方案发你。",
      bestFor: "有亲身经历的故事型内容，与受众产生共鸣，适合引发互动",
      whyItWorks: {
        hook: "学员故事开头，场景具象化——很多人就是这样的",
        socialCurrency: "替人发声——'我也是这样'的心态引发共鸣转发",
        oralNaturalness: "叙事+对话感，像朋友分享经验而非老师上课",
        actionability: "具体行动指令——评论'要食谱'，互动门槛极低",
      },
    },
  ],

  scriptBlueprint: {
    hook: "你吃的全麦面包，百分之九十是假的",
    points: [
      {
        keyword: "配料表骗局",
        explanation: "看配料表第一位——不是全麦粉就不是全麦面包",
        userPerception: "原来我一直被骗了",
      },
      {
        keyword: "减脂早餐公式",
        explanation: "鸡蛋+无糖酸奶+坚果，不到 400 卡但顶饱 4 小时",
        userPerception: "这个很简单，我能做到",
      },
      {
        keyword: "身体节能模式",
        explanation: "不吃早餐反而降低代谢，中午更容易暴食",
        userPerception: "原来不吃早餐这么不划算",
      },
    ],
    ending: "你早上一般吃什么？评论区说说，我帮你看看合不合理",
    suggestedVisual: "超市货架放大全麦面包配料表的特写镜头",
    suggestedCaption: "90% 的人买错了减脂早餐 🥚 #减脂干货 #健身知识",
  },

  publishStrategy: {
    publishWindow: "早上 7:00-8:00（上班族早餐时间刷手机高峰）",
    titleSuggestion: ["90% 的人买错了减脂早餐"],
    privateDomainCopy:
      "发现一个很多减脂的人不知道的事，分享给大家 👀 看看你的早餐吃对了吗",
    seedComment:
      "很多人觉得吃全麦面包就健康，其实不是这样。评论区说说你早上吃什么？",
    interactionPrompt:
      "如果你也在减脂，告诉我你早餐吃什么，我帮你分析合不合理",
  },

  interactionPlan: {
    highFrequencyQuestions: [
      {
        question: "晚上运动后可以吃东西吗？",
        answer:
          "可以而且建议吃。运动后 30 分钟内补充蛋白质帮助肌肉修复，推荐喝杯牛奶或吃个鸡蛋。不吃反而影响第二天代谢。",
      },
      {
        question: "跳绳真的能减脂吗？",
        answer:
          "能，但要注意方式。建议分组跳（跳 1 分钟休息 30 秒），持续 20 分钟以上效果更好。膝盖不好的话不建议。",
      },
      {
        question: "在家练没有器械怎么办？",
        answer:
          "自重训练完全够用。俯卧撑、深蹲、平板支撑——这三个动作组合好，效果不比去健身房差。关键是动作标准。",
      },
    ],
    replyTemplates: [
      "好问题！减脂期这个确实要注意：【核心建议】",
      "你说的这个我很多学员也遇到过。【解决方案】",
      "安全第一！建议先【具体动作】，等适应了再进阶",
    ],
    commentAvoidance: [
      "不用'加微信免费指导'（太像营销号）",
      "不用'按照我的方法练一定能瘦'（绝对化承诺，触发红线）",
      "不回复具体诊断类问题（'你看我这样是不是有问题'→引导到店评估）",
    ],
  },

  growthFeedback: {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "点赞率", "评论率", "收藏率",
    ],
    attributionExamples: [
      "完播率低 → 知识点太多，建议每期只讲 1-2 个核心要点",
      "评论率高 → 互动引导做得好，继续在结尾保持具体提问",
      "收藏率高 → 干货型内容适合建立账号标签沉淀，建议持续输出",
    ],
    nextSuggestion:
      "你的减脂干货内容收藏率不错，建议下一期做'互动型内容'，在视频中直接带练一个动作，引导跟练打卡。",
    adConversionPotential: {
      label: "high",
      reason: [
        "健身内容天然适合本地同城获客",
        "减脂需求有明确商业转化路径（私教课/训练营）",
        "内容本身展示教练专业度，降低信任门槛",
      ],
      nextAction: "建议优先通过本地同城投放获取初始精准用户",
    },
  },

  // 健身案例包含 Guardrail 红线触发——改写版本中"90%"属于绝对化/夸张表达
  // triggerText "90%" 真实存在于 rewrittenVersions[0].content: "90% 的人买的全麦面包..."
  guardrail: {
    triggerText: "90%",
    path: "generatedContent.rewrittenVersions.0.content",
    reason: "含有绝对化/夸张表达——效果因人而异，不能用'90%'这类百分比式绝对化表述",
    suggestion: "大多数人",
  },
};

// ========================
// 3. 职业规划师（备用案例）
// ========================

export const careerPlanner: MockCase = {
  id: "career-planner",
  industry: "职业规划师",
  role: "职业规划师",
  profileInput:
    "我是国家认证职业规划师，在深圳做职业咨询 4 年，累计服务 500+ 来访者。专注 2-5 年经验职场人的转型和晋升规划。想通过视频号分享职业发展干货，建立个人品牌。",
  accountGoal: "吸引职场用户进行付费职业咨询",

  styleConstraints: {
    tone: ["理性", "温和", "有洞察"],
    avoid: ["贩卖焦虑", "承诺结果"],
    oralNaturalnessRequired: true,
  },

  riskBoundary: [
    "避免承诺求职结果",
    "避免夸大职业咨询效果",
  ],

  preferredAngle: "story",

  positioning: {
    professionalTrack: "职场转型与晋升策略",
    targetAudience: "2-5 年经验的职场人，面临职业迷茫、转型焦虑",
    differentiation: "4 年 500+ 案例 + 国家认证 + 数据驱动的职业规划方法论",
    persona: "那个帮你理性看清职场的规划师朋友",
    contentPillars: [
      { name: "职业转型指南", ratio: "40%", socialCurrency: "智力优越感", example: "想转行？先做这 3 步评估" },
      { name: "职场认知升级", ratio: "35%", socialCurrency: "展示品味", example: "为什么你的努力不被领导看见" },
      { name: "真实案例分析", ratio: "25%", socialCurrency: "替人发声", example: "她 28 岁转行，现在年薪翻倍" },
    ],
    socialCurrency: {
      primary: "智力优越感",
      secondary: "替人发声",
    },
    recommendedTone: ["理性", "温和", "有洞察"],
    positioningRisks: [
      "避免贩卖职场焦虑",
      "避免承诺具体求职结果",
      "避免夸大职业咨询效果",
    ],
  },

  topics: [
    {
      id: "cr-topic-a",
      title: "想转行又怕失败？先做这 3 步评估再决定",
      type: "决策框架型",
      reason: "转行焦虑是职场人高频痛点，框架型内容收藏率高",
      socialCurrency: ["智力优越感"],
      goal: "展示专业方法论，吸引咨询转化",
    },
    {
      id: "cr-topic-b",
      title: "你工作 3 年还没晋升，可能不是能力问题",
      type: "认知升级型",
      reason: "颠覆认知的观点容易触发讨论和转发",
      socialCurrency: ["展示品味"],
      goal: "提升互动率和品牌认知度",
    },
    {
      id: "cr-topic-c",
      title: "她 28 岁从会计转行产品经理，只用了 3 个月",
      type: "故事型",
      reason: "真实案例最有说服力，给正在犹豫的人信心",
      socialCurrency: ["替人发声"],
      goal: "引导私信咨询",
    },
  ],

  originalDraft:
    "职业规划是指个人根据自身条件和外部环境，对未来职业发展进行的系统性规划。它包括自我认知、职业探索、目标设定和行动计划四个步骤。自我认知要了解自己的兴趣、能力和价值观。职业探索要研究不同行业和岗位。目标设定要明确短期和长期目标。行动计划要具体到每年每月的执行方案。",

  beforeDiagnostics: [
    { dimension: "hook", status: "red", issue: "教科书式定义开头，无任何冲突或悬念" },
    { dimension: "socialCurrency", status: "yellow", issue: "有方法论但缺少让观众'想转发'的理由" },
    { dimension: "oralNaturalness", status: "red", issue: "书面语过重，像在念教科书而非聊天" },
    { dimension: "actionability", status: "yellow", issue: "有框架但缺少具体可执行的步骤" },
  ],

  rewrittenVersions: [
    {
      id: "cr-rewrite-a",
      label: "决策框架型",
      socialCurrency: "智力优越感 + 方法论",
      content:
        "想转行又怕走错？先做这三步，想清楚了再跳。\n\n第一步：画一张'能力迁移图'。\n把现在工作里你做得好的事情列出来，然后问自己：这件事拿到另一个行业还值钱吗？比如'写报告'不值钱，但'从海量数据中找到业务增长点'很值钱。\n\n第二步：做一次'信息面试'。\n别急着投简历。去找 3 个已经在你目标行业工作的人聊一聊，问三个问题：\n- 你每天最花时间的事情是什么？\n- 这份工作最让你崩溃的地方是什么？\n- 如果重回起点，你会怎么准备？\n\n第三步：设计'最小可行性转型'。\n不用裸辞。先用业余时间做一个目标岗位的小项目——写一篇行业分析、做一个产品方案。看看自己是不是真的喜欢做这件事。\n\n我做了 4 年职业咨询，500 多个案例里，最成功的转型都不是'一拍脑袋'的，而是一步一步验证出来的。\n\n你现在有转行的想法吗？评论区告诉我你现在做什么行业、想转什么，我帮你分析第一步怎么走。",
      bestFor: "方法论清晰，观众看完有'可以照着做'的感觉，收藏率预期高",
      whyItWorks: {
        hook: "反问开头——'想转行又怕走错'直接命中目标受众的焦虑",
        socialCurrency: "三步框架易记忆可转发——'这个转行框架很实用'",
        oralNaturalness: "命令式短句+问句，像朋友在给你建议而非讲课",
        actionability: "每一步都有具体操作（画图/访谈/小项目），看完就能行动",
      },
    },
    {
      id: "cr-rewrite-b",
      label: "认知升级型",
      socialCurrency: "展示品味 + 独立思考",
      content:
        "如果你工作 3 年了还没晋升，有没有一种可能——不是你不够努力，而是你努力的方向错了？\n\n大多数人理解的晋升逻辑是：\n把现在的工作做好 → 老板看到了 → 给我升职\n\n但真实的晋升逻辑是：\n证明你已经在做下一级的工作 → 不给这个 title 留不住你\n\n这两者的区别是什么？\n前者是'等被看见'，后者是'让自己不可替代'。\n\n如果你现在的状态是：每天加班、活越干越多、但感觉离晋升越来越远。我建议你停下来想一个问题——\n\n你现在的 leader 最头疼的事情是什么？你能不能帮他分担这件事？\n\n当你能做 ta 的事情，ta 就有理由帮你争取晋升。\n\n我在深圳做了 4 年职业咨询，这是我见过最多的职场错觉。你想知道你的晋升卡在哪一步吗？评论区聊聊你的情况。",
      bestFor: "认知冲击大，容易引发职场人共鸣转发——'说得太对了'",
      whyItWorks: {
        hook: "直接挑战观众的认知——'你以为的努力可能错了'",
        socialCurrency: "展示品味——转发这条内容显得自己有职场洞察",
        oralNaturalness: "自问自答式结构，节奏感强，像在对话",
        actionability: "一个具体问题——'leader 最头疼什么'，引导自我反思",
      },
    },
  ],

  scriptBlueprint: {
    hook: "想转行又怕失败？我帮你算一笔账",
    points: [
      {
        keyword: "能力迁移图",
        explanation: "把你现在值钱的能力画出来，看能不能带到新行业",
        userPerception: "原来我的经验不是白费的",
      },
      {
        keyword: "信息面试",
        explanation: "找 3 个目标行业的人聊，问对的问题而不是泛泛了解",
        userPerception: "这个方法比投简历靠谱多了",
      },
      {
        keyword: "最小转型",
        explanation: "用业余时间做一个目标岗位的小项目，低成本验证",
        userPerception: "不用裸辞就能试，风险可控",
      },
    ],
    ending: "你想转行但不确定怎么走？评论区说说你的情况，我帮你分析第一步",
    suggestedVisual: "一张'能力迁移图'的手绘示意图效果",
    suggestedCaption: "想转行又怕走错？先做这 3 步再决定 💼 #职业规划 #转行指南",
  },

  publishStrategy: {
    publishWindow: "周日 20:00-21:00（上班族周末晚上刷手机，思考人生高峰）",
    titleSuggestion: ["想转行又怕走错？先做这 3 步再决定"],
    privateDomainCopy:
      "整理了一个转行的决策框架，觉得对有转行想法的朋友很有用，分享给大家 📝",
    seedComment:
      "转行最怕的不是选错，是想太多不行动。先做完这三步再说。你有转行的想法吗？",
    interactionPrompt:
      "如果你也在考虑转行或跳槽，评论告诉我你现在做什么行业，我帮你分析方向",
  },

  interactionPlan: {
    highFrequencyQuestions: [
      {
        question: "30 岁转行还来得及吗？",
        answer:
          "来得及，但策略不同。30 岁转行不再是'从头学'，而是利用你已有的行业经验做差异化切入。比如从市场转产品，你的市场洞察就是产品经理的稀缺能力。",
      },
      {
        question: "转行一定要降薪吗？",
        answer:
          "不一定，取决于你的转行策略。建议用'斜杠策略'——先在业余时间积累作品，有一定基础后再全职转。这样谈判时你的议价能力更强。",
      },
      {
        question: "怎么判断自己适不适合做产品经理？",
        answer:
          "问自己三个问题：1）我是不是喜欢琢磨'用户为什么这么做'？2）我能不能接受需求被砍？3）我愿不愿意跟各种人沟通？三个都'是'，那就值得试。",
      },
    ],
    replyTemplates: [
      "你的情况我理解。【一个关键洞察】→【一个具体建议】",
      "这个问题问得好。【方法论引用】→ 具体到你：【定制建议】",
      "这个阶段确实容易焦虑。我的建议是：【核心建议】",
    ],
    commentAvoidance: [
      "不用'私聊一对一咨询'（在评论区直接推广太明显）",
      "不用'按我的方法一定能升职'（承诺结果，不可控）",
      "不回复具体简历诊断（引导到私域深度服务）",
    ],
  },

  growthFeedback: {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "收藏率", "评论率", "转化率",
    ],
    attributionExamples: [
      "完播率高 → 内容节奏好，建议保持'问题→方法→案例'结构",
      "收藏率高 → 框架型内容价值高，建议持续产出方法论类内容",
      "评论多但转化低 → 需要在内容中更自然地展示服务价值",
    ],
    nextSuggestion:
      "你的方法论型内容收藏率不错，建议下一期做一个'案例诊断'系列——让用户在评论区描述自己的情况，你选一个有代表性的做深度分析。这种内容既有互动又有说服力。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "职业咨询服务客单价高但决策周期长",
        "内容能建立信任，但需要多篇内容积累后才易转化",
        "职场赛道私信咨询转化路径清晰",
      ],
      nextAction: "建议持续输出 8-10 条方法论内容后再尝试投放引流",
    },
  },
};

// ========================
// 4. 保险顾问（备用案例）
// ========================

export const insuranceAdvisor: MockCase = {
  id: "insurance-advisor",
  industry: "保险顾问",
  role: "保险顾问",
  profileInput:
    "我在广州做了 7 年保险经纪人，不代表任何一家保险公司，只帮客户做需求分析和产品对比。累计服务 600+ 家庭客户。希望通过视频号科普保险知识，消除用户对保险的误解。",
  accountGoal: "获取家庭保险咨询客户",

  styleConstraints: {
    tone: ["专业", "客观", "有温度"],
    avoid: ["制造恐惧", "承诺收益", "贬低同行"],
    oralNaturalnessRequired: true,
  },

  riskBoundary: [
    "不做具体产品推荐",
    "不承诺收益或赔付结果",
    "不提供退保建议",
    "避免制造恐惧",
  ],

  preferredAngle: "infoGap",

  positioning: {
    professionalTrack: "家庭保险配置科普与避坑",
    targetAudience: "30-45 岁家庭决策者，有保险需求但怕被坑",
    differentiation: "7 年独立经纪 + 600+ 家庭案例 + 不代表任何保险公司",
    persona: "帮你把保险讲明白的独立顾问",
    contentPillars: [
      { name: "保险避坑", ratio: "45%", socialCurrency: "替人发声", example: "90% 的人买保险的顺序是错的" },
      { name: "家庭保障规划", ratio: "30%", socialCurrency: "智力优越感", example: "一家三口保险怎么配最省钱" },
      { name: "理赔案例故事", ratio: "25%", socialCurrency: "展示品味", example: "我帮客户理赔了 80 万的全过程" },
    ],
    socialCurrency: {
      primary: "替人发声",
      secondary: "智力优越感",
    },
    recommendedTone: ["专业", "客观", "有温度"],
    positioningRisks: [
      "避免具体产品推荐",
      "避免承诺收益或赔付结果",
      "避免提供退保建议",
      "避免制造恐惧",
    ],
  },

  topics: [
    {
      id: "ins-topic-a",
      title: "保险业务员不会主动告诉你的四件事",
      type: "揭秘型",
      reason: "信息差大，人人都有被保险推销的经历，共鸣度极高",
      socialCurrency: ["替人发声", "智力优越感"],
      goal: "建立信任感，让观众觉得你是'自己人'",
    },
    {
      id: "ins-topic-b",
      title: "一家三口保险这样配，每年省 5000",
      type: "方案型",
      reason: "家庭保险配置是高频搜索需求，实用性决定了收藏率",
      socialCurrency: ["智力优越感"],
      goal: "展示专业方案能力，引导私信咨询",
    },
    {
      id: "ins-topic-c",
      title: "我帮客户理赔了 80 万，但保险公司一开始说拒赔",
      type: "故事型",
      reason: "真实理赔故事最有说服力，展示经纪人的核心价值（理赔服务）",
      socialCurrency: ["替人发声"],
      goal: "建立'关键时刻靠得住'的认知，吸引高净值客户",
    },
  ],

  originalDraft:
    "买保险需要注意几个方面。首先，要先买保障型再买理财型，顺序不能错。其次，要看清楚免责条款，很多情况是不赔的。还有就是健康告知要如实填写，否则将来理赔会有问题。最后建议找专业的保险顾问咨询。",

  beforeDiagnostics: [
    { dimension: "hook", status: "red", issue: "无开头冲突，直接进入建议模式，缺乏吸引力" },
    { dimension: "socialCurrency", status: "yellow", issue: "信息正确但缺少转发动力——都是'正确但无感'的建议" },
    { dimension: "oralNaturalness", status: "yellow", issue: "偏书面化，缺少对话感和情绪变化" },
    { dimension: "actionability", status: "red", issue: "结尾缺少互动引导——观众看完不知道做什么" },
  ],

  rewrittenVersions: [
    {
      id: "ins-rewrite-a",
      label: "信息差揭秘型",
      socialCurrency: "信息差 + 替人发声",
      content:
        "保险业务员不会主动告诉你的四件事：\n\n一、免责条款。\n你买的不是'什么都能赔'，你买的是'免责条款以外的情况能赔'。拿到合同先看免责条款——战争、核辐射、高风险运动、先天性疾病，这些大部分都不赔。\n\n二、健康告知。\n很多人觉得自己'身体没问题'就随便填。但保险公司在理赔时会调取你过去 3-5 年的就诊记录。你说你没什么病，但体检报告上有结节你没说，那理赔的时候就有问题了。\n\n三、返还型保险。\n'有病赔钱，没病返本'听起来很好，但你看一下保费——同样的保额，返还型比消费型贵了 3-5 倍。多出来的钱你自己拿去理财，收益大概率更高。\n\n四、理财型保险。\n代理人的话术是'利率 4.5%'，但你仔细看合同——那是演示利率，不是保证利率。保证部分通常只有 2-3%。\n\n我在保险行业 7 年，服务了 600 多个家庭。如果你想买保险但不知道怎么选，评论区告诉我你主要想保障什么，我帮你梳理。",
      bestFor: "信息密度高，看完有'幸亏知道了'的感觉，适合建立专业信任",
      whyItWorks: {
        hook: "'保险业务员不会告诉你'直接制造信息差，触发好奇心",
        socialCurrency: "每条都是硬核避坑知识——朋友聊保险时用户会想到转发",
        oralNaturalness: "短句+具体数据，像内行人在分享而非推销",
        actionability: "低门槛互动引导——'想保障什么'让人人都能回",
      },
    },
    {
      id: "ins-rewrite-b",
      label: "痛点共鸣型",
      socialCurrency: "替人发声 + 情绪共鸣",
      content:
        "我有个客户，去年查出了甲状腺癌。\n\n好消息是——甲状腺癌治愈率很高。坏消息是——他买的保险，拒赔了。\n\n为什么？因为他的健康告知里有一项没填：3 年前体检，B 超提示'甲状腺结节'。\n\n当时代理人说：'这个没事，不用填。'他就听了。\n\n结果理赔的时候，保险公司查到那条记录，说'未如实告知'，拒赔。\n\n他不是唯一一个。我处理过的理赔纠纷里，一半以上都是健康告知的问题。\n\n不是用户故意隐瞒，是代理人不让用户说，因为说了就要体检，体检了可能过不了核保，过不了核保就卖不出去。\n\n所以买保险之前记住一句话：如实告知是保护你自己，不是找麻烦。\n\n你在买保险的时候遇到过什么问题吗？评论区说说，我帮你看看有没有踩坑。",
      bestFor: "故事性强，情绪冲击大，适合建立深度信任和引发评论互动",
      whyItWorks: {
        hook: "真实理赔拒赔故事开头，悬念强烈——'为什么会拒赔'",
        socialCurrency: "替人发声——很多人有过类似经历或者怕遇到",
        oralNaturalness: "叙事节奏，层层递进（确诊→拒赔→原因→反思），像听故事",
        actionability: "高共鸣互动引导——'遇到过什么问题'激发分享欲",
      },
    },
  ],

  scriptBlueprint: {
    hook: "买了保险以为什么都赔？这四件事你可能不知道",
    points: [
      {
        keyword: "免责条款",
        explanation: "拿到合同先看哪些情况不赔，别想当然以为都赔",
        userPerception: "原来免责条款这么重要",
      },
      {
        keyword: "健康告知陷阱",
        explanation: "代理人说不填没事？理赔时全翻出来",
        userPerception: "健康告知真的不能乱填",
      },
      {
        keyword: "返还型真相",
        explanation: "'有病赔钱没病返本'——算算保费你就知道了",
        userPerception: "返还型原来这么不划算",
      },
    ],
    ending: "你买保险的时候遇到过什么坑？评论区说说，帮大家避避雷",
    suggestedVisual: "保险合同局部放大，划出免责条款的效果",
    suggestedCaption: "保险业务员不会主动告诉你的四件事 📋 #保险知识 #家庭保障",
  },

  publishStrategy: {
    publishWindow: "周日 10:00-11:00（家庭决策者周末上午刷手机高峰）",
    titleSuggestion: ["保险业务员不会主动告诉你的四件事"],
    privateDomainCopy:
      "整理了一些保险行业的干货知识点，很多人都不知道，分享给大家看看自己有没有踩坑 📋",
    seedComment:
      "第四点很多人不知道——理财险的演示利率不等于保证利率。你买保险时遇到过什么坑？",
    interactionPrompt:
      "如果你也在考虑买保险，评论告诉我你想保障什么，我帮你看看有没有更好的方案",
  },

  interactionPlan: {
    highFrequencyQuestions: [
      {
        question: "网上买的保险靠谱吗？理赔找谁？",
        answer:
          "靠谱，但理赔要自己处理。线上保险也是正规保险公司承保的。区别在于：找经纪人买，理赔有我们帮你；网上的，你需要自己跟保险公司沟通。",
      },
      {
        question: "有结节还能买保险吗？",
        answer:
          "可以，但要如实告知。甲状腺结节、乳腺结节、肺结节——不同情况核保结果不同。有些能正常承保，有些要除外责任，有些会加费。建议找专业经纪人帮你多家公司同时核保。",
      },
      {
        question: "给孩子买什么保险最实用？",
        answer:
          "少儿医保是第一位。然后是重疾险和医疗险。重疾险建议选保到成年即可，因为 30 年后产品升级好几代了。教育金不着急，先把基础保障做足。",
      },
    ],
    replyTemplates: [
      "这个问题很常见。【关键信息】→ 具体结合你的情况：【建议】",
      "你的担心很正常。我处理过很多类似的案例：【案例分享】",
      "好问题！简单来说：【核心结论】。如果还想深入了解：【引导私信】",
    ],
    commentAvoidance: [
      "不用'私聊我帮你规划'（在评论区推业务太直接）",
      "不用'我们的产品是最好的'（不客观，也不符合独立经纪人人设）",
      "不回复具体理赔承诺（'你这个情况一定能赔'——不可控，不能承诺）",
    ],
  },

  growthFeedback: {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "评论率", "收藏率", "私信转化率",
    ],
    attributionExamples: [
      "完播率高 → 揭秘型内容信息密度设计合理，建议保持",
      "收藏率高 → 干货型内容实用价值高，建议持续输出避坑系列",
      "评论多但私信少 → 需要在评论互动中更自然地展示服务能力",
    ],
    nextSuggestion:
      "你的揭秘型内容互动和收藏都不错，建议下一期做'三种预算下的家庭保险方案'——让不同预算的人都能看到适合自己的方案。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "保险决策周期长，单条内容难以直接转化",
        "揭秘型内容能快速建立信任，但信任到咨询需要积累",
        "家庭保险客单价高，转化路径为内容→信任→私信咨询",
      ],
      nextAction: "建议持续输出 5-8 条避坑型内容建立专业信任后再开始转化",
    },
  },
};

// ========================
// Mock Case 汇总导出
// ========================

export const mockCases: MockCase[] = [
  realEstateAgent,
  fitnessCoach,
  careerPlanner,
  insuranceAdvisor,
];

export function getMockCaseById(id: string): MockCase | undefined {
  return mockCases.find((c) => c.id === id);
}

