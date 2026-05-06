// ============================================================
// Phase 12C-light + 12A-2A + 12A-2B: Memory Retrieval Helpers
//
// selectTopicMemoryForPrompt     → Step 3 Topic Recommender
// selectPositioningMemoryForPrompt → Step 2 Positioning Strategy
//
// 后续 Step 1/4 可复用 selectProfileMemory / selectRewriteMemory 等。
// ============================================================

import type { KOCContext } from "@/types/koc";
import type { StrategyMemoryItem } from "@/types/koc";
import { mapLegacyMemoryToV2 } from "./types";

export type RelevantTopicMemory = {
  topicMemory: string[];
  nextTopicHints: string[];
  topicStrategyHints: string[];
  userReactionInsights: string[];
  memoryMeta?: {
    accountId?: string;
    topicId?: string;
    contentCycleId?: string;
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

/** Phase 12A-2B: 定位相关记忆 */
export type RelevantPositioningMemory = {
  positioningMemory: string[];
  positioningUpdateHints: string[];
  contentStyleAdjustments: string[];
  userReactionInsights: string[];
  memoryMeta?: {
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

/** 最大注入条数 */
const MAX_ITEMS = 5;

/** Phase 12A-2B/2C/2D: 各模块 memory 每类最多条数 */
const MAX_MEMORY_ITEMS = 3;

/**
 * 为 Step 3 Topic Recommender 筛选和主题相关的 memory。
 *
 * 选择规则：
 * 1. topicMemory（最多 5 条）
 * 2. feedbackMemory.nextTopicHints（最多 5 条）
 * 3. growthDataAnalysis.topicStrategyHints（最多 5 条）
 * 4. feedbackMemory.userReactionInsights（最多 5 条）
 * 5. 不注入 profileMemory / positioningMemory / rewriteMemory
 * 6. 
 * 7. 如果 memory 为空，返回空数组
 */
export function selectTopicMemoryForPrompt(context: KOCContext): RelevantTopicMemory {
  const strategy = context.feedbackToStrategy;
  const feedback = context.feedbackMemory;

  // P1-7: v2 enrichment — fallback when v1 arrays are empty
  const v2Items = feedback.growthDataAnalysis?.topicStrategyHints?.length
    ? [] : selectRelevantMemoryForSkill(context, SKILL_MEMORY_CONFIGS.contentTopic).map((i) => i.content);

  return {
    topicMemory: [...(strategy?.topicMemory ?? []), ...v2Items].slice(0, MAX_ITEMS),
    nextTopicHints: (feedback.nextTopicHints ?? []).slice(0, MAX_ITEMS),
    topicStrategyHints: (feedback.growthDataAnalysis?.topicStrategyHints ?? []).slice(0, MAX_ITEMS),
    userReactionInsights: (feedback.userReactionInsights ?? []).slice(0, MAX_ITEMS),
    memoryMeta: strategy?.memoryMeta
      ? {
          source: strategy.memoryMeta.source,
          scope: strategy.memoryMeta.scope,
          confidence: strategy.memoryMeta.confidence,
          updatedAt: strategy.memoryMeta.updatedAt,
        }
      : undefined,
  };
}

/** 检查是否有任何 topic 相关 memory */
export function hasTopicMemory(context: KOCContext): boolean {
  const m = selectTopicMemoryForPrompt(context);
  return (
    m.topicMemory.length > 0 ||
    m.nextTopicHints.length > 0 ||
    m.topicStrategyHints.length > 0 ||
    m.userReactionInsights.length > 0
  );
}

// ====== Phase 12A-2B: Positioning Memory ======

/**
 * 为 Step 2 Positioning Strategy 筛选定位相关 memory。
 *
 * 选择规则：
 * 1. positioningMemory（最多 3 条）
 * 2. growthDataAnalysis.positioningUpdateHints（最多 3 条）
 * 3. feedbackMemory.contentStyleAdjustments（最多 3 条）
 * 4. feedbackMemory.userReactionInsights（最多 3 条）
 * 5. 不注入 topicMemory / rewriteMemory / profileMemory
 * 6. 不直接注入全量 revisionMemory.summary
 * 7. 
 */
export function selectPositioningMemoryForPrompt(
  context: KOCContext
): RelevantPositioningMemory {
  const strategy = context.feedbackToStrategy;
  const feedback = context.feedbackMemory;

  return {
    positioningMemory: (strategy?.positioningMemory ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    positioningUpdateHints: (
      feedback.growthDataAnalysis?.positioningUpdateHints ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    contentStyleAdjustments: (feedback.contentStyleAdjustments ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    userReactionInsights: (feedback.userReactionInsights ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    memoryMeta: strategy?.memoryMeta
      ? {
          source: strategy.memoryMeta.source,
          scope: strategy.memoryMeta.scope,
          confidence: strategy.memoryMeta.confidence,
          updatedAt: strategy.memoryMeta.updatedAt,
        }
      : undefined,
  };
}

/** 检查是否有任何 positioning 相关 memory */
export function hasPositioningMemory(context: KOCContext): boolean {
  const m = selectPositioningMemoryForPrompt(context);
  return (
    m.positioningMemory.length > 0 ||
    m.positioningUpdateHints.length > 0 ||
    m.contentStyleAdjustments.length > 0 ||
    m.userReactionInsights.length > 0
  );
}

// ====== Phase 12A-2D: Script Execution Memory (Step 5) ======

export type RelevantScriptMemory = {
  contentStyleRecommendations: string[];
  nextExperimentSuggestions: string[];
  audienceReactionInsights: string[];
  riskWarnings: string[];
  memoryMeta?: {
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

/**
 * 为 Step 5 Script Blueprint 筛选 script / execution 相关 memory。
 */
export function selectScriptMemoryForPrompt(
  context: KOCContext
): RelevantScriptMemory {
  const feedback = context.feedbackMemory;
  const strategy = context.feedbackToStrategy;

  return {
    contentStyleRecommendations: (
      feedback.growthDataAnalysis?.contentStyleRecommendations ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    nextExperimentSuggestions: (
      feedback.growthDataAnalysis?.nextExperimentSuggestions ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    audienceReactionInsights: (
      feedback.growthDataAnalysis?.audienceReactionInsights ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    riskWarnings: (feedback.growthDataAnalysis?.riskWarnings ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    memoryMeta: strategy?.memoryMeta
      ? {
          source: strategy.memoryMeta.source,
          scope: strategy.memoryMeta.scope,
          confidence: strategy.memoryMeta.confidence,
          updatedAt: strategy.memoryMeta.updatedAt,
        }
      : undefined,
  };
}

export function hasScriptMemory(context: KOCContext): boolean {
  const m = selectScriptMemoryForPrompt(context);
  return (
    m.contentStyleRecommendations.length > 0 ||
    m.nextExperimentSuggestions.length > 0 ||
    m.audienceReactionInsights.length > 0 ||
    m.riskWarnings.length > 0
  );
}

// ====== Phase 12A-2D: Publish/Interaction Memory (Step 6) ======

export type RelevantPublishMemory = {
  audienceReactionInsights: string[];
  topicOpportunities: string[];
  nextExperimentSuggestions: string[];
  riskWarnings: string[];
  commentKeywords: string[];
  memoryMeta?: {
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

/**
 * 为 Step 6 Publish / Interaction 筛选发布互动相关 memory。
 */
export function selectPublishMemoryForPrompt(
  context: KOCContext
): RelevantPublishMemory {
  const feedback = context.feedbackMemory;
  const strategy = context.feedbackToStrategy;
  const metrics = feedback.performanceMetrics;

  return {
    audienceReactionInsights: (
      feedback.growthDataAnalysis?.audienceReactionInsights ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    topicOpportunities: (
      feedback.growthDataAnalysis?.topicOpportunities ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    nextExperimentSuggestions: (
      feedback.growthDataAnalysis?.nextExperimentSuggestions ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    riskWarnings: (feedback.growthDataAnalysis?.riskWarnings ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    commentKeywords: (metrics?.commentKeywords ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    memoryMeta: strategy?.memoryMeta
      ? {
          source: strategy.memoryMeta.source,
          scope: strategy.memoryMeta.scope,
          confidence: strategy.memoryMeta.confidence,
          updatedAt: strategy.memoryMeta.updatedAt,
        }
      : undefined,
  };
}

export function hasPublishMemory(context: KOCContext): boolean {
  const m = selectPublishMemoryForPrompt(context);
  return (
    m.audienceReactionInsights.length > 0 ||
    m.topicOpportunities.length > 0 ||
    m.nextExperimentSuggestions.length > 0 ||
    m.riskWarnings.length > 0 ||
    m.commentKeywords.length > 0
  );
}

// ====== Phase 12A-2C: Rewrite Memory (Step 4) ======

export type RelevantRewriteMemory = {
  rewriteMemory: string[];
  rewriteStyleHints: string[];
  contentStyleRecommendations: string[];
  riskWarnings: string[];
  memoryMeta?: {
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

/**
 * 为 Step 4 Creative Transformation 筛选表达风格相关 memory。
 */
export function selectRewriteMemoryForPrompt(
  context: KOCContext
): RelevantRewriteMemory {
  const strategy = context.feedbackToStrategy;
  const feedback = context.feedbackMemory;

  return {
    rewriteMemory: (strategy?.rewriteMemory ?? []).slice(0, MAX_MEMORY_ITEMS),
    rewriteStyleHints: (
      feedback.growthDataAnalysis?.rewriteStyleHints ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    contentStyleRecommendations: (
      feedback.growthDataAnalysis?.contentStyleRecommendations ?? []
    ).slice(0, MAX_MEMORY_ITEMS),
    riskWarnings: (feedback.growthDataAnalysis?.riskWarnings ?? []).slice(
      0,
      MAX_MEMORY_ITEMS
    ),
    memoryMeta: strategy?.memoryMeta
      ? {
          source: strategy.memoryMeta.source,
          scope: strategy.memoryMeta.scope,
          confidence: strategy.memoryMeta.confidence,
          updatedAt: strategy.memoryMeta.updatedAt,
        }
      : undefined,
  };
}

export function hasRewriteMemory(context: KOCContext): boolean {
  const m = selectRewriteMemoryForPrompt(context);
  return (
    m.rewriteMemory.length > 0 ||
    m.rewriteStyleHints.length > 0 ||
    m.contentStyleRecommendations.length > 0 ||
    m.riskWarnings.length > 0
  );
}

// ====== B13: Step 1 账号画像 Memory Selectors ======

export type RelevantProfileMemory = {
  profileMemory: string[];
  nextActionHints: string[];
  memoryMeta?: {
    source?: "manual" | "ai" | "system";
    scope?: "account" | "topic" | "cycle" | "global";
    confidence?: "low" | "medium" | "high";
    updatedAt?: string;
  };
};

export function selectProfileMemoryForPrompt(context: KOCContext): RelevantProfileMemory {
  const strategy = context.feedbackToStrategy;
  const gda = context.feedbackMemory?.growthDataAnalysis;

  return {
    profileMemory: (strategy?.profileMemory ?? []).slice(0, 3),
    nextActionHints: (gda?.profileUpdateHints ?? []).slice(0, 3),
    memoryMeta: strategy?.memoryMeta ? {
      source: strategy.memoryMeta.source,
      scope: strategy.memoryMeta.scope,
      confidence: strategy.memoryMeta.confidence,
      updatedAt: strategy.memoryMeta.updatedAt,
    } : undefined,
  };
}

export function hasProfileMemory(context: KOCContext): boolean {
  const strategy = context.feedbackToStrategy;
  const gda = context.feedbackMemory?.growthDataAnalysis;
  return (
    (strategy?.profileMemory?.length ?? 0) > 0 ||
    (gda?.profileUpdateHints?.length ?? 0) > 0
  );
}

// ====== P1-7: Unified v2 Prompt Retrieval ======

export type SkillMemoryConfig = {
  /** 允许的 scope */
  scopes: ("account" | "content" | "historicalReview")[];
  /** 允许的 group */
  groups: string[];
  /** 最大返回条数 */
  limit?: number;
  /** 是否包含 candidate 状态 */
  includeCandidate?: boolean;
  /** 是否包含 fallback 来源 */
  includeFallback?: boolean;
  /** 内容过滤 key（content scope 必须） */
  contentId?: string;
};

const DEFAULT_LIMIT = 5;

/**
 * 统一 memory selector — 从 v2 适配器获取并过滤 StrategyMemoryItem[]
 * 所有现有 selectXxxMemoryForPrompt 可逐步迁移至此
 */
export function selectRelevantMemoryForSkill(
  context: KOCContext,
  config: SkillMemoryConfig,
  accountId = "default"
): StrategyMemoryItem[] {
  const allItems = mapLegacyMemoryToV2(context, accountId);
  const limit = config.limit ?? DEFAULT_LIMIT;

  return allItems
    .filter((item) => {
      // scope + group 过滤
      if (!config.scopes.includes(item.scope)) return false;
      if (!config.groups.includes(item.group)) return false;

      // status 过滤: deleted/rejected 不注入
      if (item.status === "deleted" || item.status === "rejected") return false;

      // candidate: 默认不注入
      if (item.status === "candidate" && !config.includeCandidate) return false;

      // fallback: 默认不注入
      if ((item.source === "fallback" || item.metadata?.fromFallback) && !config.includeFallback) return false;

      // content scope: 按 contentId 过滤
      if (item.scope === "content" && config.contentId && item.contentId && item.contentId !== config.contentId) return false;

      return true;
    })
    .slice(0, limit);
}

/** 预配置的模块级 memory config */
export const SKILL_MEMORY_CONFIGS: Record<string, SkillMemoryConfig> = {
  accountProfile: {
    scopes: ["account"], groups: ["profile", "riskBoundary", "stylePreference"], limit: 3,
  },
  accountPositioning: {
    scopes: ["account"], groups: ["profile", "positioning", "riskBoundary"], limit: 5,
  },
  contentTopic: {
    scopes: ["account", "content", "historicalReview"],
    groups: ["positioning", "topic", "review"], limit: 5,
  },
  contentDraft: {
    scopes: ["account", "content", "historicalReview"],
    groups: ["stylePreference", "riskBoundary", "topic", "draft", "review"], limit: 5,
  },
  contentProduction: {
    scopes: ["account", "content"],
    groups: ["stylePreference", "draft", "production"], limit: 3,
  },
  publishingInteraction: {
    scopes: ["content", "historicalReview"],
    groups: ["production", "publishing", "review"], limit: 3,
  },
  historicalReview: {
    scopes: ["account", "content", "historicalReview"],
    groups: ["review", "publishing", "production", "draft", "topic", "positioning", "profile"],
    limit: 10, includeCandidate: true, includeFallback: true,
  },
};
