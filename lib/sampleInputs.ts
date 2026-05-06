// ============================================================
// 统一示例数据源 — 每个模块只有一套 sample data
// 示例数据只在用户点击"加载示例数据"按钮后填入当前模块
// 旧 mockCases.ts / demoRewritePackages.ts 保留为 test fixture
// ============================================================

/** Step 1: 账号画像 — 示例输入 */
export const SAMPLE_PROFILE_INPUT = {
  industry: "房产中介",
  role: "房产中介 / 经纪人",
  accountIntro:
    "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。熟悉深圳各个片区的交易流程、税费政策和常见陷阱。",
  targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
  businessGoal: "获客到店咨询，最终成交二手房交易",
  supplementaryNotes: "",
};

/** Step 2: 账号定位 — 示例输入 */
export const SAMPLE_POSITIONING_INPUT = {
  role: "房产中介 / 经纪人",
  targetAudience: "25-35 岁首套房买家",
  contentDomain: "二手房交易避坑",
  businessGoal: "建立专业信任，获取到店咨询",
  positioningReference: "站在买家这边的房产内行人，6 年一线经验",
};

/** Step 3: 今日选题 — 示例输入 */
export const SAMPLE_TOPIC_INPUT = {
  inspirationOrigin:
    "客户常问：合同里的条款到底哪些最重要？尤其是产权确认和违约责任这两块，很多人签之前完全没概念。",
  commonQuestions: [
    "合同里哪些字眼需要特别注意？",
    "违约责任一般怎么约定比较合理？",
    "签完合同后还能改条款吗？",
  ],
  topicPreference: "避坑 / 专业拆解",
  avoidExpressions: ["制造焦虑", "绝对化承诺", "法律定性"],
};

/** Step 4: 内容成稿 — 示例输入 */
export const SAMPLE_REWRITE_INPUT = {
  // 逻辑驱动模式（无原文）
  coreAngle: "合同里的关键条款 — 从产权确认、违约责任到交付条件",
  corePoints: [
    "产权确认不只是看房产证",
    "违约责任的约定方式影响后续维权空间",
    "交付条件要写进合同而不是口头承诺",
  ],
  avoidExpressions: ["绝对法律判断", "制造恐惧", "承诺维权结果"],
  revisionNotes: "",
  // 素材驱动模式（有原文，可选）
  originalDraft: "",
};

/** Step 5: 内容生产卡 — 示例输入 */
export const SAMPLE_SCRIPT_INPUT = {
  contentFormat: "shortVideo" as const,
  contentSummary: "拆解二手房合同中容易忽略的关键条款，帮助首套房买家避坑",
  productionPreferences: "中景半身出镜 + 关键词卡片叠加，节奏偏快",
  styleRequirements: "口语化、真诚、专业但不压迫",
};

/** Step 6: 发布互动 — 示例输入 */
export const SAMPLE_PUBLISHING_INPUT = {
  platform: "视频号",
  contentFormat: "shortVideo" as const,
  titleStylePreference: "信息差 + 实用价值",
  preferredTime: "工作日 18:00-21:00",
  commentGoal: "引导用户分享自己的合同经验，建立讨论区",
  privateDomainGuide: "评论区扣 1 获取合同自查清单",
  complianceBoundary: [
    "避免承诺具体省钱金额",
    "避免给出法律维权建议",
    "避免贬低其他从业者",
  ],
};

/** Step 7: 成长反馈 — 示例输入（含虚构表现指标） */
export const SAMPLE_FEEDBACK_INPUT = {
  performanceObservation: "完播率 62%，中段（合同条款拆解部分）留存最好。收藏率 3.3%，高于同类内容均值。评论区集中在合同细节追问，私信咨询 7 条。",
  commentFeedback: "「这个交付标准真的太坑了，我上次就是被坑了」\n「请问已签完合同还能改条款吗？」\n「怎么判断违约责任条款写得好不好？」\n「收藏了，买房前再来看一遍」",
  privateMessageFeedback: "用户A：合同里没有写交房标准怎么办？\n用户B：已签合同还能加补充协议吗？\n用户C：能帮我看看我的合同吗？",
  userReactions: "对真实案例和合同细节的互动明显更多。收藏意图强，但评论偏咨询型而非讨论型。标题吸引力足够，但中段信息密度偏高，部分观众 15 秒后跳出。",
  nextGoal: "降低中段信息密度，把 5 个要点压缩到 3 个。结尾加一句具体提问引导评论。尝试用客户真实案例开头。",
  manualNotes: "下期可以试试把「按现状交付」这个点单独做一期，评论区有人追着问这个。",
  // 虚构表现指标（短视频）
  performanceMetrics: {
    views: 1280,
    likes: 86,
    saves: 42,
    comments: 31,
    shares: 18,
    completionRate: 62,
    engagementRate: 8.2,
    privateMessages: 7,
    commentKeywords: ["合同", "交付标准", "违约责任", "补充协议", "收藏"],
  },
  sourceNote: "示例输入（虚构数据，非真实平台表现）",
};

// ====== 统一导出 ======

export const SAMPLE_INPUTS = {
  profile: SAMPLE_PROFILE_INPUT,
  positioning: SAMPLE_POSITIONING_INPUT,
  topic: SAMPLE_TOPIC_INPUT,
  rewrite: SAMPLE_REWRITE_INPUT,
  script: SAMPLE_SCRIPT_INPUT,
  publishing: SAMPLE_PUBLISHING_INPUT,
  feedback: SAMPLE_FEEDBACK_INPUT,
} as const;

export type SampleInputModules = typeof SAMPLE_INPUTS;
