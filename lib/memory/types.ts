// ============================================================
// Memory System v2 — 类型定义与兼容层
// Phase A: Type-only + Phase B P1 修复
// ============================================================

import type { KOCContext, StrategyMemoryItem, MemoryScope, MemoryGroup, MemorySource } from "@/types/koc";

// ====== V1 → V2 映射 helpers ======

/**
 * 将旧 feedbackToStrategy / feedbackMemory / revisionMemory
 * 映射为统一的 StrategyMemoryItem[]
 */
export function mapLegacyMemoryToV2(
  ctx: KOCContext | null,
  accountId = "default",
  contentId?: string | null,
  reviewId?: string | null,
): StrategyMemoryItem[] {
  if (!ctx) return [];
  const now = new Date().toISOString();
  const results: StrategyMemoryItem[] = [];
  let globalIndex = 0;
  const fts = ctx.feedbackToStrategy;
  const meta = fts?.memoryMeta;
  const fm = ctx.feedbackMemory;
  const rm = ctx.revisionMemory;

  const pushGroup = (
    items: string[] | undefined,
    group: MemoryGroup,
    scope: MemoryScope,
    sourceModule: StrategyMemoryItem["sourceModule"],
    title: string,
    overrides?: Partial<StrategyMemoryItem>
  ) => {
    items?.forEach((text) => {
      if (!text?.trim()) return;
      const idx = globalIndex++;
      results.push({
        id: `v2-${group}-${idx}`,
        accountId,
        contentId: scope === "content" ? (contentId ?? undefined) : undefined,
        reviewId: scope === "historicalReview" ? (reviewId ?? undefined) : undefined,
        scope,
        group,
        title: `${title} #${idx + 1}`,
        content: text,
        sourceModule,
        targetModules: [],
        source: (meta?.source === "system" ? "fallback"
          : meta?.source === "manual" ? "userInput"
          : meta?.source as MemorySource) ?? "aiGenerated",
        status: "active",
        confidence: meta?.confidence ?? "medium",
        createdAt: meta?.updatedAt ?? now,
        updatedAt: now,
        metadata: {
          originalId: `fts-${group}-${idx}`,
          fromSampleInput: meta?.source === "manual" ? true : false,
          fromFallback: meta?.source === "system" ? true : false,
        },
        ...overrides,
      });
    });
  };

  // fts core memory (active)
  pushGroup(fts?.profileMemory, "profile", "account", "accountProfile", "画像记忆");
  pushGroup(fts?.positioningMemory, "positioning", "account", "accountPositioning", "定位记忆");
  pushGroup(fts?.topicMemory, "topic", "content", "contentTopic", "选题记忆");
  pushGroup(fts?.rewriteMemory, "draft", "content", "contentDraft", "表达记忆");

  // B2: feedbackMemory fields
  if (fm) {
    if (fm.summary) pushGroup([fm.summary], "review", "historicalReview", "historicalReview", "复盘摘要");
    pushGroup(fm.userReactionInsights, "review", "historicalReview", "historicalReview", "用户反应洞察");
    pushGroup(fm.nextTopicHints, "topic", "content", "historicalReview", "下期选题提示");
    pushGroup(fm.contentStyleAdjustments, "stylePreference", "content", "contentDraft", "风格调整");
    pushGroup(fm.riskWarnings, "riskBoundary", "account", "contentDraft", "风险提醒");
  }

  // B2: revisionMemory
  if (rm) {
    rm.history.forEach((rev, i) => {
      if (!rev.userFeedback?.trim()) return;
      const groupMap: Record<string, MemoryGroup> = {
        topicRecommendation: "topic",
        creativeTransformation: "draft",
        scriptBlueprint: "production",
        accountProfile: "profile",
        positioningStrategy: "positioning",
      };
      results.push({
        id: `v2-revision-${i}`,
        accountId,
        contentId: contentId ?? undefined,
        reviewId: reviewId ?? undefined,
        scope: "content",
        group: groupMap[rev.targetModule] ?? "draft",
        title: `用户修正 · ${rev.targetModule}`,
        content: rev.userFeedback,
        sourceModule: rev.targetModule === "topicRecommendation" ? "contentTopic"
          : rev.targetModule === "creativeTransformation" ? "contentDraft"
          : rev.targetModule === "scriptBlueprint" ? "contentProduction"
          : "accountProfile",
        targetModules: [],
        source: "userRevision",
        status: "active",
        confidence: "high",
        createdAt: rev.createdAt ?? now,
        updatedAt: now,
        metadata: { originalId: rev.id, userConfirmed: true },
      });
    });
    if (rm.summary) {
      pushGroup([rm.summary], "review", "historicalReview", "historicalReview", "用户偏好摘要");
    }
  }

  // B3: GDA 中的 strategy hints 映射为 candidate 状态
  const gda = fm?.growthDataAnalysis;
  if (gda) {
    pushGroup(gda.topicStrategyHints, "topic", "content", "contentTopic", "选题建议",
      { status: "candidate" });
    pushGroup(gda.rewriteStyleHints, "draft", "content", "contentDraft", "改写建议",
      { status: "candidate" });
    pushGroup(gda.positioningUpdateHints, "positioning", "account", "accountPositioning", "定位校准",
      { status: "candidate" });
    pushGroup(gda.contentStyleRecommendations, "stylePreference", "content", "contentDraft", "风格建议",
      { status: "candidate" });
  }

  return results;
}

/**
 * 从 V2 格式提取 prompt-ready 上下文
 */
export type V2PromptContext = {
  profileHints: string[];
  positioningHints: string[];
  topicHints: string[];
  rewriteHints: string[];
  scriptHints: string[];
  publishHints: string[];
};

export function extractV2PromptContext(items: StrategyMemoryItem[]): V2PromptContext {
  const ctx: V2PromptContext = {
    profileHints: [], positioningHints: [], topicHints: [],
    rewriteHints: [], scriptHints: [], publishHints: [],
  };
  for (const item of items) {
    if (item.status !== "active" && item.status !== "candidate") continue;
    switch (item.sourceModule) {
      case "accountProfile": ctx.profileHints.push(item.content); break;
      case "accountPositioning": ctx.positioningHints.push(item.content); break;
      case "contentTopic": ctx.topicHints.push(item.content); break;
      case "contentDraft": ctx.rewriteHints.push(item.content); break;
      case "contentProduction": ctx.scriptHints.push(item.content); break;
      case "publishingInteraction": ctx.publishHints.push(item.content); break;
    }
  }
  return ctx;
}
