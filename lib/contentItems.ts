// ============================================================
// Content Items — 多内容模式兼容层 (Phase D P0/P1)
// 双向全字段同步 + 切换隔离 + 状态管理 + localStorage
// ============================================================

import type { KOCContext, ContentItem, ContentItemStatus, TopicSuggestion, ModuleRunStatus } from "@/types/koc";

// ====== Placeholder 检测 + 内容切入状态机 ======

/** Placeholder 文案列表 — 这些不算真实输入 */
const PLACEHOLDER_TEXTS = new Set([
  "今天想做什么内容？一句话描述你的想法…",
  "列出你的客户/受众最常问的 2-3 个问题…",
  "暂无已有素材",
  "未填写",
  "等待填写",
  "暂无",
  "暂未填写",
  "暂未生成",
  "暂未开放",
  "更真实案例型、更专业可信…",
]);

/** 判断值是否为 meaningful value（非 placeholder / 空值） */
export function isMeaningfulValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return trimmed !== "" && !PLACEHOLDER_TEXTS.has(trimmed);
  }
  // arrays: check if non-empty
  if (Array.isArray(val)) return val.length > 0 && val.some(isMeaningfulValue);
  // objects: check if has meaningful keys
  if (typeof val === "object") return Object.keys(val as object).length > 0;
  return true;
}

/** 判断是否为真实输入（非 placeholder / 空值） */
export function isRealTopicInput(input: unknown): boolean {
  if (input === undefined || input === null) return false;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (trimmed === "") return false;
    if (PLACEHOLDER_TEXTS.has(trimmed)) return false;
    return true;
  }
  return false;
}

/** 内容切入模块数据状态 — 单源真理，侧边栏和主区共用 */
export type TopicDataStatus = "等待输入" | "待拆解" | "拆解中" | "待确认" | "已完成";

/** 从 context 数据推导内容切入状态 */
export function deriveTopicStatus(ctx: KOCContext, isRunning?: boolean): TopicDataStatus {
  if (isRunning) return "拆解中";

  const hasExplicitSelection = !!(ctx.contentTask.selectedTopicId);
  const hasTopicSuggestions = (ctx.contentTask.topicSuggestions?.length ?? 0) > 0;
  const hasRealInput = isRealTopicInput(ctx.contentTask.selectedTopic);

  if (hasExplicitSelection) return "已完成";
  if (hasTopicSuggestions) return "待确认";
  if (hasRealInput) return "待拆解";
  return "等待输入";
}

/** 将 TopicDataStatus 映射为 ModuleRunStatus（供 ModuleCard / AgentWorkStatusPanel 使用） */
export function topicStatusToModuleRunStatus(status: TopicDataStatus): ModuleRunStatus {
  switch (status) {
    case "拆解中": return "running";
    case "待确认": return "waitingForUser";
    case "已完成": return "done";
    case "待拆解": return "ready";
    case "等待输入": return "ready";
  }
}

// ====== 显示标签 ======

/** 内容状态 → 中文标签（8态数据驱动） */
export const CONTENT_STATUS_LABEL: Record<ContentItemStatus, string> = {
  draft: "草稿",
  pendingTopic: "待切入",
  awaitingConfirm: "待确认",
  rewriting: "成稿中",
  awaitingProduction: "待生产",
  awaitingPublish: "待发布策略",
  ready: "已就绪",
  reviewed: "已复盘",
};

/** 内容形式 → 中文标签 */
export function contentFormatLabel(fmt?: "shortVideo" | "imageText"): string {
  if (fmt === "shortVideo") return "短视频";
  if (fmt === "imageText") return "图文";
  return "未确定";
}

/** 获取当前活跃的 ContentItem */
export function getActiveContent(ctx: KOCContext): ContentItem | null {
  if (!ctx.activeContentId || !ctx.contentItems) return null;
  return ctx.contentItems.find((c) => c.id === ctx.activeContentId) ?? null;
}

/** 创建新 ContentItem 并设为活跃 — 空项目，不带任何示例结果 */
export function createContentItem(ctx: KOCContext, title: string): KOCContext {
  const now = new Date().toISOString();
  const id = `content-${Date.now()}`;
  const item: ContentItem = {
    id, title, status: "draft",
    topicInput: {}, topicRecommendations: [], selectedTopic: null,
    draftInput: {}, baseDraft: "", beforeDiagnostics: [], rewrittenVersions: [], rewriteDiffs: [], selectedVersionId: null,
    scriptBlueprint: null,
    publishPlan: {},
    interactionPlan: { highFrequencyQuestions: [], replyTemplates: [], commentAvoidance: [] },
    createdAt: now, updatedAt: now,
  };
  return { ...ctx, contentItems: [...(ctx.contentItems ?? []), item], activeContentId: id };
}

// ====== Build next ContentItem from global fields ======

function buildNextItem(active: ContentItem, ctx: KOCContext): ContentItem {
  return {
    ...active,
    topicInput: { ...active.topicInput },
    topicRecommendations: (ctx.contentTask.topicSuggestions?.length
      ? ctx.contentTask.topicSuggestions : active.topicRecommendations) ?? [],
    selectedTopic: ctx.contentTask.selectedTopic
      ? ({ title: ctx.contentTask.selectedTopic, type: ctx.contentTask.topicType, goal: ctx.contentTask.contentGoal } as TopicSuggestion)
      : active.selectedTopic,
    draftInput: { ...active.draftInput },
    baseDraft: ctx.generatedContent.baseDraft ?? active.baseDraft,
    beforeDiagnostics: ctx.generatedContent.beforeDiagnostics ?? active.beforeDiagnostics,
    rewrittenVersions: ctx.generatedContent.rewrittenVersions ?? active.rewrittenVersions,
    rewriteDiffs: ctx.generatedContent.rewriteDiffs ?? active.rewriteDiffs,
    selectedVersionId: ctx.generatedContent.selectedVersionId ?? active.selectedVersionId,
    scriptBlueprint: ctx.generatedContent.scriptBlueprint ?? active.scriptBlueprint,
    contentFormat: ctx.activeContentFormat ?? active.contentFormat,
    publishPlan: { ...ctx.publishPlan },
    interactionPlan: { ...ctx.interactionPlan },
    updatedAt: new Date().toISOString(),
  };
}

/** 从当前全局字段同步到 activeContentItem */
export function syncGlobalToActiveContent(ctx: KOCContext): KOCContext {
  const active = getActiveContent(ctx);
  if (!active) return ctx;

  const updated = buildNextItem(active, ctx);
  updated.status = deriveContentStatus(updated);

  return {
    ...ctx,
    contentItems: (ctx.contentItems ?? []).map((c) => c.id === active.id ? updated : c),
  };
}

/** 从 activeContentItem 恢复到全局字段 */
export function restoreActiveContentToGlobal(ctx: KOCContext): KOCContext {
  const active = getActiveContent(ctx);
  if (!active) return ctx;

  return {
    ...ctx,
    contentTask: {
      ...ctx.contentTask,
      selectedTopic: active.selectedTopic?.title ?? ctx.contentTask.selectedTopic,
      topicType: (active.selectedTopic as TopicSuggestion)?.type ?? ctx.contentTask.topicType,
      contentGoal: (active.selectedTopic as TopicSuggestion)?.goal as string | undefined ?? ctx.contentTask.contentGoal,
      topicSuggestions: active.topicRecommendations ?? ctx.contentTask.topicSuggestions,
    },
    generatedContent: {
      ...ctx.generatedContent,
      baseDraft: active.baseDraft ?? ctx.generatedContent.baseDraft,
      beforeDiagnostics: active.beforeDiagnostics ?? ctx.generatedContent.beforeDiagnostics,
      rewrittenVersions: active.rewrittenVersions,
      rewriteDiffs: active.rewriteDiffs ?? ctx.generatedContent.rewriteDiffs,
      selectedVersionId: active.selectedVersionId ?? undefined,
      scriptBlueprint: active.scriptBlueprint ?? undefined,
    },
    publishPlan: { ...active.publishPlan },
    interactionPlan: { ...active.interactionPlan },
    activeContentFormat: active.contentFormat ?? ctx.activeContentFormat,
  } as KOCContext;
}

/** 切换内容项目：保存当前 → 切换 → 恢复目标 */
export function switchActiveContent(ctx: KOCContext, nextContentId: string): KOCContext {
  if (!ctx.contentItems?.some((c) => c.id === nextContentId)) return ctx;
  const saved = syncGlobalToActiveContent(ctx);
  const switched = { ...saved, activeContentId: nextContentId };
  return restoreActiveContentToGlobal(switched);
}

/** 自动推导内容状态 — 8态数据驱动（Section 5 规则） */
export function deriveContentStatus(item: ContentItem): ContentItemStatus {
  // 已复盘：有 feedbackRecord
  if (item.feedbackRecord?.summary) return "reviewed";

  // 已就绪：有 publishPlan 或 interactionPlan 真实数据
  const hasPublishPlan = !!(item.publishPlan?.publishWindow)
    || !!(item.publishPlan?.titleSuggestion)
    || !!(item.publishPlan?.seedComment);
  const hasInteractionPlan = (item.interactionPlan?.highFrequencyQuestions?.length ?? 0) > 0
    || (item.interactionPlan?.replyTemplates?.length ?? 0) > 0;
  if (hasPublishPlan || hasInteractionPlan) return "ready";

  // 待发布策略：有 scriptBlueprint，但无 publishPlan/interactionPlan
  if (!!item.scriptBlueprint?.hook && (item.scriptBlueprint?.points?.length ?? 0) > 0) {
    return "awaitingPublish";
  }

  // 待生产：有 rewrittenVersions，无 scriptBlueprint
  const hasRewrites = (item.rewrittenVersions?.length ?? 0) > 0;
  if (hasRewrites) return "awaitingProduction";

  // 成稿中：有 selectedTopic，无 rewrittenVersions
  const hasSelectedTopic = !!item.selectedTopic?.title;
  const hasBaseDraft = item.baseDraft && item.baseDraft.trim().length > 0;
  if (hasSelectedTopic || hasBaseDraft) return "rewriting";

  // 待确认：有 topicRecommendations，无 selectedTopic
  const hasTopicRecs = (item.topicRecommendations?.length ?? 0) > 0;
  if (hasTopicRecs) return "awaitingConfirm";

  // 待切入：有真实灵感/选题输入
  const hasRealInput = isRealTopicInput(item.selectedTopic?.title)
    || isRealTopicInput((item.topicInput as Record<string, unknown>)?.灵感原点);
  if (hasRealInput) return "pendingTopic";

  // 默认：草稿
  return "draft";
}

/** 便捷封装 */
export function withContentSync(ctx: KOCContext, updater: (prev: KOCContext) => KOCContext): KOCContext {
  const next = updater(ctx);
  if (!next.activeContentId) return next;
  return syncGlobalToActiveContent(next);
}

/** 更新内容标题 */
export function updateContentTitle(ctx: KOCContext, contentId: string, title: string): KOCContext {
  return {
    ...ctx,
    contentItems: (ctx.contentItems ?? []).map((c) =>
      c.id === contentId ? { ...c, title, updatedAt: new Date().toISOString() } : c
    ),
  };
}

/** 为当前 activeContentItem 写入 feedbackRecord（复盘结果绑定） */
export function writeFeedbackRecord(ctx: KOCContext, record: NonNullable<ContentItem["feedbackRecord"]>): KOCContext {
  const active = getActiveContent(ctx);
  if (!active) return ctx;
  return {
    ...ctx,
    contentItems: (ctx.contentItems ?? []).map((c) =>
      c.id === active.id ? { ...c, feedbackRecord: { ...c.feedbackRecord, ...record, updatedAt: new Date().toISOString() }, status: "reviewed", updatedAt: new Date().toISOString() } : c
    ),
  };
}
