// ============================================================
// KOC AI Agent — 核心类型定义
// 所有字段使用 camelCase，无 snake_case
// ============================================================

// ------ 基础类型 ------

/** 内容栏目 */
export type ContentPillar = {
  name: string;
  ratio: string; // 建议内容占比，如 "60%"
  socialCurrency?: string;
  example?: string;
};

/** 互动运营方案（所有字段必填，无数据传空数组） */
export type InteractionPlan = {
  highFrequencyQuestions: { question: string; answer: string }[];
  replyTemplates: string[];
  commentAvoidance: string[];
  /** Phase 11.8: AI Mode 发布互动 Skill 产出的风险提醒 */
  riskWarnings?: string[];
};

/** 四维诊断维度 */
export type DiagnosticDimension =
  | "hook"
  | "socialCurrency"
  | "oralNaturalness"
  | "actionability";

/** 诊断状态：红/黄/绿 */
export type DiagnosticStatus = "red" | "yellow" | "green";

/** 单条诊断 */
export type BeforeDiagnostic = {
  dimension: DiagnosticDimension;
  status: DiagnosticStatus;
  issue: string;
};

/** 改写版本 */
export type RewrittenVersion = {
  id: string;
  label: string; // 如 "信息差揭秘型"
  socialCurrency: string;
  content: string;
  bestFor: string; // 适合什么场景
  whyItWorks?: {
    hook: string;
    socialCurrency: string;
    oralNaturalness: string;
    actionability: string;
  };
};

/** Phase 11.10: Demo Mode 下按 TopicId 索引的改写数据包
 *  每个选题独立一套 originalDraft + beforeDiagnostics + rewrittenVersions
 *  solve Demo Mode Step 3 ↔ Step 4 联动断裂问题 */
export type DemoRewritePackage = {
  originalDraft: string;
  beforeDiagnostics: BeforeDiagnostic[];
  rewrittenVersions: RewrittenVersion[];
  /** Phase 11.10: 该选题对应的内容生产卡（topic-aware scriptBlueprint） */
  scriptBlueprint?: ScriptBlueprint;
  /** Phase 12A+: 结构化改写对比片段 */
  rewriteDiffs?: {
    id: string;
    label: string;
    originalSnippet: string;
    rewrittenSnippet: string;
    rationale: string;
    effectTags: string[];
  }[];
};

/** L1 关键词卡（口播蓝图） */
export type ScriptBlueprint = {
  hook: string;
  points: {
    keyword: string;
    explanation: string;
    userPerception: string;
  }[];
  ending: string;
  /** 预留：未来自动化视频素材管线的视觉建议 */
  suggestedVisual?: string;
  /** 预留：未来自动化封面/标题生成管线的文案建议 */
  suggestedCaption?: string;
};

/** 红线提醒风险标记（渲染层 inline 检测） */
export type RiskFlag = {
  id: string;
  /** 指向具体文本字段，如 "originalDraft" | "rewrittenVersionA" | "scriptBlueprint.hook" */
  path: string;
  triggerText: string; // 触发风险的原文片段
  suggestion: string; // 建议替换文本
  reason: string; // 为什么是风险
};

/** Phase 12E: Hybrid Guardrail — LLM 语义复核结果 */
export type SemanticGuardrailReview = {
  id: string;
  /** 对应 RiskFlag.id */
  originalRiskId: string;
  triggerText: string;
  /** 提供给 LLM 的上下文片段（前后文） */
  contextSnippet: string;
  /** LLM 判断是否为真实风险 */
  isRealRisk: boolean;
  riskLevel: "none" | "low" | "medium" | "high";
  riskType:
    | "absolutePromise"
    | "legalOverclaim"
    | "financialPromise"
    | "medicalFitnessPromise"
    | "employmentPromise"
    | "fearMarketing"
    | "professionalTermAllowed"
    | "other";
  /** LLM 判断的简短理由（非法律结论） */
  reason: string;
  /** LLM 建议的更稳健替代表达（可选） */
  saferAlternative?: string;
};

/** Phase 12E: Hybrid Guardrail 最终结果 */
export type HybridGuardrailResult = {
  /** 最终展示给用户的风险标记 */
  finalRiskFlags: RiskFlag[];
  /** LLM 语义复核记录（仅 AI Mode 填充） */
  semanticReviews?: SemanticGuardrailReview[];
  /** 是否使用了 LLM 语义复核 */
  usedSemanticReview: boolean;
  /** 是否因为 LLM 失败而 fallback 到纯 keyword guardrail */
  fallbackUsed: boolean;
};

/** Phase 12G: 内容形式 */
export type ContentFormat = "shortVideo" | "imageText";

/** Phase 12F: Guided Revision — 引导式修改选项 */
export type GuidedRevisionOption = {
  id: string;
  /** 主标题 */
  title: string;
  /** 解释说明 */
  description: string;
  /** 效果标签（如 "收藏+"、"互动+"） */
  effectTag?: string;
  /** 转化为 revisionInstruction 的 LLM 指令片段 */
  instructionHint: string;
};

/** Phase 12F: Guided Revision 提交数据结构 */
export type GuidedRevisionSubmission = {
  /** 用户选中的选项 */
  selectedOptions: GuidedRevisionOption[];
  /** 用户自由输入 */
  freeText: string;
  /** 最终合成的 revisionInstruction */
  revisionInstruction: string;
};

/** 投放素材潜质标记 */
export type AdConversionPotential = {
  label: "low" | "medium" | "high";
  reason: string[];
  nextAction: string;
};

/** Phase 11.9: 选题建议条目 */
export type TopicSuggestion = {
  id: string;
  title: string;
  type: string;
  reason: string;
  socialCurrency: string[];
  goal: string;
  /** Phase 11.10: Demo 联动 — 选题建议对应的内容改写角度描述（Step 4 UI 展示"当前选题"时使用） */
  angle?: string;
  /** Phase 12A (blocking fix): 选题的开头钩子建议 */
  hook?: string;
  /** Phase 12A (blocking fix): 选题相关的风险提醒 */
  riskWarnings?: string[];
};

/** 偏好角度枚举 */
export type PreferredAngle = "infoGap" | "empathy" | "story" | "practical";

/** 运行模式 — AI 生成是唯一运行方式 */
export type RunMode = "ai";

/** Agent 模块运行状态 — 控制 AgentWorkStatusPanel 的显示阶段 */
export type ModuleRunStatus = "ready" | "running" | "done" | "waitingForUser" | "error";

/** 单条修订记录 — 支持 User Feedback Revision Loop */
export type RevisionMemoryItem = {
  id: string;
  /** 修订目标模块 */
  targetModule: "topicRecommendation" | "creativeTransformation" | "scriptBlueprint";
  /** 目标内容的 ID（如 rewrittenVersions 的 id） */
  targetId?: string;
  /** 用户反馈文本 */
  userFeedback: string;
  /** AI 据此生成的修订指令（Phase 6.7 / 6.8 后由 Skill Pipeline 填充） */
  revisionInstruction: string;
  /** 修订时间戳（ISO 8601） */
  createdAt: string;
  /** 被覆盖的原输出快照 */
  overwrittenOutput?: unknown;
};

// ====== Phase 12A: Growth Data Analysis ======

/** Phase 12A: 成长数据分析报告结构 */
export type GrowthDataAnalysis = {
  performanceSummary: string;
  topSignals: string[];
  weakSignals: string[];
  audienceReactionInsights: string[];
  topicOpportunities: string[];
  contentStyleRecommendations: string[];
  nextExperimentSuggestions: string[];
  riskWarnings: string[];
  /** 反馈驱动策略校准 — 反向影响 Step 1–4 */
  profileUpdateHints?: string[];
  positioningUpdateHints?: string[];
  topicStrategyHints?: string[];
  rewriteStyleHints?: string[];
};

/** Phase 12D: 表现指标卡 — 展示"发生了什么"的 Demo / 手动指标 */
export type PerformanceMetrics = {
  views?: number | string;
  likes?: number | string;
  saves?: number | string;
  comments?: number | string;
  shares?: number | string;
  completionRate?: number | string;
  engagementRate?: number | string;
  privateMessages?: number | string;
  commentKeywords?: string[];
};

/** Phase 12A: 反馈到策略的记忆积累 */
export type FeedbackToStrategyMemory = {
  /** 受众画像/互动洞察积累 */
  profileMemory?: string[];
  /** 定位校准积累 */
  positioningMemory?: string[];
  /** 下一轮选题机会积累 */
  topicMemory?: string[];
  /** 表达风格/改写建议积累 */
  rewriteMemory?: string[];
  /** Phase 12C-light: memory 边界元数据（不破坏现有 string[] 结构） */
  memoryMeta?: FeedbackToStrategyMemoryMeta;
};

/** Phase 12C-light: 策略记忆边界元数据 */
export type FeedbackToStrategyMemoryMeta = {
  accountId?: string;
  topicId?: string;
  contentCycleId?: string;
  source: "manual" | "ai" | "system";
  scope: "account" | "topic" | "cycle" | "global";
  confidence: "low" | "medium" | "high";
  updatedAt: string;
};

// ====== Memory System v2 Types (Phase A) ======

/** 记忆作用域 */
export type MemoryScope = "account" | "content" | "historicalReview";

/** 记忆分组 */
export type MemoryGroup =
  | "profile"
  | "positioning"
  | "topic"
  | "draft"
  | "production"
  | "publishing"
  | "review"
  | "riskBoundary"
  | "stylePreference";

/** 记忆来源 */
export type MemorySource =
  | "userInput"
  | "userRevision"
  | "aiGenerated"
  | "sampleInput"
  | "historyReview"
  | "fallback";

/** 记忆状态 */
export type MemoryStatus = "active" | "archived" | "deleted" | "candidate" | "rejected";

/** 产生记忆的模块 */
export type MemorySourceModule =
  | "accountProfile"
  | "accountPositioning"
  | "contentTopic"
  | "contentDraft"
  | "contentProduction"
  | "publishingInteraction"
  | "historicalReview"
  | "strategyMemory";

/** 统一策略记忆条目 — v2 兼容旧 feedbackToStrategy string[] */
export type StrategyMemoryItem = {
  id: string;
  accountId: string;
  contentId?: string;
  reviewId?: string;

  scope: MemoryScope;
  group: MemoryGroup;

  title: string;
  content: string;

  sourceModule: MemorySourceModule;
  targetModules: MemorySourceModule[];

  source: MemorySource;
  status: MemoryStatus;

  confidence: "low" | "medium" | "high";

  createdAt: string;
  updatedAt: string;

  metadata?: {
    rawType?: string;
    originalId?: string;
    sourcePath?: string;
    fromSampleInput?: boolean;
    fromFallback?: boolean;
    userConfirmed?: boolean;
  };
};

// ====== Content Item (Phase D 预留) ======

/** 内容项目状态 — 8态数据驱动，从草稿到已复盘 */
export type ContentItemStatus =
  | "draft"             // 草稿：无真实输入/选题/底稿
  | "pendingTopic"      // 待切入：有真实灵感，无 topicRecommendations
  | "awaitingConfirm"   // 待确认：有 topicRecommendations，无 selectedTopic
  | "rewriting"         // 成稿中：有 selectedTopic，无 rewrittenVersions
  | "awaitingProduction"// 待生产：有 rewrittenVersions，无 scriptBlueprint
  | "awaitingPublish"   // 待发布策略：有 scriptBlueprint，无 publishPlan
  | "ready"             // 已就绪：有 publishPlan/interactionPlan
  | "reviewed";         // 已复盘：有 feedbackRecord

export type ContentItem = {
  id: string;
  title: string;
  status: ContentItemStatus;
  /** 内容形式：短视频 or 图文 */
  contentFormat?: "shortVideo" | "imageText";
  topicInput: Record<string, unknown>;
  /** AI 生成的候选选题列表 */
  topicRecommendations?: TopicSuggestion[];
  selectedTopic: TopicSuggestion | null;
  /** 用户选中的切入角度 */
  selectedAngle?: unknown;
  draftInput: Record<string, unknown>;
  baseDraft: string;
  /** 内容成稿：Before 诊断 */
  beforeDiagnostics?: unknown[];
  /** 内容成稿：改写版本 */
  rewrittenVersions: RewrittenVersion[];
  /** 内容成稿：改写对比 */
  rewriteDiffs?: unknown[];
  selectedVersionId: string | null;
  scriptBlueprint: ScriptBlueprint | null;
  publishPlan: KOCContext["publishPlan"];
  interactionPlan: KOCContext["interactionPlan"];
  /** 成长反馈记录 */
  feedbackRecord?: {
    summary?: string;
    userFeedback?: string;
    performanceNotes?: string;
    reviewId?: string;
    performanceMetrics?: Record<string, number>;
    createdAt?: string;
    updatedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
};

/** 修订记忆 — 支撑用户反馈重生成与 Revision Loop */
export type RevisionMemory = {
  /** 修订历史记录（完整保留，用于审计） */
  history: RevisionMemoryItem[];
  /** 最近一次用户反馈 */
  lastUserFeedback?: string;
  /** 最近一次修订目标模块 */
  lastTargetModule?: "topicRecommendation" | "creativeTransformation" | "scriptBlueprint";
  /** 压缩后的用户偏好 summary（注入 LLM prompt，而非完整 history） */
  summary?: string;
};

// ------ KOCContext（核心上下文） ------

/** KOC 创作上下文 — 所有模块读写同一个对象 */
export type KOCContext = {
  /** 创作者基本信息 */
  creatorProfile: {
    role: string;
    experience?: string;
    targetAudience: string;
    businessGoal: string;
    /** 专业自我介绍 / 账号简介 */
    accountIntro: string;
    /** 预留字段：Demo 不抓取真实数据，v1 用于账号数据接入 */
    accountLink?: string;
    /** Phase 11.7: AI Mode Profile Refinement 产出 */
    profileTags?: string[];
    contentStrengths?: string[];
    missingInfoQuestions?: string[];
    riskBoundarySuggestions?: string[];
  };

  /** 账号定位诊断 */
  positioning: {
    professionalTrack: string;
    persona: string;
    differentiation: string;
    contentPillars: ContentPillar[];
    primarySocialCurrency: string;
    secondarySocialCurrency?: string | string[];
    /** Phase 11.7: AI Mode Positioning Strategy 产出 */
    recommendedTone?: string[];
    positioningRisks?: string[];
  };

  /** 当前内容任务 */
  contentTask: {
    selectedTopic: string;
    /** Phase 11.9: 当前选中选题的 topicSuggestions ID */
    selectedTopicId?: string;
    topicType: string;
    contentGoal: string;
    preferredAngle: PreferredAngle;
    /** 用户输入的原稿（Before 改写用） */
    originalDraft?: string;
    /** Phase 12A+: Step 4 用户直接粘贴的原始文案 */
    userDraft?: string;
    /** 表达边界/风险提示词 */
    riskBoundary: string[];
    /** Phase 11.9: AI Mode 3选1 — 全部候选选题 */
    topicSuggestions: TopicSuggestion[];
  };

  /** 风格约束 */
  styleConstraints: {
    tone: string[];
    avoid: string[];
    oralNaturalnessRequired: boolean;
  };

  /** Agent 生成的内容 */
  generatedContent: {
    beforeDiagnostics?: BeforeDiagnostic[];
    /** Phase 12A+: 基础内容底稿（构其理） */
    baseDraft?: string;
    rewrittenVersions?: RewrittenVersion[];
    /** Phase 12A+: 结构化改写对比片段 */
    rewriteDiffs?: {
      id: string;
      label: string;
      originalSnippet: string;
      rewrittenSnippet: string;
      rationale: string;
      effectTags: string[];
    }[];
    /** 用户选择的改写版本 ID */
    selectedVersionId?: string;
    scriptBlueprint?: ScriptBlueprint;
  };

  /** 发布策略 */
  publishPlan: {
    publishWindow?: string;
    /** Phase 11.8: 从 string 扩为 string | string[] 以支持多个标题建议 */
    titleSuggestion?: string | string[];
    privateDomainSuggestion?: string;
    seedComment?: string;
    interactionPrompt?: string;
    /** Phase 11.8: AI Mode 发布 Skill 产出的风险提醒 */
    riskWarnings?: string[];
  };

  /** 互动运营方案 */
  interactionPlan: InteractionPlan;

  /** 反馈记忆 — 在归因–迭代闭环中积累 */
  feedbackMemory: {
    /** 观察指标（真实数据接入后填充，当前为 null） */
    observedMetrics: {
      views?: number;
      threeSecRetention?: number;
      completionRate?: number;
      likeRate?: number;
      commentRate?: number;
      saveRate?: number;
      shareRate?: number;
    } | null;
    /** 可观测指标列表 */
    futureMetrics: string[];
    /** 归因示例（模式 → 诊断） */
    attributionExamples: string[];
    /** 归因说明 */
    attributionNote: string;
    /** 下一步策略建议 */
    nextStrategyHint: string;
    /** 是否已应用策略建议（反馈闭环按钮点击后置 true） */
    appliedStrategyHint?: boolean;
    /** 投放素材潜质标记 */
    adConversionPotential?: AdConversionPotential;
    /** Phase 11.8: AI Mode 成长反馈 Skill 产出 */
    summary?: string;
    userReactionInsights?: string[];
    nextTopicHints?: string[];
    contentStyleAdjustments?: string[];
    riskWarnings?: string[];
    /** Phase 12A: 成长数据分析报告 */
    growthDataAnalysis?: GrowthDataAnalysis;
    /** Phase 12D: 表现指标卡（手动输入，非真实平台数据） */
    performanceMetrics?: PerformanceMetrics;
  };

  /** Phase 12A: 反馈到策略的记忆积累 */
  feedbackToStrategy?: FeedbackToStrategyMemory;

  /** Phase 12A: 修订记忆 — 在 User Feedback Revision Loop 中积累 */
  revisionMemory: RevisionMemory;

  /** Phase 11.6: 模块输入缓存 — 独立于 revisionMemory.summary */
  moduleInputCache?: Record<string, string>;

  /** Guardrail 红线检测结果（渲染层 inline 产生） */
  guardrail: {
    riskFlags: RiskFlag[];
    safeRewriteSuggestions: string[];
  };

  /** Phase D 预留: 多内容项目 */
  contentItems?: ContentItem[];
  /** Phase D 预留: 当前活跃内容 ID */
  activeContentId?: string | null;
  /** Phase D: 当前活跃内容形式（shortVideo | imageText），用于切换内容时恢复 */
  activeContentFormat?: "shortVideo" | "imageText";
};

// ------ MockCase（测试 fixture，不作为默认输入） ------

/** 预设案例数据 — 仅供测试 fixture 使用，不在默认初始化中加载 */
export type MockCase = {
  id: string;
  industry: string;
  role: string;
  profileInput: string;
  accountGoal: string;
  /** 预留：Demo 不抓取，v1 用于账号数据接入 */
  accountLink?: string;

  /** 风格约束 */
  styleConstraints: {
    tone: string[];
    avoid: string[];
    oralNaturalnessRequired: boolean;
  };

  /** 表达边界/风险提示词 */
  riskBoundary: string[];

  /** 偏好角度 */
  preferredAngle: PreferredAngle;

  /** 定位诊断输出 */
  positioning: {
    professionalTrack: string;
    targetAudience: string;
    differentiation: string;
    persona: string;
    contentPillars: ContentPillar[];
    socialCurrency: {
      primary: string;
      secondary?: string | string[];
    };
    /** Phase 11.7: AI Mode Positioning Strategy 产出（Demo 预设） */
    recommendedTone?: string[];
    positioningRisks?: string[];
  };

  /** 选题建议 */
  topics: {
    id: string;
    title: string;
    type: string;
    reason: string;
    socialCurrency: string[];
    goal: string;
    /** Phase 11.10: Demo 联动 — 对应的内容改写角度 */
    angle?: string;
    /** Phase 12A (blocking fix): 选题的开头钩子建议 */
    hook?: string;
    /** Phase 12A (blocking fix): 选题相关的风险提醒 */
    riskWarnings?: string[];
  }[];

  /** 原稿（用户输入） */
  originalDraft: string;

  /** Before 诊断 */
  beforeDiagnostics?: BeforeDiagnostic[];

  /** After 改写版本 A/B */
  rewrittenVersions: RewrittenVersion[];

  /** L1 关键词卡 */
  scriptBlueprint: ScriptBlueprint;

  /** 发布策略 */
  publishStrategy: {
    publishWindow: string;
    /** Phase 11.8: 从 string 扩为 string | string[] 以支持多个标题建议 */
    titleSuggestion: string | string[];
    privateDomainCopy: string;
    seedComment: string;
    interactionPrompt: string;
  };

  /** 互动运营方案（非 optional，备用案例写空结构） */
  interactionPlan: InteractionPlan;

  /** 成长反馈 */
  growthFeedback: {
    demoNotice: string;
    futureMetrics: string[];
    attributionExamples: string[];
    nextSuggestion: string;
    adConversionPotential?: AdConversionPotential;
    /** Phase 12A: Demo 预设成长数据分析 */
    growthDataAnalysis?: GrowthDataAnalysis;
    /** Phase 12D: Demo 预设表现指标 */
    performanceMetrics?: PerformanceMetrics;
  };

  /** Guardrail 红线触发（可选，仅需要触发红线的案例设置） */
  guardrail?: {
    triggerText: string;
    path: string;
    reason: string;
    suggestion: string;
  };
};
