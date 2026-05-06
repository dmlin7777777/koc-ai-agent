// ============================================================
// getRevisionMemoryForModule — 按模块过滤修订记忆
// 用于 UI 展示，确保 Step 3/4/5 各自只看到自己的 revision memory
// ============================================================

import type { KOCContext, RevisionMemoryItem } from "@/types/koc";

export type RevisionTargetModule =
  | "topicRecommendation"
  | "creativeTransformation"
  | "scriptBlueprint";

export type ModuleRevisionMemory = {
  /** 当前模块的修订历史（按时间正序，最新在末尾） */
  history: RevisionMemoryItem[];
  /** 当前模块最近一次用户反馈文本 */
  lastUserFeedback: string | null;
  /** 是否有当前模块的记忆 */
  hasMemory: boolean;
  /** 用于 UI 展示的模块偏好总结文本（从 history 中提取，非全局 summary） */
  displayText: string | null;
};

const MODULE_LABELS: Record<RevisionTargetModule, string> = {
  topicRecommendation: "今日选题",
  creativeTransformation: "内容成稿",
  scriptBlueprint: "内容生产卡",
};

/**
 * 从全局 revisionMemory 中提取当前模块相关的记忆。
 *
 * 过滤规则：
 * - 只包含 targetModule 匹配的 history 条目
 * - displayText 从 history 的 userFeedback 生成，不使用全局 summary
 * - 无匹配记忆时返回空的 hasMemory=false
 */
export function getRevisionMemoryForModule(
  context: KOCContext | null,
  targetModule: RevisionTargetModule
): ModuleRevisionMemory {
  const empty: ModuleRevisionMemory = {
    history: [],
    lastUserFeedback: null,
    hasMemory: false,
    displayText: null,
  };

  if (!context?.revisionMemory) return empty;

  const { history } = context.revisionMemory;
  if (!history || history.length === 0) return empty;

  const moduleHistory = history.filter(
    (h) => h.targetModule === targetModule
  );
  if (moduleHistory.length === 0) return empty;

  // 按时间排序（最新在末尾）
  const sorted = [...moduleHistory].sort(
    (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );

  const lastItem = sorted[sorted.length - 1];

  // 从模块历史生成展示文本：每条反馈一行
  const moduleLabel = MODULE_LABELS[targetModule];
  const lines = sorted.map(
    (item) =>
      `- [${moduleLabel}] ${item.userFeedback}`
  );

  // 去重：按 userFeedback 内容
  const seen = new Set<string>();
  const uniqueLines = lines.filter((line) => {
    if (seen.has(line)) return false;
    seen.add(line);
    return true;
  });

  const displayText =
    uniqueLines.length > 0 ? uniqueLines.join("\n") : null;

  return {
    history: sorted,
    lastUserFeedback: lastItem?.userFeedback ?? null,
    hasMemory: true,
    displayText,
  };
}
