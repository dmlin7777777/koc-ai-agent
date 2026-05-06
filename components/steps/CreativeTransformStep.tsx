"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import type { KOCContext, RunMode, ModuleRunStatus, BeforeDiagnostic, RewrittenVersion, GuidedRevisionSubmission } from "@/types/koc";
import type { RiskFlag, HybridGuardrailResult } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import RevisionBox from "@/components/revision/RevisionBox";
import RevisionMemoryPanel from "@/components/revision/RevisionMemoryPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import EmptyActionPanel from "@/components/workspace/EmptyActionPanel";
import StrategyTrace from "@/components/workspace/StrategyTrace";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import AssetRoleCard from "@/components/cards/AssetRoleCard";
import RewriteComparisonPanel from "@/components/cards/RewriteComparisonPanel";
import {
  GuardrailNoticeSection,
  scanTextForRiskWords,
  mergeRiskFlags,
} from "@/components/guardrail/GuardrailNoticeSection";
import { applyGuardrailFix } from "@/lib/guardrail/applyGuardrailFix";
import { runHybridGuardrailReview } from "@/lib/modules/semanticGuardrailReview";
import { hasRewriteMemory, selectRewriteMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";

type CreativeTransformStepProps = {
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
  onDraftModeChange?: (mode: "from-scratch" | "optimize-draft") => void;
  /** Guardrail 一键采纳后更新 context */
  onGuardrailFix?: (updatedContext: KOCContext) => void;
  /** 用户选择成稿版本回调 */
  onSelectVersion?: (versionId: string) => void;
  /** Phase 11.6 — Agent 产出过程感 */
  shouldRevealResult?: boolean;
  onRun?: () => void;
  moduleStatus?: ModuleRunStatus;
  workStatusConfig?: WorkStatusConfig;
  /** Phase 11.6 — 编辑后脏标记 */
  showDirtyBadge?: boolean;
  /** Phase 11.6 — 编辑保存时回调 */
  onInputsSaved?: (updater: (ctx: KOCContext) => KOCContext) => void;
  /** 数据来源 badge 文案 */
  sourceBadge?: string;
  /** 数据来源说明小字 */
  sourceNote?: string;
  /** Content Management IA v3: 内容成稿双模式 */
  draftMode?: "from-scratch" | "optimize-draft";
};

const STATUS_LABEL: Record<string, { label: string; className: string; dot: string }> = {
  red: {
    label: "需优化",
    className:
      "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
    dot: "bg-red-500",
  },
  yellow: {
    label: "可改善",
    className:
      "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400",
    dot: "bg-yellow-500",
  },
  green: {
    label: "表现不错",
    className:
      "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
    dot: "bg-green-500",
  },
};

/** 大白话诊断维度名 — 普通 KOC 能理解 */
const DIMENSION_LABEL: Record<string, string> = {
  hook: "开头能不能留住人",
  socialCurrency: "有没有转发理由",
  oralNaturalness: "像不像真人口播",
  actionability: "看完知道怎么做吗",
};

/** 诊断维度说明 — 帮助理解每个维度在检查什么 */
const DIMENSION_DESCRIPTION: Record<string, string> = {
  hook: "前 3 秒有没有直接进入痛点或结果",
  socialCurrency: '用户看完是否愿意转发给朋友，或觉得\u201c说出了我的心里话\u201d',
  oralNaturalness: "听起来像朋友提醒，而不是报告或说明书",
  actionability: "有没有给用户下一步动作，比如评论、收藏、自查或私信",
};

/** 从成稿版本对象中获取完整正文（含 fallback 链） */
function getVersionFullText(version: RewrittenVersion): string {
  return (
    version.content ??
    (version as Record<string, unknown>).rewrittenText ??
    (version as Record<string, unknown>).fullText ??
    (version as Record<string, unknown>).body ??
    (version as Record<string, unknown>).text ??
    ""
  );
}

/** 获取版本的显示名称，优先展示类型名/策略名，弱化 A/B 编号 */
function getVersionDisplayName(
  version: RewrittenVersion | null,
  index: number
): string {
  if (!version) return "当前版本";
  const v = version as Record<string, unknown>;
  return (
    (v.displayName as string) ??
    (v.title as string) ??
    (v.type as string) ??
    (v.strategyName as string) ??
    version.label ??
    (v.name as string) ??
    `方案 ${index + 1}`
  );
}

/** CTA 关键词检测：判断句子是否包含互动引导 */
const CTA_KEYWORDS = ["评论", "私信", "收藏", "自查", "留言", "转发", "分享", "告诉我", "你怎么看", "你会怎么"];

function hasCTAKeywords(text: string): boolean {
  return CTA_KEYWORDS.some((kw) => text.includes(kw));
}

/** 轻量高亮改写文本：第一句标开头钩子，含 CTA 的句子标互动引导 */
function HighlightedContent({ text }: { text: string }) {
  if (!text) return <span className="text-zinc-400">暂无内容</span>;

  // 按换行分段，再按句号/感叹号/问号拆分句子
  const paragraphs = text.split(/\n+/).filter(Boolean);
  const sentences: { text: string; isFirst: boolean }[] = [];
  let isFirstContent = true;
  for (const para of paragraphs) {
    const parts = para.split(/(?<=[。！？])/);
    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      sentences.push({ text: trimmed, isFirst: isFirstContent });
      isFirstContent = false;
    }
  }

  if (sentences.length === 0) {
    return <span className="text-zinc-400">暂无内容</span>;
  }

  return (
    <div className="space-y-1 text-sm leading-7 text-zinc-700 dark:text-zinc-200">
      {sentences.map((s, idx) => {
        const isCTA = hasCTAKeywords(s.text);
        const isHook = s.isFirst;

        if (!isHook && !isCTA) {
          return <span key={idx}>{s.text}</span>;
        }

        return (
          <span
            key={idx}
            className="relative inline"
          >
            {isHook && (
              <span className="mr-1 inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-medium text-amber-700 dark:bg-amber-900 dark:text-amber-300">
                ✨ 开头钩子
              </span>
            )}
            {isCTA && !isHook && (
              <span className="mr-1 inline-flex items-center gap-0.5 rounded bg-purple-100 px-1.5 py-0.5 text-[11px] font-medium text-purple-700 dark:bg-purple-900 dark:text-purple-300">
                💬 互动引导
              </span>
            )}
            {isHook && isCTA && (
              <span className="mr-1 inline-flex items-center gap-0.5 rounded bg-purple-100 px-1.5 py-0.5 text-[11px] font-medium text-purple-700 dark:bg-purple-900 dark:text-purple-300">
                💬 互动引导
              </span>
            )}
            <span className={isHook ? "font-semibold text-zinc-900 dark:text-zinc-100" : ""}>
              {s.text}
            </span>
          </span>
        );
      })}
    </div>
  );
}

export default function CreativeTransformStep({
  context,
  runMode,
  onReviseCreative,
  isRevisingCreative,
  revisionMessage,
  onGenerateCreative,
  isGeneratingCreative,
  onGenerateScript,
  isGeneratingScript,
  onNavigateToScript,
  onNavigateToTopic,
  onDraftModeChange,
  onGuardrailFix,
  onSelectVersion,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  draftMode = "from-scratch",
}: CreativeTransformStepProps) {
  /** Phase 11.9: 用户是否主动选择过改写方案 — 门控对比/风险/CTA */
  const [hasUserSelectedVersion, setHasUserSelectedVersion] = useState(
    !!context?.generatedContent?.selectedVersionId
  );
  /** 详细诊断展开/收起 */
  const [showDetailDiagnostics, setShowDetailDiagnostics] = useState(false);
  /** 改写策略展开/收起 */
  const [showRewriteStrategy, setShowRewriteStrategy] = useState(false);
  /** Phase 12A-2C: 表达风格反馈记忆 */
  const showRewriteMemoryHint = useMemo(
    () => (context ? hasRewriteMemory(context) : false),
    [context]
  );
  const rewriteMemoryForUI = useMemo(
    () => (context ? selectRewriteMemoryForPrompt(context) : null),
    [context]
  );

  /** Phase 11.9: 改写方案选择包装 — 同时更新本地状态 + 外部 context */
  const handleVersionSelection = useCallback(
    (versionId: string) => {
      setHasUserSelectedVersion(true);
      onSelectVersion?.(versionId);
    },
    [onSelectVersion]
  );

  /** Phase 11.6: 编辑保存处理 */
  const handleItemsSaved = useCallback(
    (savedItems: UserInputItem[]) => {
      onInputsSaved?.((ctx) => ({
        ...ctx,
        contentTask: {
          ...ctx.contentTask,
          originalDraft:
            typeof savedItems[0]?.value === "string"
              ? savedItems[0].value
              : ctx.contentTask.originalDraft,
          selectedTopic:
            typeof savedItems[3]?.value === "string"
              ? savedItems[3].value
              : ctx.contentTask.selectedTopic,
        },
        styleConstraints: {
          ...ctx.styleConstraints,
          avoid:
            savedItems[4]?.value && Array.isArray(savedItems[4].value)
              ? (savedItems[4].value as string[])
              : ctx.styleConstraints.avoid,
          tone:
            savedItems[5]?.value && Array.isArray(savedItems[5].value)
              ? (savedItems[5].value as string[])
              : ctx.styleConstraints.tone,
        },
      }));
    },
    [onInputsSaved]
  );

  // ===== Hooks (defined before early return to satisfy rules-of-hooks) =====

  const versions = useMemo(
    () => context?.generatedContent?.rewrittenVersions ?? [],
    [context?.generatedContent?.rewrittenVersions]
  );

  const selectedVersion = useMemo(() => {
    if (versions.length === 0) return null;
    const vid = context?.generatedContent?.selectedVersionId;
    if (!vid) return null;
    return versions.find((v) => v.id === vid) ?? null;
  }, [versions, context?.generatedContent?.selectedVersionId]);

  const selectedVersionIndex = useMemo(() => {
    if (!selectedVersion) return -1;
    return versions.findIndex((v) => v.id === selectedVersion.id);
  }, [versions, selectedVersion]);

  const selectedVersionDisplayName = selectedVersion
    ? getVersionDisplayName(selectedVersion, selectedVersionIndex)
    : "未选择";

  /** Phase 11.10: 当前选题详情 — 从 topicSuggestions 中查找 */
  const currentTopic = context?.contentTask?.topicSuggestions?.find(
    (t) => t.id === context?.contentTask?.selectedTopicId
  ) ?? null;

  if (!context) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-zinc-200 p-16 dark:border-zinc-700">
        <div className="text-center">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            请先开始演示流程
          </p>
        </div>
      </div>
    );
  }

  const diagnostics = context.generatedContent.beforeDiagnostics ?? [];
  const hasCreativeContent = diagnostics.length > 0 && versions.length > 0;

  // ====== 输入检测 ======
  const hasRewriteInput = !!(
    context.contentTask?.selectedTopic ||
    context.contentTask?.userDraft ||
    context.contentTask?.originalDraft
  );

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在生成内容成稿",
      description: "正在基于选题和素材，生成可传播的内容表达…",
      button: "生成中...",
    };
    if (!hasRewriteInput && !hasCreativeContent) return {
      title: "等待内容成稿",
      description: "选择内容切入视角，或粘贴已有原文后，观复会帮你生成或优化内容表达。",
      button: "编辑信息",
    };
    if (hasCreativeContent) return {
      title: "内容成稿已完成",
      description: "已生成改写版本，可查看结果或重新生成。",
      button: "重新生成内容成稿",
    };
    return {
      title: "生成内容成稿",
      description: "观复会基于选题和素材，生成可传播的内容表达。",
      button: "开始内容成稿",
    };
  })();

  /** Content Management IA v3: 双模式 — 根据 draftMode 构建不同输入结构 */
  const creativeInputItems: UserInputItem[] = draftMode === "from-scratch"
    ? [
        {
          label: "当前选题角度",
          value: context.contentTask?.selectedTopic,
          emptyText: "未选择选题，请先在内容切入中选择。",
        },
        {
          label: "想保留的观点",
          value: undefined,
          emptyText: "如：强调合同条款细节、税费计算…",
        },
        {
          label: "目标风格",
          value: context.styleConstraints?.tone?.length
            ? context.styleConstraints.tone
            : undefined,
          emptyText: "专业可信、口语自然…",
        },
      ]
    : [
        {
          label: "原始文案",
          value: context.contentTask?.userDraft || context.contentTask?.originalDraft || undefined,
          emptyText: "粘贴已有文案",
        },
        {
          label: "想保留的观点",
          value: context.contentTask?.selectedTopic,
        },
        {
          label: "避免表达",
          value: context.contentTask?.riskBoundary?.length
            ? context.contentTask.riskBoundary
            : undefined,
          emptyText: "绝对化承诺、夸张标题…",
        },
        {
          label: "修改要求",
          value: context.styleConstraints?.tone?.length
            ? context.styleConstraints.tone
            : undefined,
          emptyText: "专业可信、口语自然…",
        },
      ];

  // Phase 11.6: 阶段性揭示 — 统一使用 EmptyActionPanel
  if (!shouldRevealResult) {
    /** 生成前空状态配置 */
    const isFromScratch = draftMode === "from-scratch";
    const hasSelectedTopic = !!context.contentTask?.selectedTopic;
    const hasUserDraft = !!(context.contentTask?.userDraft || context.contentTask?.originalDraft);

    let epTitle = ""; let epDesc = ""; let epBadge = "";
    let epPrimary = { label: "", onClick: () => {} };
    let epSecondary: { label: string; onClick: () => void } | undefined;

    if (isFromScratch && !hasSelectedTopic) {
      epTitle = "等待内容切入"; epDesc = "先在内容切入中选择一个内容角度，观复才能基于该角度生成初稿。"; epBadge = "等待内容切入";
      epPrimary = { label: "去内容切入", onClick: () => onNavigateToTopic?.() };
      epSecondary = { label: "切换到原稿优化", onClick: () => onDraftModeChange?.("optimize-draft") };
    } else if (isFromScratch && hasSelectedTopic) {
      epTitle = "准备生成初稿"; epDesc = "观复会基于已选内容角度，生成适合传播的基础文案。"; epBadge = "就绪";
      epPrimary = { label: "开始成稿", onClick: () => onRun?.() };
      epSecondary = { label: "编辑要求", onClick: () => {
        const container = document.querySelector('.space-y-4 > div:first-child');
        (container as HTMLElement)?.scrollIntoView?.({ behavior: 'smooth' });
      }};
    } else if (!isFromScratch && !hasUserDraft) {
      epTitle = "等待原始文案"; epDesc = "粘贴已有文案后，观复会帮你优化表达结构，让内容更适合传播。"; epBadge = "待输入";
      epPrimary = { label: "编辑信息", onClick: () => {
        const container = document.querySelector('.space-y-4 > div:first-child');
        (container as HTMLElement)?.scrollIntoView?.({ behavior: 'smooth' });
      }};
      epSecondary = { label: "加载示例数据", onClick: () => onInputsSaved?.((ctx) => ({
        ...ctx,
        contentTask: { ...ctx.contentTask, userDraft: "买二手房签合同的时候，大家一定要小心看清楚几个关键条款。首先，交付标准很重要..." },
      })) };
    } else if (!isFromScratch && hasUserDraft) {
      epTitle = "准备优化原稿"; epDesc = "观复会基于当前原文、保留观点和修改要求，生成优化后的内容表达。"; epBadge = "就绪";
      epPrimary = { label: "开始优化", onClick: () => onRun?.() };
      epSecondary = { label: "编辑信息", onClick: () => {
        const container = document.querySelector('.space-y-4 > div:first-child');
        (container as HTMLElement)?.scrollIntoView?.({ behavior: 'smooth' });
      }};
    }

    return (
      <div className="space-y-4">
        {/* Input panel — always visible in pre-generation */}
        <UserInputPanel
          items={creativeInputItems}
          showAssetUploadPlaceholder
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            contentTask: {
              ...ctx.contentTask,
              userDraft: "买二手房签合同的时候，大家一定要小心看清楚几个关键条款。首先，交付标准很重要，要写清楚交房时房子是什么样的。其次，违约责任也要注意，万一出问题怎么办。还有税费谁承担、户口迁出时间这些都要写进去。最重要的是，合同里如果有'按现状交付'这几个字，一定要问清楚是什么意思。",
            },
          }))}
        />
        <EmptyActionPanel
          badge={epBadge}
          icon={<svg className="h-6 w-6 text-zinc-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>}
          title={epTitle}
          description={epDesc}
          primaryAction={epPrimary}
          secondaryAction={epSecondary}
        />
      </div>
    );
  }

  // 没有改写内容时的空状态 / 错误兜底
  if (!hasCreativeContent) {
    return (
      <div className="space-y-6">
        <AgentWorkStatusPanel
          status={moduleStatus === "done" ? "error" : moduleStatus}
          config={{
            taskTitle: actionCardConfig.title,
            taskDescription: moduleStatus === "error" ? "上一次生成未产出结果，请重新生成。" : actionCardConfig.description,
            runningSteps: workStatusConfig?.runningSteps ?? [],
            completedOutputs: [],
            actionButtonLabel: workStatusConfig?.actionButtonLabel ?? "重新生成内容成稿",
          }}
        />

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="text-center">
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              {moduleStatus === "done"
                ? "内容成稿结果为空，请重新生成当前选题的改写方案。"
                : moduleStatus === "error"
                  ? "内容成稿生成失败，请检查选题配置后重试。"
                  : "当前还没有内容成稿结果，请基于当前选题生成。"}
            </p>
            <button
              type="button"
              onClick={() => onGenerateCreative?.()}
              disabled={!onGenerateCreative || isGeneratingCreative}
              className="mt-4 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {isGeneratingCreative
                ? "生成中..."
                : moduleStatus === "error"
                  ? "重新生成内容成稿"
                  : "生成内容成稿"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const redCount = diagnostics.filter((d) => d.status === "red").length;
  const yellowCount = diagnostics.filter((d) => d.status === "yellow").length;

  return (
    <div className="space-y-6">
      {/* Phase 11.10: 当前选题信息 */}
      {currentTopic && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-start gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-sm text-blue-600 dark:bg-blue-900 dark:text-blue-300">
              💡
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium text-zinc-400 dark:text-zinc-500">
                当前选题
              </p>
              <p className="mt-0.5 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                {currentTopic.title}
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                  {currentTopic.type}
                </span>
                {currentTopic.angle && (
                  <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                    {currentTopic.angle}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* A. 你提供的素材与要求 */}
      <UserInputPanel
        items={creativeInputItems}
        showAssetUploadPlaceholder
        editable={!!onInputsSaved}
        showDirtyBadge={showDirtyBadge}
        onSave={onInputsSaved ? handleItemsSaved : undefined}
        sourceBadge={sourceBadge}
        sourceNote={sourceNote}
      />

      {/* Phase 12A+: 构其理 — 基础底稿 */}
      {context.generatedContent.baseDraft && (
        <div className="mt-4 space-y-2">
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">构其理 · 基础底稿</p>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500">基于内容角度生成的内容骨架。</p>
          <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-sm leading-relaxed text-zinc-600 dark:text-zinc-400">
              {context.generatedContent.baseDraft}
            </p>
          </div>
        </div>
      )}

      {/* 织其文 header */}
      {versions.length > 0 && (
        <div className="mt-4">
          <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">织其文 · 重组版本</p>
          <p className="text-[11px] text-zinc-400 dark:text-zinc-500">在底稿或原文基础上，生成更适合传播的表达版本。</p>
        </div>
      )}

      {/* Phase 12A-2C: 表达风格反馈提示 */}
      {showRewriteMemoryHint && rewriteMemoryForUI && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
            ✨ 已读取上轮反馈：可用于调整本轮表达风格
          </p>
          {rewriteMemoryForUI.rewriteStyleHints.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {rewriteMemoryForUI.rewriteStyleHints.slice(0, 2).join("；")}
            </p>
          )}
          {rewriteMemoryForUI.contentStyleRecommendations.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {rewriteMemoryForUI.contentStyleRecommendations.slice(0, 2).join("；")}
            </p>
          )}
        </div>
      )}

      {/* B. 原稿体检摘要 — 红黄绿一行 */}
      {diagnostics.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                原稿已诊断
                {redCount > 0 && (
                  <span className="ml-2 text-xs font-normal text-red-600 dark:text-red-400">
                    {redCount} 处需优化
                  </span>
                )}
                {yellowCount > 0 && (
                  <span className="ml-1 text-xs font-normal text-yellow-600 dark:text-yellow-400">
                    {yellowCount} 处可改善
                  </span>
                )}
                {redCount === 0 && yellowCount === 0 && (
                  <span className="ml-2 text-xs font-normal text-green-600 dark:text-green-400">
                    整体表现不错
                  </span>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDetailDiagnostics(!showDetailDiagnostics)}
              className="rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-medium text-zinc-500 transition-colors hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
            >
              {showDetailDiagnostics ? "收起诊断" : "查看详细诊断"}
            </button>
          </div>

          {/* 红黄绿 badge 行 */}
          <div className="mt-3 flex flex-wrap gap-2">
            {diagnostics.map((d) => {
              const status = STATUS_LABEL[d.status];
              const dimLabel = DIMENSION_LABEL[d.dimension] ?? d.dimension;
              return (
                <span
                  key={d.dimension}
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${status?.className ?? ""}`}
                >
                  <span className={`h-2 w-2 rounded-full ${status?.dot ?? ""}`} />
                  {dimLabel}：{status?.label ?? d.status}
                </span>
              );
            })}
          </div>

          {/* 可折叠详细诊断 */}
          {showDetailDiagnostics && (
            <div className="mt-4 space-y-3 border-t border-zinc-100 pt-4 dark:border-zinc-800">
              {diagnostics.map((d: BeforeDiagnostic, i: number) => {
                const dimDesc = DIMENSION_DESCRIPTION[d.dimension];
                const dimLabel = DIMENSION_LABEL[d.dimension] ?? d.dimension;
                return (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-lg border border-zinc-100 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50"
                  >
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_LABEL[d.status]?.dot ?? ""}`}
                    />
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_LABEL[d.status]?.className ?? ""}`}
                    >
                      {STATUS_LABEL[d.status]?.label ?? d.status}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
                        {dimLabel}
                      </p>
                      {dimDesc && (
                        <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                          {dimDesc}
                        </p>
                      )}
                      <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                        {d.issue}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* 改写策略 — 可折叠 */}
      <div className="rounded-xl border border-zinc-100 bg-zinc-50/50 p-3 dark:border-zinc-800 dark:bg-zinc-900/30">
        <button
          type="button"
          onClick={() => setShowRewriteStrategy(!showRewriteStrategy)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Agent 已结合你提供的原稿、当前选题和账号定位完成传播化改写。
          </span>
          <span className="text-[11px] text-zinc-400">
            {showRewriteStrategy ? "收起" : "查看改写策略"}
          </span>
        </button>
        {showRewriteStrategy && (
          <div className="mt-3 space-y-4 border-t border-zinc-200 pt-3 dark:border-zinc-700">
            <AssetRoleCard />
            <div className="rounded-lg bg-white p-3 dark:bg-zinc-900">
              <p className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
                原稿内容
              </p>
              <div className="mt-2 whitespace-pre-line text-xs text-zinc-600 dark:text-zinc-400">
                {context.contentTask?.originalDraft || "暂无原稿内容"}
              </div>
            </div>
            <StrategyTrace
              context={context}
              appliedFeedback={context.feedbackMemory?.appliedStrategyHint}
            />
          </div>
        )}
      </div>

      {/* C. 改写方案卡片 — 视觉中心 */}
      <div className="space-y-3">
        <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">
          改写方案
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {versions.map((v: RewrittenVersion, i: number) => {
            const isSelected = v.id === context.generatedContent.selectedVersionId;
            return (
              <div
                key={v.id}
                className={`rounded-xl border-2 p-5 transition-all ${
                  isSelected
                    ? "border-blue-400 bg-blue-50 shadow-md dark:border-blue-600 dark:bg-blue-950/40"
                    : "border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-zinc-600"
                }`}
              >
                {/* 头部：方案名 + 标签 */}
                <div className="mb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-zinc-800 dark:text-zinc-100">
                      {getVersionDisplayName(v, i)}
                    </span>
                    {isSelected && (
                      <span className="rounded-full bg-blue-500 px-2.5 py-0.5 text-[11px] font-medium text-white">
                        当前选中
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                    {v.socialCurrency && (
                      <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {v.socialCurrency}
                      </span>
                    )}
                    {v.bestFor && (
                      <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-600 dark:bg-blue-950 dark:text-blue-400">
                        {v.bestFor}
                      </span>
                    )}
                  </div>
                </div>

                {/* 改写正文预览 */}
                {getVersionFullText(v) && (
                  <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-900">
                    <HighlightedContent text={getVersionFullText(v)} />
                  </div>
                )}

                {/* 这版主要修复了什么？— 压缩为 2-3 条 bullet */}
                {v.whyItWorks && (
                  <div className="mt-3 space-y-1 rounded-lg bg-white/60 p-3 dark:bg-zinc-900/60">
                    <p className="text-[11px] font-medium text-zinc-400">
                      这版主要修复了什么？
                    </p>
                    {v.whyItWorks.hook && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        · 开头：{v.whyItWorks.hook.length > 40
                          ? v.whyItWorks.hook.slice(0, 40) + "…"
                          : v.whyItWorks.hook}
                      </p>
                    )}
                    {v.whyItWorks.socialCurrency && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        · 转发：{v.whyItWorks.socialCurrency.length > 40
                          ? v.whyItWorks.socialCurrency.slice(0, 40) + "…"
                          : v.whyItWorks.socialCurrency}
                      </p>
                    )}
                    {v.whyItWorks.actionability && (
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        · 互动：{v.whyItWorks.actionability.length > 40
                          ? v.whyItWorks.actionability.slice(0, 40) + "…"
                          : v.whyItWorks.actionability}
                      </p>
                    )}
                  </div>
                )}

                {/* 选择按钮 */}
                <div className="mt-4">
                  {isSelected ? (
                    <div className="rounded-lg bg-blue-100 px-4 py-2.5 text-center text-sm font-medium text-blue-700 dark:bg-blue-900 dark:text-blue-300">
                      ✓ 已选择为当前版本
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleVersionSelection(v.id)}
                      className="w-full rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
                    >
                      选择此版本
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* D. Guided Revision Panel — 不满意这两版？ */}
      <RevisionBox
        targetModule="creativeTransformation"
        title="不满意这两版？"
        subtitle="选择你想调整的方向，Agent 会重新改写当前内容。"
        mode={runMode}
        loading={isRevisingCreative}
        onSubmit={onReviseCreative}
      />

      {/* E. 选中版本后的深度检查区 */}
      {hasUserSelectedVersion ? (
        <div className="space-y-6">
          {/* 当前方案对比 */}
          <RewriteComparisonPanel
            originalDraft={context.contentTask?.originalDraft || context.contentTask?.userDraft}
            rewrittenVersions={versions}
            selectedVersionId={context.generatedContent.selectedVersionId}
            rewriteDiffs={context.generatedContent.rewriteDiffs}
          />

          {/* 表达风险检查 */}
          <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
            <h2 className="mb-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
              表达风险检查
            </h2>
            {selectedVersion && (
              <p className="mb-3 text-xs text-zinc-400">
                检查对象：{selectedVersionDisplayName}
              </p>
            )}
            <GuardrailSectionAdapter
              context={context}
              versions={versions}
              selectedVersionId={context.generatedContent.selectedVersionId}
              onGuardrailFix={onGuardrailFix}
              runMode={runMode}
            />
          </div>

          {/* 下一步 CTA */}
          <div className="rounded-xl border-2 border-blue-300 bg-blue-50 p-5 dark:border-blue-700 dark:bg-blue-950/30">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
                  当前方案：{selectedVersionDisplayName}
                </p>
                <p className="mt-1 text-xs text-blue-500 dark:text-blue-400">
                  将基于当前成稿版本生成内容生产卡、拍摄建议和互动 CTA。
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onGenerateScript?.();
                  onNavigateToScript?.();
                }}
                disabled={isGeneratingScript}
                className="shrink-0 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400"
              >
                {isGeneratingScript ? "生成中..." : "使用当前方案生成生产卡 →"}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-6 text-center dark:border-zinc-700 dark:bg-zinc-800/30">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            请先选择一个成稿版本，再查看原稿对比、表达风险和继续生成内容生产卡。
          </p>
        </div>
      )}

      {/* 修订记录提示 */}
      {revisionMessage && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-400">
          {revisionMessage}
        </div>
      )}

      {/* Revision Memory Panel — 按模块过滤，只展示 creativeTransformation 记忆 */}
      <RevisionMemoryPanel
        revisionMemory={context.revisionMemory}
        currentModule="creativeTransformation"
        context={context}
      />
    </div>
  );
}

/* ===== GuardrailSectionAdapter — 动态 inline 检测 + 合并 mock riskFlags ===== */

type GuardrailSectionAdapterProps = {
  context: KOCContext;
  versions: RewrittenVersion[];
  selectedVersionId?: string;
  onGuardrailFix?: (updatedContext: KOCContext) => void;
  runMode: RunMode;
};

function GuardrailSectionAdapter({
  context,
  versions,
  selectedVersionId,
  onGuardrailFix,
  runMode,
}: GuardrailSectionAdapterProps) {
  const [fixingId, setFixingId] = useState<string | null>(null);
  const [hybridResult, setHybridResult] = useState<HybridGuardrailResult | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);

  const isAiMode = runMode === "ai";

  // 计算版本显示名称列表（按数组索引对齐 rewrittenVersions 位置）
  const versionLabels = useMemo(
    () => versions.map((v, i) => getVersionDisplayName(v, i)),
    [versions]
  );

  // 动态 inline 检测：仅扫描当前选中版本的完整正文
  const dynamicFlags = useMemo(() => {
    const flags: RiskFlag[] = [];
    if (!selectedVersionId || versions.length === 0) return flags;
    const selectedIndex = versions.findIndex(
      (v) => v.id === selectedVersionId
    );
    if (selectedIndex < 0) return flags;
    const version = versions[selectedIndex];
    if (!version) return flags;
    const fullText = getVersionFullText(version);
    if (!fullText) return flags;
    const path = `generatedContent.rewrittenVersions.${selectedIndex}.content`;
    const detected = scanTextForRiskWords(
      fullText,
      path,
      context.contentTask?.riskBoundary ?? []
    );
    flags.push(...detected);
    return flags;
  }, [versions, selectedVersionId, context.contentTask?.riskBoundary]);

  // 合并 context mock riskFlags + 动态检测结果，按 path+triggerText 去重
  const mergedRiskFlags = useMemo(
    () => mergeRiskFlags(
      (context.guardrail?.riskFlags ?? []).filter((f) => f.path?.includes("rewrittenVersions") || f.path?.includes("version")),
      dynamicFlags
    ),
    [context.guardrail?.riskFlags, dynamicFlags]
  );

  // 筛选仅属于当前选中版本的 keyword riskFlags
  const keywordFlags = useMemo(() => {
    if (!selectedVersionId || mergedRiskFlags.length === 0) return [];
    const selectedIndex = versions.findIndex(
      (v) => v.id === selectedVersionId
    );
    if (selectedIndex < 0) return [];
    const versionPathPrefix = `generatedContent.rewrittenVersions.${selectedIndex}.`;
    return mergedRiskFlags.filter((flag) =>
      flag.path.startsWith(versionPathPrefix)
    );
  }, [mergedRiskFlags, selectedVersionId, versions]);

  // Phase 12E: AI Mode + keyword flags 时触发 semantic review
  useEffect(() => {
    let cancelled = false;

    async function review() {
      if (!isAiMode || keywordFlags.length === 0) {
        setHybridResult(null);
        return;
      }

      const selectedIndex = versions.findIndex(
        (v) => v.id === selectedVersionId
      );
      const versionFullText =
        selectedIndex >= 0
          ? getVersionFullText(versions[selectedIndex])
          : "";

      setIsReviewing(true);
      try {
        // 注意：context 中没有 runMode 字段，runMode 不在 KOCContext 中。
        // 我们通过组件外层传入的 runMode prop 间接知道。
        // 这里简化处理：总是尝试 AI mode review（skillRunner 内部会检查 mode）。
        const result = await runHybridGuardrailReview(
          context,
          keywordFlags,
          runMode,
          versionFullText
        );
        if (!cancelled) {
          setHybridResult(result);
        }
      } catch {
        if (!cancelled) {
          setHybridResult(null);
        }
      } finally {
        if (!cancelled) {
          setIsReviewing(false);
        }
      }
    }

    review();
    return () => { cancelled = true; };
    // keywordFlags.length + selectedVersionId are the real triggers; context/versions/runMode are stable refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keywordFlags.length, selectedVersionId, isAiMode]);

  // 最终展示的 riskFlags：优先使用 hybrid result
  const finalRiskFlags = useMemo(() => {
    if (hybridResult && hybridResult.usedSemanticReview) {
      return hybridResult.finalRiskFlags;
    }
    // fallback 或 loading 中：使用 keyword flags
    return keywordFlags;
  }, [hybridResult, keywordFlags]);

  const handleFix = useCallback(
    (flag: RiskFlag) => {
      if (!onGuardrailFix) return;
      setFixingId(flag.id);
      const result = applyGuardrailFix(context, flag);
      if (result.success) {
        onGuardrailFix(result.context);
      } else {
        console.warn("[Guardrail] fix failed:", result.error);
      }
      setFixingId(null);
    },
    [context, onGuardrailFix]
  );

  // 无风险 → 安全扫描通过
  if (finalRiskFlags.length === 0) {
    return (
      <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-[11px] text-white">
            ✓
          </span>
          <p className="text-sm font-medium text-green-700 dark:text-green-300">
            安全扫描通过
          </p>
        </div>
        <p className="mt-1.5 ml-7 text-xs leading-relaxed text-green-600 dark:text-green-400">
          {isReviewing
            ? "正在进行语义复核…"
            : hybridResult?.usedSemanticReview
              ? "已通过关键词初筛和 LLM 语义复核，未发现明显绝对化承诺、结果保证或过度营销表达。"
              : "当前成稿版本未发现明显绝对化承诺、结果保证或过度营销表达。"}
        </p>
      </div>
    );
  }

  // 有风险 → 显示风险提醒
  return (
    <GuardrailNoticeSection
      riskFlags={finalRiskFlags}
      onFix={handleFix}
      fixingId={fixingId}
      versionLabels={versionLabels}
    />
  );
}
