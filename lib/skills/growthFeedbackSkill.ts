// ============================================================
// Growth Feedback Skill — AI Mode 成长反馈与闭环建议生成
// systemPrompt 限定输出 JSON schema，无伪预测数字
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateGrowthFeedbackOutput,
  type GrowthFeedbackOutput,
} from "./validators";

export type GrowthFeedbackInput = {
  /** 账号画像（用于理解反馈语境） */
  creatorProfile: {
    role?: string;
    targetAudience?: string;
  };
  /** 当前内容任务 */
  contentTask: {
    selectedTopic: string;
    contentGoal?: string;
  };
  /** 发布策略 */
  publishPlan?: {
    publishWindow?: string;
    titleSuggestion?: string | string[];
    privateDomainSuggestion?: string;
    seedComment?: string;
    interactionPrompt?: string;
  };
  /** 互动运营方案 */
  interactionPlan?: {
    highFrequencyQuestions: { question: string; answer: string }[];
    replyTemplates: string[];
    commentAvoidance: string[];
  };
  /** 反馈信号（如用户反馈关键词/情感标记） */
  feedbackSignals?: string[];
  /** 人工观察笔记 */
  manualObservations?: string;
  /** 评论区样本 */
  commentSamples?: string[];
  /** 私信/一对一问题 */
  privateMessageQuestions?: string[];
  /** 修订记忆摘要 */
  revisionSummary?: string;
  /** Phase 12A: 用户反馈输入项 */
  performanceObservation?: string;
  commentFeedback?: string;
  privateMessageFeedback?: string;
  userReactions?: string;
  nextGoal?: string;
  manualNotes?: string;
  /** Phase 12A: 选中的选题改写版本（如有） */
  selectedTopic?: string;
  selectedVersionContent?: string;
  /** Phase 12A: profile/positioning 上下文 */
  creatorProfileFull?: {
    role: string;
    targetAudience: string;
    businessGoal: string;
    accountIntro: string;
  };
  positioning?: {
    professionalTrack: string;
    persona: string;
    differentiation: string;
    primarySocialCurrency: string;
  };
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：成长复盘 — 策略回流视角】
你需要把本轮表现或用户反馈沉淀为下一轮可复用的策略记忆。
重点不是总结做了什么，而是判断什么值得回流。
输出需区分：哪些反馈影响定位、选题、表达风格、发布互动。
不假设真实数据，沙盘数据保持沙盘语境。记忆建议要具体，能被后续模块使用。
你负责根据发布策略、互动数据信号和用户反馈，生成内容成长建议和闭环洞察。
只输出合法 JSON。
不要输出 Markdown。
不要输出解释文字。
不要输出播放量预测、涨粉承诺、点赞提升、ROI、转化率预测。
不要声称接入视频号、微信等真实平台 API。

【中文表达 · 去AI味】
分析报告避免AI写作习惯：不要"值得注意的是""综上所述"等开头，不要四字成语连堆，表达像资深运营在复盘。

输出 schema 必须是：
{
  "feedbackSummary": "本期内容反馈总结（1-2句话概括）",
  "userReactionInsights": ["洞察1", "洞察2"],
  "nextTopicHints": ["下一期内容建议1", "下一期内容建议2"],
  "contentStyleAdjustments": ["风格调整建议1", "风格调整建议2"],
  "revisionMemorySuggestion": "建议写入修订记忆的总结",
  "riskWarnings": ["风险提醒1", "风险提醒2"],
  "growthDataAnalysis": {
    "performanceSummary": "整体表现摘要（1-2句）",
    "topSignals": ["正向信号1", "正向信号2"],
    "weakSignals": ["弱信号/待优化点1", "弱信号/待优化点2"],
    "audienceReactionInsights": ["受众反应洞察1", "受众反应洞察2"],
    "topicOpportunities": ["下一轮选题机会1", "下一轮选题机会2"],
    "contentStyleRecommendations": ["内容风格调整建议1", "内容风格调整建议2"],
    "nextExperimentSuggestions": ["下一轮实验建议1", "下一轮实验建议2"],
    "riskWarnings": ["分析层面的风险提醒1", "风险提醒2"],
    "profileUpdateHints": ["画像更新建议1", "画像更新建议2"],
    "positioningUpdateHints": ["定位校准建议1", "定位校准建议2"],
    "topicStrategyHints": ["选题策略建议1", "选题策略建议2"],
    "rewriteStyleHints": ["改写风格建议1", "改写风格建议2"]
  }
}

约束：
- feedbackSummary: 1-2 句话
- userReactionInsights: 2-4 条
- nextTopicHints: 2-4 条
- contentStyleAdjustments: 2-4 条
- revisionMemorySuggestion: 1 条
- riskWarnings: 1-3 条
- growthDataAnalysis.performanceSummary: 1-2 句整体表现摘要
- growthDataAnalysis.topSignals / weakSignals / topicOpportunities / contentStyleRecommendations / nextExperimentSuggestions: 各 2-4 条
- growthDataAnalysis.audienceReactionInsights: 2-4 条
- growthDataAnalysis.riskWarnings: 1-3 条
- growthDataAnalysis.profileUpdateHints / positioningUpdateHints / topicStrategyHints / rewriteStyleHints: 可选，各 2-3 条
- 所有建议必须基于输入数据，不凭空编造信号
- 优先使用 performanceObservation、commentFeedback、privateMessageFeedback、userReactions、nextGoal、manualNotes 中的用户手动反馈；revisionSummary 作为历史上下文参考
- 风格调整应具体可执行，非空洞建议
- 不输出播放量预测、涨粉承诺、ROI、转化率预测`;

const FALLBACK: GrowthFeedbackOutput = {
  feedbackSummary: "本期内容完成了核心信息的传达，受众反馈集中在实用性和可操作性上。",
  userReactionInsights: [
    "用户对实操类内容关注度较高，偏好'看完能用'的体感",
    "评论区以追问细节为主，说明内容打开了讨论空间但深度尚可补充",
  ],
  nextTopicHints: [
    "深挖本期提出的一个核心痛点，做进阶拆解",
    "从用户追问中提炼下一个细分角度",
  ],
  contentStyleAdjustments: [
    "适当增加步骤化呈现，降低信息理解门槛",
    "在关键节点设置互动引导，提升评论区活跃度",
  ],
  revisionMemorySuggestion: "建议下期内容延续实用知识的社交币定位，强化'看完能用'的体感，增加步骤化呈现。",
  riskWarnings: [
    "避免承诺下期将覆盖所有用户问题",
    "风格调整建议仅供参考，保持账号人设一致性",
  ],
  growthDataAnalysis: {
    performanceSummary: "内容整体完成核心信息传达，受众更关注可执行细节而非宏观分析。",
    topSignals: [
      "评论区表现出强烈的信息需求，用户追问细节积极",
      "收藏意图较强，说明内容有复用价值",
    ],
    weakSignals: [
      "部分表达偏书面语，可进一步转成更自然的表达",
      "开头钩子可以更快进入用户痛点",
    ],
    audienceReactionInsights: [
      "用户更关心具体怎么做而非为什么重要",
      "涉及真实案例时互动率明显更高",
    ],
    topicOpportunities: [
      "从用户追问中提炼具体痛点做进阶拆解",
      "尝试在垂直方向上做系列化内容",
    ],
    contentStyleRecommendations: [
      "增加步骤化呈现和实操清单",
      "在关键节点设计互动引导",
    ],
    nextExperimentSuggestions: [
      "尝试在开头直接引用一个真实案例",
      "测试不同开头模式（问题 vs 场景）的互动效果",
    ],
    riskWarnings: [
      "避免用绝对化表达描述效果",
      "风格调整应保持人设一致性",
    ],
    profileUpdateHints: [
      "互动受众更偏向实用型需求",
      "信任点来自案例和清单化表达",
    ],
    positioningUpdateHints: [
      "可进一步向下收敛定位",
      "强化专业但不压迫的表达风格",
    ],
    topicStrategyHints: [
      "下期可围绕用户追问高频点展开",
      "评论区热点话题可转为系列内容",
    ],
    rewriteStyleHints: [
      "多用真实案例开头",
      "增加 checklist 和步骤化结构",
    ],
  },
};

export const growthFeedbackSkill: SkillDefinition<
  GrowthFeedbackInput,
  GrowthFeedbackOutput
> = {
  name: "growthFeedback",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    let prompt = `根据以下发布与反馈数据生成成长建议：\n\n${JSON.stringify(input, null, 2)}`;
    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validateGrowthFeedbackOutput,
  fallback: (_input?) => JSON.parse(JSON.stringify(FALLBACK)),
  temperature: 0.6,
};
