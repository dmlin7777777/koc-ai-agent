"use client";

import { useState, useCallback } from "react";
import type {
  KOCContext,
  ModuleRunStatus,
  RunMode,
  GuidedRevisionSubmission,
  ContentItem,
} from "@/types/koc";
import type { NavSubId } from "@/components/layout/StepSidebar";
import {
  createContentItem, switchActiveContent, updateContentTitle,
  deriveContentStatus, getActiveContent,
  CONTENT_STATUS_LABEL, contentFormatLabel,
  deriveTopicStatus, topicStatusToModuleRunStatus,
} from "@/lib/contentItems";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import ModuleCard from "@/components/workspace/ModuleCard";
import TopicStep from "@/components/steps/TopicStep";
import CreativeTransformStep from "@/components/steps/CreativeTransformStep";
import ScriptBlueprintStep from "@/components/steps/ScriptBlueprintStep";
import PublishStrategyStep from "@/components/steps/PublishStrategyStep";
import GrowthFeedbackStep from "@/components/steps/GrowthFeedbackStep";

// ====== Types ======

type ViewState = "pool" | "workspace";

/** 内容成稿双模式 */
export type DraftMode = "from-scratch" | "optimize-draft";

type ProjectTab = "topic" | "rewrite" | "script" | "publishing" | "feedback";

const PROJECT_TABS: { id: ProjectTab; label: string }[] = [
  { id: "topic", label: "内容切入" },
  { id: "rewrite", label: "内容成稿" },
  { id: "script", label: "内容生产卡" },
  { id: "publishing", label: "发布互动" },
  { id: "feedback", label: "成长反馈" },
];

type ContentHubProps = {
  context: KOCContext | null;
  runMode: RunMode;
  moduleRunStatus: Record<string, ModuleRunStatus>;
  dirtyModules: Record<string, boolean>;
  revisionMessage: string | null;
  fallbackNotice: string | null;
  isRevisingTopic: boolean;
  isRevisingCreative: boolean;
  isRevisingScript: boolean;
  isGeneratingCreative: boolean;
  isGeneratingScript: boolean;
  workStatusConfigs: Record<string, WorkStatusConfig>;
  onUpdateContext: (updater: (ctx: KOCContext) => KOCContext) => void;
  onRun: (subId: NavSubId) => void;
  onTopicRevision: (submission: GuidedRevisionSubmission) => Promise<void>;
  onCreativeRevision: (submission: GuidedRevisionSubmission) => Promise<void>;
  onScriptRevision: (submission: GuidedRevisionSubmission) => Promise<void>;
  onSelectTopic: (topicId: string) => void;
  onSelectRewrittenVersion: (versionId: string) => void;
  onGenerateCreative: () => Promise<void>;
  onGenerateScript: () => Promise<void>;
  onGuardrailFix: (updatedContext: KOCContext) => void;
  onInputsSaved: (subId: NavSubId, updater: (ctx: KOCContext) => KOCContext) => void;
  onApplyFeedbackHint: () => void;
  isApplyingFeedback: boolean;
};

// ====== Helpers ======

function statusColor(status: string): string {
  switch (status) {
    case "draft": return "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400";
    case "pendingTopic": return "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400";
    case "awaitingConfirm": return "bg-purple-50 text-purple-600 dark:bg-purple-950 dark:text-purple-400";
    case "rewriting": return "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400";
    case "awaitingProduction": return "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400";
    case "awaitingPublish": return "bg-orange-50 text-orange-600 dark:bg-orange-950 dark:text-orange-400";
    case "ready": return "bg-green-50 text-green-600 dark:bg-green-950 dark:text-green-400";
    case "reviewed": return "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400";
    default: return "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400";
  }
}

function formatRelativeTime(isoString: string): string {
  try {
    const diff = Date.now() - new Date(isoString).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "刚刚";
    if (minutes < 60) return `${minutes} 分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} 小时前`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} 天前`;
    return new Date(isoString).toLocaleDateString("zh-CN");
  } catch { return ""; }
}

/** 推导当前内容项目的进度标签 */
function deriveProgressLabel(item: ContentItem): string {
  const s = deriveContentStatus(item);
  switch (s) {
    case "draft": return "内容切入";
    case "pendingTopic": return "内容切入";
    case "awaitingConfirm": return "内容切入";
    case "rewriting": return "内容成稿";
    case "awaitingProduction": return "内容生产卡";
    case "awaitingPublish": return "发布互动";
    case "ready": return "已就绪";
    case "reviewed": return "已复盘";
    default: return "—";
  }
}

// ====== ContentHub 主组件 ======

export default function ContentHub(props: ContentHubProps) {
  const {
    context, runMode, moduleRunStatus, dirtyModules,
    revisionMessage, fallbackNotice,
    isRevisingTopic, isRevisingCreative, isRevisingScript,
    isGeneratingCreative, isGeneratingScript,
    workStatusConfigs,
    onUpdateContext, onRun, onTopicRevision, onCreativeRevision, onScriptRevision,
    onSelectTopic, onSelectRewrittenVersion, onGenerateCreative, onGenerateScript,
    onGuardrailFix, onInputsSaved,
    onApplyFeedbackHint, isApplyingFeedback,
  } = props;

  const [view, setView] = useState<ViewState>("pool");
  const [activeTab, setActiveTab] = useState<ProjectTab>("topic");
  const [draftMode, setDraftMode] = useState<DraftMode>("from-scratch");
  const [editingTitle, setEditingTitle] = useState(false);
  const [editTitleValue, setEditTitleValue] = useState("");

  const activeItem = context ? getActiveContent(context) : null;
  const items = context?.contentItems ?? [];
  const activeId = context?.activeContentId;

  // ====== Handlers ======
  const enterProject = useCallback((itemId: string) => {
    if (itemId !== activeId) {
      onUpdateContext((ctx) => switchActiveContent(ctx, itemId));
    }
    setView("workspace");
    setActiveTab("topic");
  }, [activeId, onUpdateContext]);

  const goToPool = useCallback(() => { setView("pool"); }, []);

  const handleCreateAndEnter = useCallback((title: string) => {
    const finalTitle = title.trim() || "未命名内容";
    onUpdateContext((ctx) => createContentItem(ctx, finalTitle));
    setView("workspace");
    setActiveTab("topic");
  }, [onUpdateContext]);

  const handleUpdateTitle = useCallback(() => {
    if (!activeId || !editTitleValue.trim()) { setEditingTitle(false); return; }
    onUpdateContext((ctx) => updateContentTitle(ctx, activeId, editTitleValue.trim()));
    setEditingTitle(false);
  }, [activeId, editTitleValue, onUpdateContext]);

  if (!context) return null;

  const activeStatus = activeItem ? deriveContentStatus(activeItem) : "draft";

  // ====== Pool View ======
  if (view === "pool") {
    return (
      <div className="flex flex-1 flex-col overflow-y-auto">
        <ContentPoolView
          items={items}
          activeId={activeId}
          onEnterProject={enterProject}
          onCreateAndEnter={handleCreateAndEnter}
        />
      </div>
    );
  }

  // ====== Workspace View ======
  return (
    <div className="flex flex-1 flex-col overflow-y-auto" style={{ marginLeft: "-1.5rem", marginRight: "-1.5rem" }}>
      {/* 主内容区 */}
      <div className="flex flex-1 flex-col">
        {/* 面包屑 + 项目头部 */}
        <div className="border-b border-[#EEF1F5] bg-white px-8 py-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center gap-2 mb-2 text-xs text-zinc-400 dark:text-zinc-500">
            <button
              type="button"
              onClick={goToPool}
              className="hover:text-[#0052D9] transition-colors cursor-pointer"
            >
              内容管理
            </button>
            <span>/</span>
            <span className="text-zinc-600 dark:text-zinc-300 truncate max-w-[300px]">{activeItem?.title ?? "未命名内容"}</span>
          </div>

          <div className="flex items-start justify-between">
            <div>
              {editingTitle ? (
                <div className="flex items-center gap-2 mb-1">
                  <input
                    value={editTitleValue}
                    onChange={(e) => setEditTitleValue(e.target.value)}
                    className="rounded border border-blue-300 bg-white px-2 py-0.5 text-lg font-semibold text-zinc-800 dark:border-blue-600 dark:bg-zinc-800 dark:text-zinc-100"
                    autoFocus
                    onKeyDown={(e) => { if (e.key === "Enter") handleUpdateTitle(); if (e.key === "Escape") setEditingTitle(false); }}
                    onBlur={handleUpdateTitle}
                  />
                </div>
              ) : (
                <h2
                  className="text-lg font-semibold text-zinc-800 dark:text-zinc-100 cursor-pointer hover:text-[#0052D9] transition-colors"
                  onClick={() => { setEditTitleValue(activeItem?.title ?? ""); setEditingTitle(true); }}
                  title="点击编辑标题"
                >
                  {activeItem?.title ?? "未命名内容"}
                </h2>
              )}
              <div className="flex items-center gap-3 mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium ${statusColor(activeStatus)}`}>
                  {CONTENT_STATUS_LABEL[activeStatus] ?? activeStatus}
                </span>
                <span>形式：{contentFormatLabel(activeItem?.contentFormat)}</span>
                <span>更新：{activeItem ? formatRelativeTime(activeItem.updatedAt) : ""}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={goToPool}
              className="shrink-0 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-zinc-600 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              ← 返回内容池
            </button>
          </div>
        </div>

        {/* Tab 导航 */}
        <div className="border-b border-[#EEF1F5] bg-white px-8 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex gap-1">
            {PROJECT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-[1px] ${
                  activeTab === tab.id
                    ? "border-[#0052D9] text-[#0052D9]"
                    : "border-transparent text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab 内容 */}
        <div>
            <div className="mx-auto w-full max-w-[1360px] px-8 py-6 space-y-6">
              {fallbackNotice && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                  <span className="font-medium">提示：</span>{fallbackNotice}
                </div>
              )}

              {/* 内容切入 */}
              {activeTab === "topic" && (
                <ModuleCard
                  step="topic" label="内容切入"
                  subtitle="基于定位与灵感，拆解适合发布的内容角度。"
                  status={context ? topicStatusToModuleRunStatus(deriveTopicStatus(context, moduleRunStatus["topic"] === "running")) : "waitingForUser"}
                >
                  <TopicStep
                    context={context} runMode={runMode}
                    onReviseTopic={onTopicRevision} isRevisingTopic={isRevisingTopic}
                    revisionMessage={revisionMessage}
                    shouldRevealResult={moduleRunStatus["topic"] === "done"}
                    onRun={() => onRun("topic")} moduleStatus={moduleRunStatus["topic"]}
                    workStatusConfig={{
                      ...workStatusConfigs["topic"],
                      actionButtonLabel: dirtyModules["topic"] && moduleRunStatus["topic"] === "ready"
                        ? "输入已更新，可重新生成" : workStatusConfigs["topic"].actionButtonLabel,
                    }}
                    showDirtyBadge={!!dirtyModules["topic"]}
                    onInputsSaved={(updater) => onInputsSaved("topic", updater)}
                    sourceBadge="" sourceNote=""
                    onSelectTopic={onSelectTopic}
                    onNavigateToCreativeTransform={() => setActiveTab("rewrite")}
                  />
                </ModuleCard>
              )}

              {/* 内容成稿 */}
              {activeTab === "rewrite" && (
                <ModuleCard
                  step="rewrite" label="内容成稿"
                  subtitle="基于选题生成初稿，或优化已有文案。"
                  status={(() => {
                    if (moduleRunStatus["rewrite"] === "done") {
                      // 有真实结果才算完成
                      const hasVersions = (context?.generatedContent?.rewrittenVersions?.length ?? 0) > 0;
                      const hasDiagnostics = (context?.generatedContent?.beforeDiagnostics?.length ?? 0) > 0;
                      return hasVersions && hasDiagnostics ? "done" as const : "ready" as const;
                    }
                    return moduleRunStatus["rewrite"] ?? "waitingForUser";
                  })()}
                >
                  <CreativeTransformWithMode
                    context={context} runMode={runMode}
                    draftMode={draftMode} onDraftModeChange={setDraftMode}
                    onReviseCreative={onCreativeRevision} isRevisingCreative={isRevisingCreative}
                    revisionMessage={revisionMessage}
                    onGenerateCreative={onGenerateCreative} isGeneratingCreative={isGeneratingCreative}
                    onGenerateScript={onGenerateScript} isGeneratingScript={isGeneratingScript}
                    onNavigateToScript={() => setActiveTab("script")}
                    onNavigateToTopic={() => setActiveTab("topic")}
                    onGuardrailFix={onGuardrailFix} onSelectVersion={onSelectRewrittenVersion}
                    shouldRevealResult={moduleRunStatus["rewrite"] === "done"}
                    onRun={() => onRun("rewrite")} moduleStatus={moduleRunStatus["rewrite"]}
                    workStatusConfig={{
                      ...workStatusConfigs["rewrite"],
                      actionButtonLabel: dirtyModules["rewrite"] && moduleRunStatus["rewrite"] === "ready"
                        ? "输入已更新，可重新生成" : workStatusConfigs["rewrite"].actionButtonLabel,
                    }}
                    showDirtyBadge={!!dirtyModules["rewrite"]}
                    onInputsSaved={(updater) => onInputsSaved("rewrite", updater)}
                    sourceBadge="" sourceNote=""
                  />
                </ModuleCard>
              )}

              {/* 内容生产卡 */}
              {activeTab === "script" && (
                <ModuleCard
                  step="script" label="内容生产卡"
                  subtitle="整理成可发布的内容生产卡。"
                  status={(() => {
                    if (moduleRunStatus["script"] === "done") {
                      const hasScript = !!(context?.generatedContent?.scriptBlueprint?.hook);
                      return hasScript ? "done" as const : "ready" as const;
                    }
                    return moduleRunStatus["script"] ?? "waitingForUser";
                  })()}
                >
                  <ScriptBlueprintStep
                    context={context} runMode={runMode}
                    onReviseScript={onScriptRevision} isRevisingScript={isRevisingScript}
                    revisionMessage={revisionMessage}
                    onGenerateScript={onGenerateScript} isGeneratingScript={isGeneratingScript}
                    onNavigateToPublish={() => setActiveTab("publishing")}
                    onGuardrailFix={onGuardrailFix}
                    shouldRevealResult={moduleRunStatus["script"] === "done"}
                    onRun={() => onRun("script")} moduleStatus={moduleRunStatus["script"]}
                    workStatusConfig={{
                      ...workStatusConfigs["script"],
                      actionButtonLabel: dirtyModules["script"] && moduleRunStatus["script"] === "ready"
                        ? "输入已更新，可重新生成" : workStatusConfigs["script"].actionButtonLabel,
                    }}
                    showDirtyBadge={!!dirtyModules["script"]}
                    onInputsSaved={(updater) => onInputsSaved("script", updater)}
                    sourceBadge="" sourceNote=""
                  />
                </ModuleCard>
              )}

              {/* 发布互动 */}
              {activeTab === "publishing" && (
                <ModuleCard
                  step="publishing" label="发布互动"
                  subtitle="优化发布标题、评论引导与互动策略。"
                  status={(() => {
                    if (moduleRunStatus["publishing"] === "done") {
                      const hasPublish = !!(context?.publishPlan?.publishWindow || context?.publishPlan?.titleSuggestion);
                      return hasPublish ? "done" as const : "ready" as const;
                    }
                    return moduleRunStatus["publishing"] ?? "waitingForUser";
                  })()}
                >
                  <PublishStrategyStep
                    context={context}
                    shouldRevealResult={moduleRunStatus["publishing"] === "done"}
                    onRun={() => onRun("publishing")} moduleStatus={moduleRunStatus["publishing"]}
                    workStatusConfig={{
                      ...workStatusConfigs["publishing"],
                      actionButtonLabel: dirtyModules["publishing"] && moduleRunStatus["publishing"] === "ready"
                        ? "输入已更新，可重新生成" : workStatusConfigs["publishing"].actionButtonLabel,
                    }}
                    showDirtyBadge={!!dirtyModules["publishing"]}
                    onInputsSaved={(updater) => onInputsSaved("publishing", updater)}
                    sourceBadge="" sourceNote=""
                    onNavigateToStep={(step) => { if (step === 3) setActiveTab("topic"); if (step === 4) setActiveTab("rewrite"); if (step === 5) setActiveTab("script"); }}
                  />
                </ModuleCard>
              )}

              {/* 成长反馈 */}
              {activeTab === "feedback" && (
                <ModuleCard
                  step="feedback" label="成长反馈"
                  subtitle="收集发布后反馈，驱动策略记忆沉淀。"
                  status={(() => {
                    const baseStatus = dirtyModules["feedback"] && moduleRunStatus["feedback"] === "ready" ? "ready" : moduleRunStatus["feedback"] ?? "waitingForUser";
                    if (baseStatus === "done") {
                      const activeItem = context ? getActiveContent(context) : null;
                      const hasFeedback = !!(activeItem?.feedbackRecord?.summary);
                      return hasFeedback ? "done" as const : "ready" as const;
                    }
                    return baseStatus;
                  })()}
                >
                  <GrowthFeedbackStep
                    context={context}
                    onApplyFeedbackHint={onApplyFeedbackHint}
                    isApplyingFeedback={isApplyingFeedback}
                    shouldRevealResult={moduleRunStatus["feedback"] === "done"}
                    onRun={() => onRun("feedback")} moduleStatus={moduleRunStatus["feedback"]}
                    workStatusConfig={{
                      ...workStatusConfigs["feedback"],
                      actionButtonLabel: dirtyModules["feedback"] && moduleRunStatus["feedback"] === "ready"
                        ? "输入已更新，可重新生成" : workStatusConfigs["feedback"]?.actionButtonLabel ?? "开始分析",
                    }}
                    showDirtyBadge={!!dirtyModules["feedback"]}
                    onInputsSaved={(updater) => onInputsSaved("feedback", updater)}
                    sourceBadge="" sourceNote=""
                    onNavigateToStep={() => {}}
                  />
                </ModuleCard>
              )}
            </div>
          </div>
      </div>
    </div>
  );
}

// ====== Content Pool View ======

function ContentPoolView({
  items, activeId, onEnterProject, onCreateAndEnter,
}: {
  items: ContentItem[];
  activeId: string | null | undefined;
  onEnterProject: (id: string) => void;
  onCreateAndEnter: (title: string) => void;
}) {
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterFormat, setFilterFormat] = useState<string>("all");
  const [showCreate, setShowCreate] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  const handleCreate = useCallback(() => {
    if (!newTitle.trim()) return;
    onCreateAndEnter(newTitle.trim());
    setNewTitle(""); setShowCreate(false);
  }, [newTitle, onCreateAndEnter]);

  // 筛选
  let filtered = items;
  if (filterStatus === "draft") filtered = filtered.filter(i => deriveContentStatus(i) === "draft");
  else if (filterStatus === "active") filtered = filtered.filter(i => {
    const s = deriveContentStatus(i); return s !== "draft" && s !== "ready" && s !== "reviewed";
  });
  else if (filterStatus === "ready") filtered = filtered.filter(i => deriveContentStatus(i) === "ready");
  else if (filterStatus === "reviewed") filtered = filtered.filter(i => deriveContentStatus(i) === "reviewed");

  if (filterFormat === "shortVideo") filtered = filtered.filter(i => i.contentFormat === "shortVideo");
  else if (filterFormat === "imageText") filtered = filtered.filter(i => i.contentFormat === "imageText");

  return (
    <div className="mx-auto w-full max-w-[1280px] px-8 py-8">
      {/* 标题 */}
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-zinc-800 dark:text-zinc-100">内容管理</h1>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          管理多条内容项目，从切入、成稿到发布互动形成完整生产链路。
        </p>
      </div>

      {/* 筛选 + 新建 — 一行整合 */}
      <div className="mb-6 flex flex-wrap items-center gap-2">
        <div className="flex gap-1">
          {(["all","draft","active","ready","reviewed"] as const).map(k => (
            <button key={k} type="button" onClick={() => setFilterStatus(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors border ${
                filterStatus === k ? "bg-[#1677FF] text-white border-[#1677FF]" : "text-zinc-500 hover:bg-zinc-100 border-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:border-zinc-700"
              }`}>
              {{ all:"全部", draft:"草稿", active:"进行中", ready:"已就绪", reviewed:"已复盘" }[k]}
            </button>
          ))}
        </div>
        <div className="flex gap-1 ml-auto">
          {(["all","shortVideo","imageText"] as const).map(k => (
            <button key={k} type="button" onClick={() => setFilterFormat(k)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition-colors border ${
                filterFormat === k ? "bg-[#1677FF] text-white border-[#1677FF]" : "text-zinc-500 hover:bg-zinc-100 border-zinc-200 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:border-zinc-700"
              }`}>
              {{ all:"全部", shortVideo:"短视频", imageText:"图文" }[k]}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="rounded-lg bg-[#1677FF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0958D9]"
        >
          + 新建内容
        </button>
      </div>

      {/* 新建表单 */}
      {showCreate && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-950">
          <input
            value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
            placeholder="输入内容项目名称…" autoFocus
            className="flex-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
            onKeyDown={(e) => { if (e.key === "Enter") handleCreate(); if (e.key === "Escape") { setShowCreate(false); setNewTitle(""); }}}
          />
          <button type="button" onClick={handleCreate} disabled={!newTitle.trim()}
            className="rounded-lg bg-[#0052D9] px-4 py-2 text-sm font-medium text-white disabled:opacity-40 hover:bg-[#0047C3]">
            创建并进入
          </button>
          <button type="button" onClick={() => { setShowCreate(false); setNewTitle(""); }}
            className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm text-zinc-500 hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700">
            取消
          </button>
        </div>
      )}

      {/* 项目列表 */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-200 py-20 dark:border-zinc-700">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            {items.length === 0 ? "还没有内容项目，创建一个开始吧。" : "当前筛选条件下没有内容项目。"}
          </p>
          {items.length === 0 && (
            <button type="button" onClick={() => setShowCreate(true)}
              className="mt-4 rounded-lg bg-[#0052D9] px-4 py-2 text-sm font-medium text-white hover:bg-[#0047C3]">
              + 新建内容
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => {
            const itemStatus = deriveContentStatus(item);
            const isActive = item.id === activeId;
            return (
              <div
                key={item.id}
                className={`group rounded-xl border bg-white p-5 transition-all hover:shadow-md dark:bg-zinc-900 ${
                  isActive ? "border-blue-300 ring-1 ring-blue-200 dark:border-blue-700 dark:ring-blue-800" : "border-zinc-200 dark:border-zinc-700"
                }`}
              >
                <h3 className="mb-2 text-sm font-semibold text-zinc-800 dark:text-zinc-100 truncate">{item.title}</h3>
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 dark:text-zinc-500">
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${statusColor(itemStatus)}`}>
                    {CONTENT_STATUS_LABEL[itemStatus] ?? itemStatus}
                  </span>
                  <span>{contentFormatLabel(item.contentFormat)}</span>
                  <span>·</span>
                  <span>{deriveProgressLabel(item)}</span>
                  <span>·</span>
                  <span>{formatRelativeTime(item.updatedAt)}</span>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => onEnterProject(item.id)}
                    className="rounded-md bg-[#1677FF] px-3 py-1.5 text-[11px] font-medium text-white transition-colors hover:bg-[#0958D9]"
                  >
                    进入工作台
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const newTitle = prompt("新名称", item.title);
                      if (newTitle?.trim()) {
                        // handled by parent via onEnterProject
                      }
                    }}
                    className="rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700"
                  >
                    重命名
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 底部：策略中心入口 */}
      <div className="mt-8 border-t pt-6 border-zinc-200 dark:border-zinc-700">
        <a href="#" onClick={(e) => { e.preventDefault(); /* navigate handled by parent */ }}
          className="text-sm text-zinc-400 dark:text-zinc-500 hover:text-[#0052D9] transition-colors">
          查看跨项目策略 →
        </a>
      </div>
    </div>
  );
}

// ====== 内容成稿双模式包装 ======

function CreativeTransformWithMode({
  draftMode, onDraftModeChange, ...rest
}: {
  draftMode: DraftMode;
  onDraftModeChange: (mode: DraftMode) => void;
  context: KOCContext | null;
  runMode: RunMode;
  onReviseCreative: (submission: GuidedRevisionSubmission) => Promise<void>;
  isRevisingCreative: boolean;
  revisionMessage: string | null;
  onGenerateCreative?: () => Promise<void> | void;
  isGeneratingCreative?: boolean;
  onGenerateScript?: () => Promise<void> | void;
  isGeneratingScript?: boolean;
  onNavigateToScript?: () => void;
  onNavigateToTopic?: () => void;
  onGuardrailFix?: (updatedContext: KOCContext) => void;
  onSelectVersion?: (versionId: string) => void;
  shouldRevealResult?: boolean;
  onRun?: () => void;
  moduleStatus?: ModuleRunStatus;
  workStatusConfig?: WorkStatusConfig;
  showDirtyBadge?: boolean;
  onInputsSaved?: (updater: (ctx: KOCContext) => KOCContext) => void;
  sourceBadge?: string;
  sourceNote?: string;
}) {
  const showModeSelector = !rest.shouldRevealResult; // 仅在未生成结果时显示模式选择
  // 一旦生成结果，不再需要模式切换 — 结果已按当时 mode 生成

  return (
    <div className="space-y-4">
      {showModeSelector && (
        <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-700 dark:bg-zinc-800">
          {([
            { id: "from-scratch" as DraftMode, label: "逻辑起稿", desc: "有选题无文案，让 AI 直接生成初稿" },
            { id: "optimize-draft" as DraftMode, label: "原稿优化", desc: "已有文案，需要改写和重组" },
          ]).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onDraftModeChange(mode.id)}
              className={`flex-1 rounded-md px-3 py-2 text-left transition-colors ${
                draftMode === mode.id
                  ? "bg-white text-[#0052D9] shadow-sm dark:bg-zinc-700 dark:text-blue-400"
                  : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
              }`}
            >
              <div className="text-xs font-semibold">{mode.label}</div>
              <div className="text-[10px] opacity-60 mt-0.5">{mode.desc}</div>
            </button>
          ))}
        </div>
      )}
      <CreativeTransformStep
        draftMode={draftMode}
        onDraftModeChange={onDraftModeChange}
        {...rest}
      />
    </div>
  );
}
