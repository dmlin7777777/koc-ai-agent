// ============================================================
// KOC Context State — 上下文状态管理
// ============================================================

import type { KOCContext, MockCase, TopicSuggestion, FeedbackToStrategyMemory } from "@/types/koc";

// ------ Strategy Memory Persistence ------

const STORAGE_KEY_FEEDBACK_TO_STRATEGY = "koc-feedback-to-strategy";
const STORAGE_KEY_FEEDBACK_MEMORY = "koc-feedback-memory";
const STORAGE_KEY_CLEARED = "koc-strategy-memory-cleared";
const STORAGE_KEY_CONTENT_ITEMS = "koc-content-items";
const STORAGE_KEY_ACTIVE_CONTENT_ID = "koc-active-content-id";
const CURRENT_SCHEMA_VERSION = 1;

/** 检查用户是否已主动清空策略记忆 */
export function isStrategyMemoryCleared(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY_CLEARED) === "true";
  } catch {
    return false;
  }
}

/** 持久化策略记忆到 localStorage（供 clear/delete/Step7 写回后调用） */
export function persistStrategyMemory(
  feedbackToStrategy: KOCContext["feedbackToStrategy"],
  feedbackMemory: KOCContext["feedbackMemory"]
): void {
  if (typeof window === "undefined") return;
  try {
    // 只持久化策略相关字段，不存 demoMode / observedMetrics / demoNotice 等固定字段
    const memToPersist = {
      _schemaVersion: CURRENT_SCHEMA_VERSION,
      summary: feedbackMemory.summary,
      userReactionInsights: feedbackMemory.userReactionInsights,
      nextTopicHints: feedbackMemory.nextTopicHints,
      contentStyleAdjustments: feedbackMemory.contentStyleAdjustments,
      riskWarnings: feedbackMemory.riskWarnings,
      growthDataAnalysis: feedbackMemory.growthDataAnalysis,
    };
    localStorage.setItem(STORAGE_KEY_FEEDBACK_TO_STRATEGY, JSON.stringify({ _schemaVersion: CURRENT_SCHEMA_VERSION, ...(feedbackToStrategy ?? {}) }));
    localStorage.setItem(STORAGE_KEY_FEEDBACK_MEMORY, JSON.stringify(memToPersist));
  } catch {
    // localStorage 不可写 → 静默降级
  }
}

/** 清空策略记忆并设置清空标记（用户主动操作） */
export function clearStrategyMemoryAndFlag(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_CLEARED, "true");
    localStorage.removeItem(STORAGE_KEY_FEEDBACK_TO_STRATEGY);
    localStorage.removeItem(STORAGE_KEY_FEEDBACK_MEMORY);
  } catch {
    // 静默降级
  }
}

/** 移除清空标记（Step 7 写回新记忆 / 重新载入案例时调用） */
export function clearStrategyMemoryFlag(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY_CLEARED);
  } catch {
    // 静默降级
  }
}

/** 从 localStorage 读取持久化的策略记忆，无持久化数据时返回 null */
export function loadPersistedStrategyMemory(): {
  feedbackToStrategy: FeedbackToStrategyMemory;
  feedbackMemory: Partial<KOCContext["feedbackMemory"]>;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const ftsStr = localStorage.getItem(STORAGE_KEY_FEEDBACK_TO_STRATEGY);
    const fmStr = localStorage.getItem(STORAGE_KEY_FEEDBACK_MEMORY);
    if (!ftsStr && !fmStr) return null;
    return {
      feedbackToStrategy: ftsStr ? (JSON.parse(ftsStr) as FeedbackToStrategyMemory) : {},
      feedbackMemory: fmStr ? JSON.parse(fmStr) : {},
    };
  } catch {
    return null;
  }
}

// ------ Content Items Persistence ------

/** 持久化 contentItems + activeContentId 到 localStorage */
export function persistContentItems(ctx: KOCContext): void {
  if (typeof window === "undefined") return;
  try {
    const payload = { schemaVersion: CURRENT_SCHEMA_VERSION, data: ctx.contentItems ?? [] };
    localStorage.setItem(STORAGE_KEY_CONTENT_ITEMS, JSON.stringify(payload));
    localStorage.setItem(STORAGE_KEY_ACTIVE_CONTENT_ID, ctx.activeContentId ?? "");
  } catch { /* silent */ }
}

/** 从 localStorage 加载 contentItems，无数据返回 null */
export function loadPersistedContentItems(): { items: KOCContext["contentItems"]; activeId: string | null } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CONTENT_ITEMS);
    const activeId = localStorage.getItem(STORAGE_KEY_ACTIVE_CONTENT_ID);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // schemaVersion wrapper or legacy array
    const items = Array.isArray(parsed) ? parsed : parsed?.data;
    if (!Array.isArray(items) || items.length === 0) return null;
    const validId = items.some((c: { id: string }) => c.id === activeId) ? activeId : items[0]?.id;
    return { items, activeId: validId || null };
  } catch {
    return null;
  }
}

/** 清空 contentItems localStorage */
export function clearContentItemsStorage(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY_CONTENT_ITEMS);
    localStorage.removeItem(STORAGE_KEY_ACTIVE_CONTENT_ID);
  } catch { /* silent */ }
}

// ------ 初始上下文 ------

/** 创建一个空的 KOCContext（用于自由输入模式的前置初始化） */
export function createInitialContext(): KOCContext {
  return {
    creatorProfile: {
      role: "",
      targetAudience: "",
      businessGoal: "",
      accountIntro: "",
    },
    positioning: {
      professionalTrack: "",
      persona: "",
      differentiation: "",
      contentPillars: [],
      primarySocialCurrency: "",
    },
    contentTask: {
      selectedTopic: "",
      topicType: "",
      contentGoal: "",
      preferredAngle: "infoGap",
      riskBoundary: [],
      topicSuggestions: [],
    },
    styleConstraints: {
      tone: [],
      avoid: [],
      oralNaturalnessRequired: true,
    },
    generatedContent: {},
    publishPlan: {},
    interactionPlan: {
      highFrequencyQuestions: [],
      replyTemplates: [],
      commentAvoidance: [],
    },
    feedbackMemory: {
      observedMetrics: null,
      futureMetrics: [],
      attributionExamples: [],
      attributionNote: "",
      nextStrategyHint: "",
    },
    feedbackToStrategy: {},
    revisionMemory: {
      history: [],
    },
    moduleInputCache: {},
    guardrail: {
      riskFlags: [],
      safeRewriteSuggestions: [],
    },
    // P2-1: 默认内容项目
    contentItems: [{
      id: "content-default",
      title: "未命名内容",
      status: "draft" as const,
      topicInput: {},
      selectedTopic: null,
      draftInput: {},
      baseDraft: "",
      rewrittenVersions: [],
      selectedVersionId: null,
      scriptBlueprint: null,
      publishPlan: {},
      interactionPlan: { highFrequencyQuestions: [], replyTemplates: [], commentAvoidance: [] },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }],
    activeContentId: "content-default",
  };
}

// ------ MockCase → KOCContext（测试 fixture） ------

/** 从预设案例数据生成完整 KOCContext（仅供测试，不用于默认初始化） */
export function createContextFromMockCase(mockCase: MockCase): KOCContext {
  // --- 策略记忆持久化恢复 ---
  // 优先级：清空标记 > 持久化数据 > Mock 默认数据
  const cleared = isStrategyMemoryCleared();
  let feedbackToStrategy: FeedbackToStrategyMemory = {};
  let strategyFeedbackMemory: Partial<KOCContext["feedbackMemory"]> = {};

  if (cleared) {
    // 用户已主动清空 → 空记忆
    feedbackToStrategy = {};
    strategyFeedbackMemory = {};
  } else {
    const persisted = loadPersistedStrategyMemory();
    if (persisted) {
      // 有持久化数据 → 恢复（可能是用户删除单条后的状态，或 Step 7 写回的新记忆）
      feedbackToStrategy = persisted.feedbackToStrategy ?? {};
      strategyFeedbackMemory = persisted.feedbackMemory ?? {};
    } else {
      // 无持久化数据且未清空 → 使用 Mock 默认值
      strategyFeedbackMemory = {
        summary: undefined,
        userReactionInsights: [],
        nextTopicHints: [],
        contentStyleAdjustments: [],
        riskWarnings: [],
        growthDataAnalysis: mockCase.growthFeedback.growthDataAnalysis,
      };
    }
  }

  return {
    creatorProfile: {
      role: mockCase.role,
      targetAudience: mockCase.positioning.targetAudience,
      businessGoal: mockCase.accountGoal,
      accountIntro: mockCase.profileInput,
      accountLink: mockCase.accountLink,
    },

    positioning: {
      professionalTrack: mockCase.positioning.professionalTrack,
      persona: mockCase.positioning.persona,
      differentiation: mockCase.positioning.differentiation,
      contentPillars: mockCase.positioning.contentPillars,
      primarySocialCurrency: mockCase.positioning.socialCurrency.primary,
      secondarySocialCurrency: mockCase.positioning.socialCurrency.secondary,
      recommendedTone: mockCase.positioning.recommendedTone,
      positioningRisks: mockCase.positioning.positioningRisks,
    },

    contentTask: {
      // Demo 预设仅提供 topicSuggestions 数据源，不提前选中任何选题
      selectedTopic: "",
      selectedTopicId: undefined,
      topicType: mockCase.topics[0]?.type ?? "",
      contentGoal: mockCase.topics[0]?.goal ?? "",
      preferredAngle: mockCase.preferredAngle,
      originalDraft: mockCase.originalDraft,
      riskBoundary: mockCase.riskBoundary,
      topicSuggestions: mockCase.topics as TopicSuggestion[],
    },

    styleConstraints: {
      tone: mockCase.styleConstraints.tone,
      avoid: mockCase.styleConstraints.avoid,
      oralNaturalnessRequired: mockCase.styleConstraints.oralNaturalnessRequired,
    },

    generatedContent: {
      beforeDiagnostics: mockCase.beforeDiagnostics,
      rewrittenVersions: mockCase.rewrittenVersions,
      scriptBlueprint: mockCase.scriptBlueprint,
    },

    publishPlan: {
      publishWindow: mockCase.publishStrategy.publishWindow,
      titleSuggestion: mockCase.publishStrategy.titleSuggestion,
      privateDomainSuggestion: mockCase.publishStrategy.privateDomainCopy,
      seedComment: mockCase.publishStrategy.seedComment,
      interactionPrompt: mockCase.publishStrategy.interactionPrompt,
    },

    interactionPlan: mockCase.interactionPlan,

    feedbackMemory: {
      observedMetrics: null,
      futureMetrics: mockCase.growthFeedback.futureMetrics,
      attributionExamples: mockCase.growthFeedback.attributionExamples,
      attributionNote: "当前为模拟数据，非真实内容表现预测",
      nextStrategyHint: mockCase.growthFeedback.nextSuggestion,
      adConversionPotential: mockCase.growthFeedback.adConversionPotential,
      performanceMetrics: mockCase.growthFeedback.performanceMetrics,
      // 策略记忆字段：优先从持久化恢复，否则空（growthDataAnalysis 已在上面处理）
      summary: strategyFeedbackMemory.summary,
      userReactionInsights: strategyFeedbackMemory.userReactionInsights ?? [],
      nextTopicHints: strategyFeedbackMemory.nextTopicHints ?? [],
      contentStyleAdjustments: strategyFeedbackMemory.contentStyleAdjustments ?? [],
      riskWarnings: strategyFeedbackMemory.riskWarnings ?? [],
      growthDataAnalysis: strategyFeedbackMemory.growthDataAnalysis,
    },
    feedbackToStrategy,

    revisionMemory: {
      history: [],
    },

    moduleInputCache: {},

    guardrail: mockCase.guardrail
      ? {
          riskFlags: [
            {
              id: `guardrail-mock-1`,
              path: mockCase.guardrail.path,
              triggerText: mockCase.guardrail.triggerText,
              suggestion: mockCase.guardrail.suggestion,
              reason: mockCase.guardrail.reason,
            },
          ],
          safeRewriteSuggestions: [mockCase.guardrail.suggestion],
        }
      : {
          riskFlags: [],
          safeRewriteSuggestions: [],
        },
  };
}

// ------ 案例切换 ------

/**
 * 切换案例时重置上下文，确保不保留上一个案例的挥发状态。
 *
 * 重置字段：
 * - selectedVersionId
 * - feedbackMemory
 * - publishPlan
 * - interactionPlan
 * - guardrail
 * - generatedContent
 */
/**
 * 切换 / 重置案例时调用。
 * 用户主动重置 → 清除清空标记 + 重新注入策略记忆 + 持久化。
 */
export function resetContext(mockCase: MockCase): KOCContext {
  // 保留用户清空标记，防止切换案例后 mock 数据意外复活
  const cleared = isStrategyMemoryCleared();

  const fresh = createContextFromMockCase(mockCase);

  // 显式确保挥发字段不残留
  fresh.generatedContent.selectedVersionId = undefined;
  fresh.publishPlan = {
    publishWindow: mockCase.publishStrategy.publishWindow,
    titleSuggestion: mockCase.publishStrategy.titleSuggestion,
    privateDomainSuggestion: mockCase.publishStrategy.privateDomainCopy,
    seedComment: mockCase.publishStrategy.seedComment,
    interactionPrompt: mockCase.publishStrategy.interactionPrompt,
  };
  fresh.interactionPlan = mockCase.interactionPlan;
  // 重置时恢复完整 Demo 策略记忆
  fresh.feedbackMemory = {
    ...fresh.feedbackMemory,
    summary: undefined,
    userReactionInsights: [],
    nextTopicHints: [],
    contentStyleAdjustments: [],
    riskWarnings: [],
    growthDataAnalysis: mockCase.growthFeedback.growthDataAnalysis,
  };
  fresh.feedbackToStrategy = {};
  fresh.revisionMemory = { history: [] };
  fresh.guardrail = mockCase.guardrail
    ? {
        riskFlags: [
          {
            id: `guardrail-mock-1`,
            path: mockCase.guardrail.path,
            triggerText: mockCase.guardrail.triggerText,
            suggestion: mockCase.guardrail.suggestion,
            reason: mockCase.guardrail.reason,
          },
        ],
        safeRewriteSuggestions: [mockCase.guardrail.suggestion],
      }
    : { riskFlags: [], safeRewriteSuggestions: [] };

  // 持久化重置后的策略记忆
  persistStrategyMemory(fresh.feedbackToStrategy, fresh.feedbackMemory);

  return fresh;
}

// ------ 用户交互操作 ------

/** 用户选中一个改写版本 */
export function applySelectedVersion(
  context: KOCContext,
  versionId: string
): KOCContext {
  return {
    ...context,
    generatedContent: {
      ...context.generatedContent,
      selectedVersionId: versionId,
    },
  };
}

/**
 * 标记反馈闭环已应用。
 *
 * 触发场景：用户点击成长反馈卡的"根据反馈生成下一期选题策略"按钮后调用。
 */
export function applyFeedbackHint(context: KOCContext): KOCContext {
  return {
    ...context,
    feedbackMemory: {
      ...context.feedbackMemory,
      appliedStrategyHint: true,
    },
  };
}
