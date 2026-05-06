// ============================================================
// Loopback Attribution — 归因闭环
// 基于内容类型、受众画像、历史反馈生成下一步策略建议。
// 不做 ROI、预算、转化率预测。
// AI Mode: 调用 growthFeedbackSkill
// ============================================================

import type { KOCContext, RunMode } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill } from "@/lib/skills";
import {
  growthFeedbackSkill,
  type GrowthFeedbackInput,
} from "@/lib/skills/growthFeedbackSkill";
import { parseModuleInput } from "@/components/steps/moduleInputStore";
import {
  clearStrategyMemoryFlag,
  persistStrategyMemory,
} from "@/lib/kocContext";

/** Phase 12C-light: 构建 memoryMeta */
function buildMemoryMeta(source: "manual" | "ai" | "system", scope: "account" | "cycle" = "account") {
  return {
    source,
    scope,
    confidence: "medium" as const,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Phase 12A: 成长数据分析 + Feedback-to-Strategy Loop。
 *
 * 读取：creatorProfile, positioning, contentTask, publishPlan, interactionPlan, feedbackMemory, revisionMemory
 * 写入：
 *   feedbackMemory: summary / userReactionInsights / nextTopicHints / contentStyleAdjustments /
 *                   riskWarnings / growthDataAnalysis
 *   feedbackToStrategy: profileMemory / positioningMemory / topicMemory / rewriteMemory
 *   revisionMemory.summary: 追加成长数据分析摘要
 *   nextStrategyHint + adConversionPotential（保留原有结构）
 * Demo Mode: 从 MockCase 的 growthDataAnalysis 加载，不调用 LLM
 * AI Mode: 调用 growthFeedbackSkill（已扩展输入）
 */
export async function runLoopbackAttribution(
  context: KOCContext,
  mode: RunMode = "ai"
): Promise<KOCContext> {
  selectContextForModule(context, "loopbackAttribution");

  if (mode === "ai") {
    return runAiModeLoopbackAttribution(context);
  }

  // Demo Mode: 如果已有 growthDataAnalysis（来自 MockCase），不做覆盖
  if (context.feedbackMemory.growthDataAnalysis) {
    const gda = context.feedbackMemory.growthDataAnalysis;
    const prevSummary = context.revisionMemory?.summary ?? "";
    const analysisEntry = `[成长数据分析] 表现摘要：${gda.performanceSummary}；下一轮选题：${gda.topicOpportunities?.[0] ?? ""}；表达调整：${gda.rewriteStyleHints?.[0] ?? ""}`;

    // Phase 12A fix: MockCase 只填充了 growthDataAnalysis，summary 等展示字段仍为空
    // 从 growthDataAnalysis 中提取默认值填充
    const filledSummary = context.feedbackMemory.summary || gda.performanceSummary;
    const filledUserReactionInsights = context.feedbackMemory.userReactionInsights?.length
      ? context.feedbackMemory.userReactionInsights
      : (gda.audienceReactionInsights ?? []);
    const filledNextTopicHints = context.feedbackMemory.nextTopicHints?.length
      ? context.feedbackMemory.nextTopicHints
      : (gda.topicOpportunities ?? []);
    const filledContentStyleAdjustments = context.feedbackMemory.contentStyleAdjustments?.length
      ? context.feedbackMemory.contentStyleAdjustments
      : (gda.contentStyleRecommendations ?? []);
    const filledRiskWarnings = context.feedbackMemory.riskWarnings?.length
      ? context.feedbackMemory.riskWarnings
      : (gda.riskWarnings ?? []);

    const resultCtx = {
      ...context,
      feedbackMemory: {
        ...context.feedbackMemory,
        summary: filledSummary,
        userReactionInsights: filledUserReactionInsights,
        nextTopicHints: filledNextTopicHints,
        contentStyleAdjustments: filledContentStyleAdjustments,
        riskWarnings: filledRiskWarnings,
        growthDataAnalysis: gda,
      },
      feedbackToStrategy: {
        profileMemory: gda.profileUpdateHints ?? [],
        positioningMemory: gda.positioningUpdateHints ?? [],
        topicMemory: gda.topicStrategyHints ?? [],
        rewriteMemory: gda.rewriteStyleHints ?? [],
        memoryMeta: buildMemoryMeta("ai"),
      },
      revisionMemory: {
        ...context.revisionMemory,
        summary: [prevSummary, analysisEntry]
          .filter(Boolean)
          .join("\n"),
      },
    };
    // Step 7 写回新策略记忆 → 移除清空标记 + 持久化
    clearStrategyMemoryFlag();
    persistStrategyMemory(resultCtx.feedbackToStrategy, resultCtx.feedbackMemory);
    return Promise.resolve(resultCtx);
  }

  // Phase 12A: Demo Mode 降级 — 使用 Skill fallback 作为模型分析
  const fallback = growthFeedbackSkill.fallback();
  const gda = fallback.growthDataAnalysis;
  if (!gda) {
    // 极简降级（无 growthDataAnalysis 情况下只更新策略建议）
    const hint = generateHint(context);
    const potential = generateAdPotential(context);
    const resultCtxNoGda = {
      ...context,
      feedbackMemory: {
        ...context.feedbackMemory,
        summary: fallback.feedbackSummary,
        userReactionInsights: fallback.userReactionInsights,
        nextTopicHints: fallback.nextTopicHints,
        contentStyleAdjustments: fallback.contentStyleAdjustments,
        riskWarnings: fallback.riskWarnings,
        nextStrategyHint: hint,
        adConversionPotential: potential,
      },
    };
    // 即使无 gda，仍持久化已更新的 feedbackMemory 字段
    persistStrategyMemory(resultCtxNoGda.feedbackToStrategy, resultCtxNoGda.feedbackMemory);
    return resultCtxNoGda;
  }

  const prevSummary = context.revisionMemory?.summary ?? "";
  const analysisEntry = `[成长数据分析] 表现摘要：${gda.performanceSummary}；下一轮选题：${gda.topicOpportunities?.[0] ?? ""}；表达调整：${gda.rewriteStyleHints?.[0] ?? ""}`;

  const resultCtx2 = {
    ...context,
    feedbackMemory: {
      ...context.feedbackMemory,
      summary: fallback.feedbackSummary,
      userReactionInsights: fallback.userReactionInsights,
      nextTopicHints: fallback.nextTopicHints,
      contentStyleAdjustments: fallback.contentStyleAdjustments,
      riskWarnings: fallback.riskWarnings,
      nextStrategyHint: gda.topicOpportunities?.[0] ?? generateHint(context),
      adConversionPotential: context.feedbackMemory.adConversionPotential ?? generateAdPotential(context),
      growthDataAnalysis: gda,
    },
    feedbackToStrategy: {
      profileMemory: gda.profileUpdateHints ?? [],
      positioningMemory: gda.positioningUpdateHints ?? [],
      topicMemory: gda.topicStrategyHints ?? [],
      rewriteMemory: gda.rewriteStyleHints ?? [],
      memoryMeta: buildMemoryMeta("ai"),
    },
    revisionMemory: {
      ...context.revisionMemory,
      summary: [prevSummary, analysisEntry]
        .filter(Boolean)
        .join("\n"),
    },
  };
  // Step 7 写回新策略记忆 → 移除清空标记 + 持久化
  clearStrategyMemoryFlag();
  persistStrategyMemory(resultCtx2.feedbackToStrategy, resultCtx2.feedbackMemory);
  return resultCtx2;
}

/** Phase 12A: AI Mode — 调用 Growth Feedback Skill，扩展输入输出 */
async function runAiModeLoopbackAttribution(
  context: KOCContext
): Promise<KOCContext> {
  const selectedVersion = context.generatedContent.rewrittenVersions?.find(
    (v) => v.id === context.generatedContent.selectedVersionId
  );

  // Phase 12A M3: 从 moduleInputCache 解析 Step 7 UserInputPanel 手动反馈
  const feedbackInputData = parseModuleInput<Record<string, string>>(
    context.moduleInputCache,
    "feedback"
  );

  const input: GrowthFeedbackInput = {
    creatorProfile: {
      role: context.creatorProfile.role,
      targetAudience: context.creatorProfile.targetAudience,
    },
    contentTask: {
      selectedTopic: context.contentTask.selectedTopic,
      contentGoal: context.contentTask.contentGoal,
    },
    publishPlan: {
      publishWindow: context.publishPlan.publishWindow,
      titleSuggestion: context.publishPlan.titleSuggestion,
      privateDomainSuggestion: context.publishPlan.privateDomainSuggestion,
      seedComment: context.publishPlan.seedComment,
      interactionPrompt: context.publishPlan.interactionPrompt,
    },
    interactionPlan: {
      highFrequencyQuestions:
        context.interactionPlan.highFrequencyQuestions,
      replyTemplates: context.interactionPlan.replyTemplates,
      commentAvoidance: context.interactionPlan.commentAvoidance,
    },
    feedbackSignals: context.feedbackMemory.attributionExamples,
    manualObservations: context.feedbackMemory.attributionNote,
    // Phase 12A M3: 结构化注入 Step 7 手动反馈
    performanceObservation: feedbackInputData?.["内容表现观察"],
    commentFeedback: feedbackInputData?.["评论反馈"],
    privateMessageFeedback: feedbackInputData?.["私信问题"],
    userReactions: feedbackInputData?.["用户反应"],
    nextGoal: feedbackInputData?.["下轮目标"],
    manualNotes: feedbackInputData?.["人工备注"],
    revisionSummary: context.revisionMemory?.summary,
    // Phase 12A: 扩展输入
    selectedTopic: context.contentTask.selectedTopic,
    selectedVersionContent: selectedVersion?.content,
    creatorProfileFull: {
      role: context.creatorProfile.role,
      targetAudience: context.creatorProfile.targetAudience,
      businessGoal: context.creatorProfile.businessGoal,
      accountIntro: context.creatorProfile.accountIntro,
    },
    positioning: {
      professionalTrack: context.positioning.professionalTrack,
      persona: context.positioning.persona,
      differentiation: context.positioning.differentiation,
      primarySocialCurrency: context.positioning.primarySocialCurrency,
    },
  };

  const result = await runSkill({
    mode: "ai",
    skill: growthFeedbackSkill,
    input,
  });

  if (!result) {
    // skillRunner fallback 或异常 → 用 Skill fallback 保底
    const fallback = growthFeedbackSkill.fallback();
    const prevSummary = context.revisionMemory?.summary ?? "";
    const cleanedFallback = prevSummary
      .replace(/\n?\[成长反馈建议\][^\n]*/g, "")
      .replace(/\n?\[成长数据分析\][^\n]*/g, "")
      .trim();

    const gda = fallback.growthDataAnalysis;
    const analysisEntry = gda
      ? `[成长数据分析] 表现摘要：${gda.performanceSummary}；下一轮选题：${gda.topicOpportunities?.[0] ?? ""}`
      : "";
    const feedbackEntry = `[成长反馈建议] ${fallback.revisionMemorySuggestion}`;

    const resultCtxFallback = {
      ...context,
      feedbackMemory: {
        ...context.feedbackMemory,
        summary: fallback.feedbackSummary,
        userReactionInsights: fallback.userReactionInsights,
        nextTopicHints: fallback.nextTopicHints,
        contentStyleAdjustments: fallback.contentStyleAdjustments,
        riskWarnings: fallback.riskWarnings,
        growthDataAnalysis: gda,
      },
      feedbackToStrategy: gda
        ? {
            profileMemory: gda.profileUpdateHints ?? [],
            positioningMemory: gda.positioningUpdateHints ?? [],
            topicMemory: gda.topicStrategyHints ?? [],
            rewriteMemory: gda.rewriteStyleHints ?? [],
            memoryMeta: buildMemoryMeta("system"),
          }
        : context.feedbackToStrategy,
      revisionMemory: {
        ...context.revisionMemory,
        summary: [cleanedFallback, feedbackEntry, analysisEntry]
          .filter(Boolean)
          .join("\n"),
      },
    };
    // Step 7 写回新策略记忆 → 移除清空标记 + 持久化
    clearStrategyMemoryFlag();
    persistStrategyMemory(resultCtxFallback.feedbackToStrategy, resultCtxFallback.feedbackMemory);
    return resultCtxFallback;
  }

  const prevSummary = context.revisionMemory?.summary ?? "";
  const cleanedSummary = prevSummary
    .replace(/\n?\[成长反馈建议\][^\n]*/g, "")
    .replace(/\n?\[成长数据分析\][^\n]*/g, "")
    .trim();

  const gda = result.growthDataAnalysis;
  const analysisEntry = gda
    ? `[成长数据分析] 表现摘要：${gda.performanceSummary}；下一轮选题：${gda.topicOpportunities?.[0] ?? ""}；表达调整：${gda.rewriteStyleHints?.[0] ?? ""}`
    : "";
  const feedbackEntry = `[成长反馈建议] ${result.revisionMemorySuggestion}`;

  const resultCtx3 = {
    ...context,
    feedbackMemory: {
      ...context.feedbackMemory,
      summary: result.feedbackSummary,
      userReactionInsights: result.userReactionInsights,
      nextTopicHints: result.nextTopicHints,
      contentStyleAdjustments: result.contentStyleAdjustments,
      riskWarnings: result.riskWarnings,
      growthDataAnalysis: gda,
    },
    feedbackToStrategy: gda
      ? {
          profileMemory: gda.profileUpdateHints ?? [],
          positioningMemory: gda.positioningUpdateHints ?? [],
          topicMemory: gda.topicStrategyHints ?? [],
          rewriteMemory: gda.rewriteStyleHints ?? [],
          memoryMeta: buildMemoryMeta("system"),
        }
      : context.feedbackToStrategy,
    revisionMemory: {
      ...context.revisionMemory,
      summary: [cleanedSummary, feedbackEntry, analysisEntry]
        .filter(Boolean)
        .join("\n"),
    },
  };
  // Step 7 写回新策略记忆 → 移除清空标记 + 持久化
  clearStrategyMemoryFlag();
  persistStrategyMemory(resultCtx3.feedbackToStrategy, resultCtx3.feedbackMemory);
  return resultCtx3;
}

// ------ 策略建议生成 ------ //

function generateHint(context: KOCContext): string {
  const audience = context.creatorProfile.targetAudience || "目标受众";
  const topic = context.contentTask.selectedTopic || "当前选题";
  const socialCurrency =
    context.positioning.primarySocialCurrency || "实用知识";

  // 基于内容类型给出差异化的策略建议
  if (socialCurrency.includes("身份认同") || socialCurrency.includes("共鸣")) {
    return `本期内容面向"${audience}"构建身份认同，建议下期延续此方向，深入${topic}的一个具体痛点场景，增强共鸣深度。`;
  }

  if (socialCurrency.includes("避坑") || socialCurrency.includes("预警")) {
    return `本期内容聚焦避坑预警，对"${audience}"有强实用价值。建议下期提供可立即执行的行动清单，强化"看完能用"的体感。`;
  }

  return `本期内容定位"${socialCurrency}"，面向"${audience}"。建议下期选择${topic}的一个细分角度做深度拆解，保持内容专业性。`;
}

// ------ 投放潜质标记 ------ //

function generateAdPotential(
  context: KOCContext
): KOCContext["feedbackMemory"]["adConversionPotential"] {
  const role = context.creatorProfile.role || "创作者";
  const hasStrongCallToAction =
    context.contentTask.contentGoal.includes("行动") ||
    context.contentTask.contentGoal.includes("转化") ||
    context.contentTask.contentGoal.includes("实操");

  // 有明确转化目标 → medium，否则 low
  const label = hasStrongCallToAction ? "medium" : "low";

  return {
    label,
    reason: [
      `面向"${context.creatorProfile.targetAudience || "目标受众"}"的垂直内容，受众精准度高`,
      label === "medium"
        ? "内容包含明确的行动召唤，具备转化引导潜力"
        : "当前内容以认知建立为主，投放潜质待后续内容强化",
      `${role}的专业人设有助于提升信任度`,
    ],
    nextAction:
      label === "medium"
        ? "建议发布后观察互动率，若互动率 > 8% 可考虑投放"
        : "建议先积累 10 期以上内容形成人设，再评估投放价值",
  };
}
