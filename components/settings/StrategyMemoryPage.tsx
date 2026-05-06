"use client";

import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import type { KOCContext } from "@/types/koc";
import { clearStrategyMemoryAndFlag, persistStrategyMemory } from "@/lib/kocContext";
import { mapLegacyMemoryToV2 } from "@/lib/memory/types";

type StrategyMemoryPageProps = {
  context: KOCContext | null;
  onClose: () => void;
  onUpdateContext: (updater: (ctx: KOCContext) => KOCContext) => void;
};

type MemoryItem = {
  id: string;
  groupKey: string;
  content: string;
  title?: string;
  source: "AI生成" | "策略记忆" | "用户修正" | "成长复盘" | "AI生成·示例输入" | "LLM失败兜底" | "候选建议";
  updatedAt?: string;
  confidence?: "高" | "中" | "低";
  /** v2 字段：scope/status/contentId badge */
  _scope?: string;
  _status?: string;
  _contentId?: string;
  /** 用于定位和删除的原始路径 */
  _sourceKey: string;
  _sourceIndex: number;
};

type MemoryGroup = {
  key: string;
  label: string;
  category: string;
  scope: string;
  description: string;
  items: MemoryItem[];
};

/** ====== 聚合全部策略记忆来源 ====== */
function buildStrategyMemoryGroups(ctx: KOCContext): MemoryGroup[] {
  const s = ctx.feedbackToStrategy;
  const f = ctx.feedbackMemory;
  const rm = ctx.revisionMemory;
  const gda = f.growthDataAnalysis;
  const meta = s?.memoryMeta;

  const defaultSource = (): MemoryItem["source"] =>
    meta?.source === "manual" ? "策略记忆" : meta?.source === "ai" ? "AI生成" : "成长复盘";

  const defaultMeta = (): Pick<MemoryItem, "updatedAt" | "confidence"> => ({
    updatedAt: meta?.updatedAt,
    confidence: meta?.confidence === "high" ? "高" : meta?.confidence === "medium" ? "中" : meta?.confidence === "low" ? "低" : undefined,
  });

  // Map revisionMemory targetModule → group key
  const revisionModuleMap: Record<string, string> = {
    topicRecommendation: "topic",
    creativeTransformation: "rewrite",
    scriptBlueprint: "production",
    accountProfile: "profile",
    profileRefinement: "profile",
    positioningStrategy: "positioning",
    accountPositioning: "positioning",
  };

  // Revision history items
  const revisionItems: MemoryItem[] = (rm?.history ?? []).map((h, i) => ({
    id: h.id || `rev-${i}`,
    groupKey: revisionModuleMap[h.targetModule] || "rewrite",
    content: h.userFeedback,
    title: `用户修正 · ${h.targetModule}`,
    source: "用户修正" as const,
    updatedAt: h.createdAt,
    _sourceKey: "revision",
    _sourceIndex: i,
  }));

  // feedbackToStrategy items
  const ftsItems: MemoryItem[] = [
    ...(s?.profileMemory ?? []).map((t, i) => ({ id: `fts-profile-${i}`, groupKey: "profile", content: t, source: defaultSource(), _sourceKey: "fts-profile", _sourceIndex: i, ...defaultMeta() })),
    ...(s?.positioningMemory ?? []).map((t, i) => ({ id: `fts-positioning-${i}`, groupKey: "positioning", content: t, source: defaultSource(), _sourceKey: "fts-positioning", _sourceIndex: i, ...defaultMeta() })),
    ...(s?.topicMemory ?? []).map((t, i) => ({ id: `fts-topic-${i}`, groupKey: "topic", content: t, source: defaultSource(), _sourceKey: "fts-topic", _sourceIndex: i, ...defaultMeta() })),
    ...(s?.rewriteMemory ?? []).map((t, i) => ({ id: `fts-rewrite-${i}`, groupKey: "rewrite", content: t, source: defaultSource(), _sourceKey: "fts-rewrite", _sourceIndex: i, ...defaultMeta() })),
  ];

  // feedbackMemory items
  const fmItems: MemoryItem[] = [
    ...(f.summary ? [{ id: "fm-summary", groupKey: "growth", content: f.summary, title: "成长复盘摘要", source: defaultSource(), _sourceKey: "fm-summary", _sourceIndex: 0 }] : []),
    ...(f.userReactionInsights ?? []).map((t, i) => ({ id: `fm-reaction-${i}`, groupKey: "growth", content: t, source: defaultSource(), _sourceKey: "fm-reaction", _sourceIndex: i })),
    ...(f.nextTopicHints ?? []).map((t, i) => ({ id: `fm-topics-${i}`, groupKey: "topic", content: t, source: defaultSource(), _sourceKey: "fm-topics", _sourceIndex: i })),
    ...(f.contentStyleAdjustments ?? []).map((t, i) => ({ id: `fm-style-${i}`, groupKey: "rewrite", content: t, source: defaultSource(), _sourceKey: "fm-style", _sourceIndex: i })),
  ];

  // gda items
  const gdaItems: MemoryItem[] = [
    ...(gda?.positioningUpdateHints ?? []).map((t, i) => ({ id: `gda-pos-${i}`, groupKey: "positioning", content: t, source: defaultSource(), _sourceKey: "gda-pos", _sourceIndex: i })),
    ...(gda?.rewriteStyleHints ?? []).map((t, i) => ({ id: `gda-rew-${i}`, groupKey: "rewrite", content: t, source: defaultSource(), _sourceKey: "gda-rew", _sourceIndex: i })),
    ...(gda?.topicStrategyHints ?? []).map((t, i) => ({ id: `gda-topic-${i}`, groupKey: "topic", content: t, source: defaultSource(), _sourceKey: "gda-topic", _sourceIndex: i })),
    ...(gda?.audienceReactionInsights ?? []).map((t, i) => ({ id: `gda-reaction-${i}`, groupKey: "growth", content: t, source: defaultSource(), _sourceKey: "gda-reaction", _sourceIndex: i })),
    ...(gda?.contentStyleRecommendations ?? []).map((t, i) => ({ id: `gda-cs-${i}`, groupKey: "rewrite", content: t, source: defaultSource(), _sourceKey: "gda-cs", _sourceIndex: i })),
  ];

  // Merge all into groups
  const groupDefs: (Omit<MemoryGroup, "items"> & { scope: string })[] = [
    { key: "profile", label: "画像记忆", category: "账号画像", scope: "account", description: "账号背景、目标受众与内容优势相关记忆" },
    { key: "positioning", label: "定位记忆", category: "账号定位", scope: "account", description: "人设方向、价值标签与内容发力点相关记忆" },
    { key: "topic", label: "选题记忆", category: "内容选题", scope: "content", description: "选题方向、切入角度与下期建议相关记忆" },
    { key: "rewrite", label: "表达记忆", category: "内容成稿", scope: "content", description: "表达风格、改写偏好与内容结构相关记忆" },
    { key: "production", label: "生产记忆", category: "内容生产", scope: "content", description: "短视频 / 图文内容生产偏好相关记忆" },
    { key: "growth", label: "复盘记忆", category: "成长复盘", scope: "historicalReview", description: "复盘摘要、用户反应洞察与策略回流建议" },
    { key: "riskBoundary", label: "风险边界", category: "账号画像", scope: "account", description: "合规表达边界与禁用词" },
    { key: "stylePreference", label: "表达偏好", category: "内容成稿", scope: "content", description: "内容表达风格与用户偏好" },
    { key: "publishing", label: "发布记忆", category: "内容生产", scope: "content", description: "发布策略与评论互动偏好" },
    { key: "review", label: "复盘洞察", category: "成长复盘", scope: "historicalReview", description: "复盘摘要与策略回流建议" },
  ];

  const allItems = [...revisionItems, ...ftsItems, ...fmItems, ...gdaItems];

  // B1: 附加 v2 映射条目（验证映射正确性，展示 scope/status）
  const v2Items = mapLegacyMemoryToV2(ctx, "default", ctx.activeContentId, undefined).map((v2) => ({
    id: v2.id,
    groupKey: v2.group,
    content: v2.content,
    title: v2.title,
    source: (v2.status === "candidate" ? "候选建议"
      : v2.metadata?.fromFallback ? "LLM失败兜底"
      : v2.metadata?.fromSampleInput ? "AI生成·示例输入"
      : (v2.source as string) === "userRevision" ? "用户修正"
      : "AI生成") as MemoryItem["source"],
    updatedAt: v2.updatedAt,
    confidence: (v2.confidence === "high" ? "高" : v2.confidence === "medium" ? "中" : "低") as "高" | "中" | "低",
    _scope: v2.scope,
    _status: v2.status,
    _contentId: v2.contentId,
    _sourceKey: "v2",
    _sourceIndex: allItems.length,
  }));
  allItems.push(...v2Items);

  return groupDefs.map((def) => ({
    ...def,
    items: allItems.filter((i) => i.groupKey === def.key),
  })) as MemoryGroup[];
}

const CATEGORY_ORDER = ["账号画像", "账号定位", "内容选题", "内容成稿", "内容生产", "成长复盘"];

export default function StrategyMemoryPage({ context, onClose, onUpdateContext }: StrategyMemoryPageProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [deletingItem, setDeletingItem] = useState<MemoryItem | null>(null);
  const [scopeFilter, setScopeFilter] = useState<"all" | "account" | "content" | "historicalReview">("all");
  const [contentFilter, setContentFilter] = useState<string>("all"); // "all" | contentId
  const [clearingGroup, setClearingGroup] = useState<string | null>(null);

  const groups = useMemo(() => context ? buildStrategyMemoryGroups(context) : [], [context]);

  if (!context) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">暂无策略记忆</p>
          <p className="mt-1 text-sm text-zinc-400 dark:text-zinc-500">
            完成成长复盘后，观复会把有价值的反馈沉淀到这里。
          </p>
          <button onClick={onClose} className="mt-4 rounded-lg border px-4 py-2 text-sm text-zinc-500 hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400">
            返回工作台
          </button>
        </div>
      </div>
    );
  }

  const totalItems = groups.reduce((sum, g) => sum + g.items.length, 0);
  const meta = context.feedbackToStrategy?.memoryMeta;

  // Group by category
  const categorized = new Map<string, MemoryGroup[]>();
  for (const g of groups) {
    if (g.items.length === 0) continue;
    if (!categorized.has(g.category)) categorized.set(g.category, []);
    categorized.get(g.category)!.push(g);
  }

  const handleDelete = (item: MemoryItem) => {
    setDeletingItem(item);
  };

  const confirmDelete = () => {
    if (!deletingItem) return;
    const { _sourceKey, _sourceIndex } = deletingItem;
    onUpdateContext((ctx) => {
      const next = { ...ctx };
      const s = { ...next.feedbackToStrategy };
      const f = { ...next.feedbackMemory };
      const gda = f.growthDataAnalysis ? { ...f.growthDataAnalysis } : undefined;

      // Remove from feedbackToStrategy
      if (_sourceKey === "fts-profile") s.profileMemory = (s.profileMemory ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "fts-positioning") s.positioningMemory = (s.positioningMemory ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "fts-topic") s.topicMemory = (s.topicMemory ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "fts-rewrite") s.rewriteMemory = (s.rewriteMemory ?? []).filter((_, i) => i !== _sourceIndex);
      // Remove from feedbackMemory
      if (_sourceKey === "fm-summary") f.summary = undefined;
      if (_sourceKey === "fm-reaction") f.userReactionInsights = (f.userReactionInsights ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "fm-topics") f.nextTopicHints = (f.nextTopicHints ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "fm-style") f.contentStyleAdjustments = (f.contentStyleAdjustments ?? []).filter((_, i) => i !== _sourceIndex);
      // Remove from gda
      if (_sourceKey === "gda-pos" && gda) gda.positioningUpdateHints = (gda.positioningUpdateHints ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "gda-rew" && gda) gda.rewriteStyleHints = (gda.rewriteStyleHints ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "gda-topic" && gda) gda.topicStrategyHints = (gda.topicStrategyHints ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "gda-reaction" && gda) gda.audienceReactionInsights = (gda.audienceReactionInsights ?? []).filter((_, i) => i !== _sourceIndex);
      if (_sourceKey === "gda-cs" && gda) gda.contentStyleRecommendations = (gda.contentStyleRecommendations ?? []).filter((_, i) => i !== _sourceIndex);
      // Remove from revisionMemory
      if (_sourceKey === "revision") {
        const rm = { ...next.revisionMemory };
        rm.history = (rm.history ?? []).filter((_, i) => i !== _sourceIndex);
        next.revisionMemory = rm;
      }

      if (gda) f.growthDataAnalysis = gda;
      next.feedbackToStrategy = s as typeof ctx.feedbackToStrategy;
      next.feedbackMemory = f as typeof ctx.feedbackMemory;
      persistStrategyMemory(next.feedbackToStrategy, next.feedbackMemory);
      return next;
    });
    setDeletingItem(null);
  };

  const handleClearAll = () => {
    if (!confirmClear) { setConfirmClear(true); return; }
    onUpdateContext((ctx) => {
      const next = {
        ...ctx,
        feedbackToStrategy: { profileMemory: [], positioningMemory: [], topicMemory: [], rewriteMemory: [], memoryMeta: undefined },
        feedbackMemory: { ...ctx.feedbackMemory, summary: undefined, userReactionInsights: [], nextTopicHints: [], contentStyleAdjustments: [], riskWarnings: [], growthDataAnalysis: undefined },
        revisionMemory: { history: [], summary: undefined },
      };
      clearStrategyMemoryAndFlag();
      return next;
    });
    setConfirmClear(false);
  };

  // Empty state
  if (totalItems === 0) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-semibold text-zinc-600 dark:text-zinc-400">暂无策略记忆</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-zinc-400 dark:text-zinc-500">
            当账号定位、内容选题、表达重组或成长复盘产生可复用反馈时，观复会在这里沉淀策略记忆。
          </p>
          <button onClick={onClose} className="mt-4 rounded-lg border px-4 py-2 text-sm text-zinc-500 hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400">
            返回工作台
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-5xl p-6 sm:p-8">
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <button onClick={onClose} className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400 dark:hover:bg-slate-800">
              ← 返回工作台
            </button>
          </div>
          <h1 className="mt-4 text-2xl font-bold text-zinc-900 dark:text-zinc-100">策略记忆管理</h1>
          <p className="mt-1 text-sm text-zinc-400 dark:text-zinc-500">
            查看观复在账号定位、内容选题、表达重组和成长复盘中沉淀的策略记忆。
          </p>
          {meta && (
            <div className="mt-2 flex flex-wrap gap-x-4 text-xs text-zinc-400 dark:text-zinc-500">
              {meta.source && <span>来源：{meta.source === "manual" ? "策略记忆" : meta.source === "ai" ? "AI生成" : meta.source}</span>}
              {meta.updatedAt && <span>更新时间：{new Date(meta.updatedAt).toLocaleString("zh-CN")}</span>}
              {meta.confidence && <span>置信度：{meta.confidence}</span>}
            </div>
          )}
        </div>
        {/* P1-8: scope 筛选 tabs */}
        <div className="flex flex-wrap gap-2">
          {(["all", "account", "content", "historicalReview"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setScopeFilter(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                scopeFilter === s ? "bg-[#0052D9] text-white" : "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              }`}>
              {{ all: "全部", account: "账号管理", content: "内容管理", historicalReview: "策略中心" }[s]}
            </button>
          ))}
        </div>
        {/* D2: contentId 筛选 */}
        {context?.contentItems && context.contentItems.length > 0 && (
          <select value={contentFilter} onChange={(e) => setContentFilter(e.target.value)}
            className="rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400"
          >
            <option value="all">全部内容</option>
            <option value={context.activeContentId ?? ""}>当前内容</option>
            {context.contentItems.map((item) => (
              <option key={item.id} value={item.id}>{item.title}</option>
            ))}
          </select>
        )}
        {totalItems > 0 && (
          <button onClick={handleClearAll} className="shrink-0 rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40">
            清空全部记忆
          </button>
        )}
      </div>

      {/* Memory list */}
      <div className="space-y-8">
        {CATEGORY_ORDER.map((category) => {
          const catGroups = categorized.get(category);
          if (!catGroups || catGroups.length === 0) return null;
          // P1-8: scope filter
          const visibleGroups = catGroups.filter((g) => scopeFilter === "all" || g.scope === scopeFilter);
          if (visibleGroups.length === 0) return null;
          return (
            <div key={category}>
              <h2 className="mb-3 text-sm font-semibold text-zinc-500 dark:text-zinc-400">{category}</h2>
              <div className="space-y-3">
                {visibleGroups.map((group) => (
                  <div key={group.key} className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">{group.label}</span>
                      <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-400 dark:bg-slate-800 dark:text-zinc-500">{group.items.length} 条</span>
                      {/* P1-9: group-level clear */}
                      <div className="flex-1" />
                      <button type="button" onClick={() => setClearingGroup(group.key)}
                        className="rounded px-2 py-0.5 text-[11px] text-red-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40">
                        清空此组
                      </button>
                      {meta?.source === "manual" && (
                        <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">策略记忆</span>
                      )}
                    </div>
                    <p className="mb-2 text-[11px] text-zinc-400 dark:text-zinc-500">{group.description}</p>
                    <div className="space-y-1.5">
                      {group.items.filter((item) => {
                        if (contentFilter === "all") return true;
                        if (!item._contentId) return group.scope === "account"; // 无 contentId 的 account 级始终显示
                        return item._contentId === contentFilter;
                      }).map((item) => (
                        <div key={item.id} className="flex items-start gap-2 rounded-lg border border-zinc-50 bg-zinc-50/50 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
                          <div className="min-w-0 flex-1">
                            {item.title && <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{item.title}</p>}
                            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">{item.content}</p>
                            <div className="mt-1 flex flex-wrap gap-1.5">
                              <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] text-zinc-500 dark:bg-slate-800 dark:text-zinc-500">
                                {item.source}
                              </span>
                              {item._scope && (
                                <span className="rounded-full bg-blue-50 px-1.5 py-0.5 text-[11px] text-blue-600 dark:bg-blue-950 dark:text-blue-400">{item._scope}</span>
                              )}
                              {item._status && item._status !== "active" && (
                                <span className="rounded-full bg-amber-50 px-1.5 py-0.5 text-[11px] text-amber-600 dark:bg-amber-950 dark:text-amber-400">{item._status}</span>
                              )}
                              {item.updatedAt && (
                                <span className="text-[11px] text-zinc-400 dark:text-zinc-600">{new Date(item.updatedAt).toLocaleDateString("zh-CN")}</span>
                              )}
                            </div>
                          </div>
                          <button type="button" onClick={() => handleDelete(item)} className="shrink-0 rounded px-2 py-0.5 text-xs text-red-400 transition-colors hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40">
                            删除
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}

        <p className="text-center text-xs text-zinc-400 dark:text-zinc-500">
          删除记忆不会影响已生成内容。清空后，可通过运行对应模块或成长复盘重新生成新记忆。
        </p>
      </div>

      {/* ====== Portal: 清空确认 Modal ====== */}
      {confirmClear && createPortal(
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">确定清空全部策略记忆吗？</p>
            <p className="mt-2 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
              已生成内容不会受影响。清空后，后续模块将不再参考这些反馈；你也可以通过后续生成或成长复盘重新沉淀新的策略记忆。
            </p>
            <div className="mt-4 flex gap-2">
              <button onClick={handleClearAll} className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">确认清空</button>
              <button onClick={() => setConfirmClear(false)} className="flex-1 rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400 dark:hover:bg-slate-800">取消</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ====== Portal: 删除确认 Modal ====== */}
      {deletingItem && createPortal(
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">确定删除这条策略记忆吗？</p>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">删除后不会影响已生成内容，但后续生成将不再参考它。</p>
            <div className="mt-4 flex gap-2">
              <button onClick={confirmDelete} className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">删除</button>
              <button onClick={() => setDeletingItem(null)} className="flex-1 rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400 dark:hover:bg-slate-800">取消</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ====== P1-9: Portal: 清空某组确认 Modal ====== */}
      {clearingGroup && createPortal(
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 shadow-2xl dark:border-slate-700 dark:bg-slate-900">
            <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
              确定清空 {groups.find(g => g.key === clearingGroup)?.label} 记忆吗？
            </p>
            <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">仅清空此分组，不会影响其他分组记忆。</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => {
                onUpdateContext((ctx) => {
                  const next = { ...ctx };
                  const s = { ...next.feedbackToStrategy };
                  const f = { ...next.feedbackMemory };
                  if (clearingGroup === "profile") s.profileMemory = [];
                  if (clearingGroup === "positioning") s.positioningMemory = [];
                  if (clearingGroup === "topic") { s.topicMemory = []; f.nextTopicHints = []; }
                  if (clearingGroup === "rewrite") { s.rewriteMemory = []; f.contentStyleAdjustments = []; }
                  if (clearingGroup === "production") { /* v2 only for now */ }
                  if (clearingGroup === "growth") { f.summary = undefined; f.userReactionInsights = []; }
                  if (clearingGroup === "riskBoundary") f.riskWarnings = [];
                  next.feedbackToStrategy = s;
                  next.feedbackMemory = f;
                  persistStrategyMemory(next.feedbackToStrategy, next.feedbackMemory);
                  return next;
                });
                setClearingGroup(null);
              }} className="flex-1 rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500">清空</button>
              <button onClick={() => setClearingGroup(null)} className="flex-1 rounded-lg border border-zinc-200 px-4 py-2 text-sm text-zinc-600 hover:bg-zinc-50 dark:border-slate-700 dark:text-zinc-400 dark:hover:bg-slate-800">取消</button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
