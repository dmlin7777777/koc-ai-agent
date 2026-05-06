"use client";

import { useState, useCallback, useEffect, useMemo } from "react";
import { stripModuleInput, parseModuleInput } from "./moduleInputStore";
import type { KOCContext, RunMode, ModuleRunStatus, GuidedRevisionSubmission, ContentFormat } from "@/types/koc";
import type { RiskFlag } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import RevisionBox from "@/components/revision/RevisionBox";
import RevisionMemoryPanel from "@/components/revision/RevisionMemoryPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import StrategyTrace from "@/components/workspace/StrategyTrace";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import {
  GuardrailNoticeSection,
  scanTextForRiskWords,
  mergeRiskFlags,
} from "@/components/guardrail/GuardrailNoticeSection";
import { applyGuardrailFix } from "@/lib/guardrail/applyGuardrailFix";
import { hasScriptMemory, selectScriptMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";

type ScriptBlueprintStepProps = {
  context: KOCContext | null;
  runMode: RunMode;
  onReviseScript: (submission: GuidedRevisionSubmission) => Promise<void>;
  isRevisingScript: boolean;
  revisionMessage: string | null;
  onGenerateScript?: () => Promise<void> | void;
  isGeneratingScript?: boolean;
  onNavigateToPublish?: () => void;
  /** Guardrail 一键采纳后更新 context */
  onGuardrailFix?: (updatedContext: KOCContext) => void;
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
};

type ShotSuggestion = {
  howToShoot: string;
  subtitleFocus: string;
  brollSuggestion: string;
};

function getDefaultShotSuggestion(index: number): ShotSuggestion {
  const suggestions: ShotSuggestion[] = [
    {
      howToShoot: "拍摄关键资料或关键词特写，画面上圈出重点。",
      subtitleFocus: "先看清这个关键词",
      brollSuggestion: "资料局部 / 场景外景 / 相关截图",
    },
    {
      howToShoot: "用动作演示或前后对比，展示用户实际该怎么做。",
      subtitleFocus: "不要只听解释，自己再确认一遍",
      brollSuggestion: "现场动作 / 对比镜头 / 检查细节",
    },
    {
      howToShoot: "拍摄相关资料或关键词特写，强化风险提醒。",
      subtitleFocus: "确认之前，把这件事写清楚",
      brollSuggestion: "关键局部 / 手指点出关键词 / 风险场景",
    },
  ];
  return (
    suggestions[index] ?? {
      howToShoot: "用一个具体场景承接观点，让观众能快速代入。",
      subtitleFocus: "把这个点讲清楚",
      brollSuggestion: "场景补充 / 操作演示 / 关键词特写",
    }
  );
}

export default function ScriptBlueprintStep({
  context,
  runMode,
  onReviseScript,
  isRevisingScript,
  revisionMessage,
  onGenerateScript,
  isGeneratingScript,
  onNavigateToPublish,
  onGuardrailFix,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
}: ScriptBlueprintStepProps) {
  /** 从 moduleInputCache 恢复 Script 输入 */
  const scriptInputData = useMemo(() => {
    return parseModuleInput<Record<string, string | string[]>>(
      context?.moduleInputCache,
      "script"
    );
  }, [context?.moduleInputCache]);

  const cachedFormatKey = scriptInputData?.["内容形式"];

  const activeContentItemFormat = context?.activeContentId && context?.contentItems
    ? context.contentItems.find(c => c.id === context.activeContentId)?.contentFormat
    : undefined;

  /** Phase 12G+D2: 内容形式 — 优先级 activeContentItem > context > inputCache */
  const initialFormat = useMemo((): ContentFormat => {
    if (activeContentItemFormat === "imageText" || activeContentItemFormat === "shortVideo") return activeContentItemFormat;
    if (context?.activeContentFormat) return context.activeContentFormat;
    if (cachedFormatKey === "imageText" || cachedFormatKey === "shortVideo") return cachedFormatKey;
    if (cachedFormatKey === "图文") return "imageText";
    if (cachedFormatKey === "短视频") return "shortVideo";
    return "shortVideo";
  }, [activeContentItemFormat, context?.activeContentFormat, cachedFormatKey]);
  const [contentFormat, setContentFormat] = useState<ContentFormat>(initialFormat);
  const [formatChanged, setFormatChanged] = useState(false);
  const isImageText = contentFormat === "imageText";

  // 当 scriptInputData 外部变化时同步（例如载入示例数据后重置）
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => {
    if (!cachedFormatKey) return;
    const cached = cachedFormatKey;
    const resolved: ContentFormat = cached === "图文" || cached === "imageText" ? "imageText" : cached === "短视频" || cached === "shortVideo" ? "shortVideo" : contentFormat;
    if (resolved === contentFormat) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setContentFormat(resolved);
    setFormatChanged(false);
  }, [cachedFormatKey, contentFormat]);

  /** 用户切换内容形式控件 */
  const handleFormatChange = useCallback(
    (newFormat: ContentFormat) => {
      if (newFormat === contentFormat) return;
      setContentFormat(newFormat);
      setFormatChanged(true);

      // 持久化到 moduleInputCache
      const existing = scriptInputData ?? {};
      const updated = { ...existing, "内容形式": newFormat };
      onInputsSaved?.((ctx) => ({
        ...ctx,
        activeContentFormat: newFormat,
        moduleInputCache: {
          ...ctx.moduleInputCache,
          script: JSON.stringify(updated),
        },
        revisionMemory: {
          ...ctx.revisionMemory,
          summary: stripModuleInput(ctx.revisionMemory?.summary ?? "", "script"),
        },
        generatedContent: {
          ...ctx.generatedContent,
          scriptBlueprint: undefined,
        },
      }));
    },
    [contentFormat, scriptInputData, onInputsSaved]
  );

  const handleItemsSaved = useCallback(
    (savedItems: UserInputItem[]) => {
      const record: Record<string, string | string[]> = {};
      savedItems.forEach((item) => {
        record[item.label] = item.value ?? "";
      });
      onInputsSaved?.((ctx) => ({
        ...ctx,
        moduleInputCache: {
          ...ctx.moduleInputCache,
          script: JSON.stringify(record),
        },
        revisionMemory: {
          ...ctx.revisionMemory,
          summary: stripModuleInput(ctx.revisionMemory?.summary ?? "", "script"),
        },
      }));
    },
    [onInputsSaved]
  );

  // Phase 11.10: 检测是否是选题变更后进入 Step 5（beforeDiagnostics 为空说明 Step 4 未生成新数据）
  const isTopicChangedButNoRewrite = useMemo(() => {
    if (!context) return false;
    return (
      context.contentTask?.selectedTopicId != null &&
      (!context.generatedContent?.rewrittenVersions ||
        context.generatedContent.rewrittenVersions.length === 0)
    );
  }, [context]);

  /** Phase 12A-2D: 脚本执行反馈记忆 */
  const showScriptFeedbackHint = useMemo(
    () => (context ? hasScriptMemory(context) : false),
    [context]
  );
  const scriptMemoryForUI = useMemo(
    () => (context ? selectScriptMemoryForPrompt(context) : null),
    [context]
  );

  /** 计算当前 Step 5 的输入来源 */
  const currentInputSource = useMemo((): { badge: string; note: string } => {
    if (!context) return { badge: "等待输入", note: "请加载示例数据或手动填写输入内容。" };
    const hasManualInput = !!scriptInputData?.["已有文案 / 口播稿"] || !!scriptInputData?.["已有文案"];
    const hasSelectedVersion =
      context.generatedContent.selectedVersionId &&
      context.generatedContent.rewrittenVersions?.some(
        (v) => v.id === context.generatedContent.selectedVersionId
      );
    const hasSelectedTopic = !!context.contentTask?.selectedTopicId;

    if (hasSelectedVersion) {
      return {
        badge: "已选改写版本",
        note: "Agent 已读取你选择的改写版本，并将其整理成可发布的内容结构。你也可以继续补充素材或表达偏好。",
      };
    }
    if (hasManualInput) {
      return {
        badge: "用户输入",
        note: "Agent 将基于你手动提供的内容生成内容生产卡。",
      };
    }
    if (hasSelectedTopic) {
      return {
        badge: "今日选题",
        note: "Agent 将基于当前选题生成内容生产卡。你也可以粘贴已有文案或补充素材说明。",
      };
    }
    return {
      badge: "等待输入",
      note: "请加载示例数据或手动填写输入内容。",
    };
  }, [context, scriptInputData]);

  /** UserInputPanel 描述：只做面板功能说明，来源信息由 sourceNote 承载 */
  const userInputDescription = useMemo(() => {
    if (isImageText) {
      return "整理成适合图文发布的标题、正文结构、配图建议和评论引导。";
    }
    return "把当前可用内容输入整理成可拍摄的视频结构。你可以基于前面生成的内容，也可以直接粘贴已有文案或素材说明。";
  }, [isImageText]);

  // ====== 输入检测 ======
  const hasScriptInput = !!(scriptInputData?.["已有文案 / 口播稿"] || scriptInputData?.["已有文案"] || context?.contentTask?.selectedTopicId);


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

  const blueprint = context.generatedContent.scriptBlueprint;

  // ====== 输入检测 ======
  const hasBlueprint = !!(blueprint?.hook && (blueprint?.points?.length ?? 0) > 0);

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在生成内容生产卡",
      description: "正在整理当前内容为可拍摄或可发布的生产结构…",
      button: "生成中...",
    };
    if (!hasScriptInput && !hasBlueprint) return {
      title: "等待内容生产卡",
      description: "完成内容成稿后，可生成拍摄脚本或图文生产卡。你也可以直接粘贴已有文案。",
      button: "编辑信息",
    };
    if (hasBlueprint) return {
      title: "内容生产卡已完成",
      description: "已生成内容生产卡，可查看结果或重新生成。",
      button: "重新生成内容生产卡",
    };
    return {
      title: "生成内容生产卡",
      description: "观复会整理当前内容为可拍摄或可发布的生产结构。",
      button: "开始生成",
    };
  })();

  /** 内容形式感知的文本 */
  const taskTitle = isImageText ? "生成图文内容卡" : "生成短视频生产卡";
  const cardTitle = isImageText ? "图文内容卡" : "短视频生产卡";
  const noBlueprintHintText = isImageText
    ? "填写上方内容输入后，点击下方按钮生成图文内容卡。也可先使用默认内容生成再编辑。"
    : `填写上方内容输入后，点击下方按钮生成${cardTitle}。也可先使用默认内容生成再编辑。`;
  const noBlueprintErrorText = isImageText
    ? "当前模块状态为已完成，但图文内容卡尚未生成。请点击下方按钮重新生成。"
    : `当前模块状态为已完成，但${cardTitle}尚未生成。请点击下方按钮重新生成。`;

  /** Phase 12H: 智能默认值 — 从 context 派生，避免 "未填写" 堆叠 */
  const selectedRewriteVersion = context.generatedContent.selectedVersionId
    ? context.generatedContent.rewrittenVersions?.find(
        (v) => v.id === context.generatedContent.selectedVersionId
      )
    : undefined;
  const versionPreview = selectedRewriteVersion
    ? `${selectedRewriteVersion.label}（${selectedRewriteVersion.socialCurrency}）`
    : "";

  /** 构建脚本输入 items（不含内容形式，由自定义控件替代） */
  const scriptInputItems: UserInputItem[] = [
    {
      label: isImageText ? "已有文案 / 图文草稿" : "已有文案 / 口播稿",
      value:
        (scriptInputData?.["已有文案 / 口播稿"] as string) ||
        (scriptInputData?.["已有文案"] as string) ||
        versionPreview ||
        undefined,
      emptyText: versionPreview ? `改写版本：${versionPreview}` : "可选补充，不填写也可基于当前选题生成",
    },
    {
      label: "素材说明",
      value:
        (scriptInputData?.["素材说明"] as string) ??
        undefined,
      emptyText: "可用的图片、视频片段、参考链接…",
    },
    {
      label: isImageText ? "图文目标" : "拍摄目标",
      value:
        (scriptInputData?.["拍摄目标"] as string) ||
        (scriptInputData?.["图文目标"] as string) ||
        undefined,
      emptyText: isImageText ? "希望图文达到什么效果…" : "希望视频达到什么效果…",
    },
    {
      label: "目标受众",
      value:
        (scriptInputData?.["目标受众"] as string) ??
        context.creatorProfile?.targetAudience ??
        undefined,
      emptyText: "这个内容主要给谁看…",
    },
    {
      label: isImageText ? "希望图文结构" : "希望视频结构",
      value:
        (scriptInputData?.["希望视频结构"] as string) ||
        (scriptInputData?.["希望图文结构"] as string) ||
        undefined,
      emptyText: "开头 / 正片 / 收尾的偏好…",
    },
    {
      label: "风险边界",
      value:
        (scriptInputData?.["风险边界"] as string[]) ?? context?.contentTask.riskBoundary ?? [],
    },
  ];

  /** 内容形式切换控件 — 内联分段控件 */
  const formatSwitcher = (
    <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-900">
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">内容形式</span>
      <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
        <button
          type="button"
          onClick={() => handleFormatChange("shortVideo")}
          className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
            contentFormat === "shortVideo"
              ? "bg-white text-zinc-800 shadow-sm dark:bg-zinc-600 dark:text-zinc-100"
              : "text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
          }`}
        >
          短视频
        </button>
        <button
          type="button"
          onClick={() => handleFormatChange("imageText")}
          className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
            contentFormat === "imageText"
              ? "bg-white text-zinc-800 shadow-sm dark:bg-zinc-600 dark:text-zinc-100"
              : "text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
          }`}
        >
          图文
        </button>
      </div>
      {formatChanged && (
        <span className="text-[11px] text-amber-600 dark:text-amber-400">
          内容形式已切换，请重新生成内容生产卡。
        </span>
      )}
    </div>
  );

  if (!shouldRevealResult) {
    return (
      <div className="space-y-6">
        {formatSwitcher}
        <UserInputPanel
          description={userInputDescription}
          items={scriptInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={currentInputSource.badge}
          sourceNote={currentInputSource.note}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            moduleInputCache: {
              ...ctx.moduleInputCache,
              script: JSON.stringify({
                "内容形式": contentFormat,
                "内容摘要": contentFormat === "shortVideo"
                  ? "拆解二手房合同中容易忽略的关键条款，帮首套房买家避坑"
                  : "梳理二手房合同关键条款的自查清单，适合图文阅读",
                "已有文案 / 口播稿": contentFormat === "shortVideo"
                  ? "买二手房签合同的时候，大家一定要小心看清楚几个关键条款。首先，交付标准很重要..."
                  : "买二手房签合同，这四个字要注意：按现状交付、违约条款、税费承担、户口迁出。",
              }),
            },
          }))}
        />
        <AgentWorkStatusPanel
          status={moduleStatus}
          config={{
            taskTitle: actionCardConfig.title,
            taskDescription: actionCardConfig.description,
            runningSteps: workStatusConfig?.runningSteps ?? [],
            completedOutputs: [],
            actionButtonLabel: workStatusConfig?.actionButtonLabel ?? actionCardConfig.button,
          }}
          onRunAction={hasScriptInput ? onRun : undefined}
        />
      </div>
    );
  }

  // 没有 blueprint 时的空状态
  // H4: 当 moduleStatus === "done" 但 blueprint 不存在时，降级为 error 显示
  // 避免 AgentWorkStatusPanel 显示"已完成"但无实际结果
  if (!blueprint) {
    const emptyDisplayStatus: ModuleRunStatus =
      moduleStatus === "done" ? "error" : moduleStatus;
    return (
        <div className="space-y-6">
        <AgentWorkStatusPanel
          status={emptyDisplayStatus}
          config={
            workStatusConfig ?? {
              taskTitle: taskTitle,
              taskDescription: "Agent 正在等待生产卡生成…",
              runningSteps: [],
              completedOutputs: [],
              actionButtonLabel: "开始生成",
            }
          }
        />

        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
          <div className="text-center">
            {/* 当前输入来源信息 */}
            <div className="mb-4 inline-flex items-center gap-1 rounded-md bg-zinc-100 px-3 py-1 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
              当前输入来源：{currentInputSource.badge}
            </div>

            {/* 提示：多来源数据状态 */}
            {!context.contentTask?.selectedTopicId && !scriptInputData?.["已有文案 / 口播稿"] && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <p className="font-medium">暂无内容输入</p>
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                  你可以直接在上方填写已有文案或素材说明，也可以先回到今日选题模块选择内容主题。
                  当前 Step 5 不强制要求完成上一模块。
                </p>
              </div>
            )}

            {/* Phase 11.10: 选题变更但未在 Step 4 生成新内容时的提示 */}
            {isTopicChangedButNoRewrite && (
              <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <p className="font-medium">选题已变更，内容成稿未同步</p>
                <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                  当前选中的选题已切换，但内容成稿模块尚未为该选题生成改写内容。
                  你可以先在上方粘贴已有文案，也可以回到「内容成稿」模块生成改写版本。
                </p>
              </div>
            )}

            {moduleStatus === "done" ? (
              /* 模块标记已完成但缺少产出 → 旧 bug 或异常状态，提示用户重新生成 */
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-left text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
                <p className="font-medium">⚠️ 存在异常状态</p>
                <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                  {noBlueprintErrorText}
                </p>
              </div>
            ) : (
              <p className="text-sm text-zinc-500 dark:text-zinc-400">
                {noBlueprintHintText}
              </p>
            )}
            <button
              type="button"
              onClick={() => onGenerateScript?.()}
              disabled={!onGenerateScript || isGeneratingScript}
              className="mt-4 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              {isGeneratingScript ? "生成中..." : isImageText ? "生成图文内容卡" : "生成短视频生产卡"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {formatSwitcher}
      {/* 你提供的素材与要求 */}
      <UserInputPanel
        description={userInputDescription}
        items={scriptInputItems}
        editable={!!onInputsSaved}
        showDirtyBadge={showDirtyBadge}
        onSave={onInputsSaved ? handleItemsSaved : undefined}
        sourceBadge={currentInputSource.badge}
        sourceNote={currentInputSource.note}
        onLoadExample={() => onInputsSaved?.((ctx) => ({
          ...ctx,
          moduleInputCache: {
            ...ctx.moduleInputCache,
            script: JSON.stringify({
              "内容形式": contentFormat,
              "内容摘要": contentFormat === "shortVideo"
                ? "拆解二手房合同中容易忽略的关键条款，帮首套房买家避坑"
                : "梳理二手房合同关键条款的自查清单，适合图文阅读",
              "已有文案 / 口播稿": contentFormat === "shortVideo"
                ? "买二手房签合同的时候，大家一定要小心看清楚几个关键条款。首先，交付标准很重要..."
                : "买二手房签合同，这四个字要注意：按现状交付、违约条款、税费承担、户口迁出。",
            }),
          },
        }))}
      />

{/* Phase 12A-2D: 脚本执行反馈提示 */}
      {showScriptFeedbackHint && scriptMemoryForUI && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
            ✨ 已读取上轮反馈：可用于优化脚本结构和拍摄执行
          </p>
          {scriptMemoryForUI.nextExperimentSuggestions.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {scriptMemoryForUI.nextExperimentSuggestions.slice(0, 2).join("；")}
            </p>
          )}
          {scriptMemoryForUI.contentStyleRecommendations.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {scriptMemoryForUI.contentStyleRecommendations.slice(0, 2).join("；")}
            </p>
          )}
        </div>
      )}

      {/* {cardTitle} 主体 */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
        <h2 className="mb-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
          {cardTitle}
        </h2>
        <p className="mb-2 text-sm text-zinc-500 dark:text-zinc-400">
          {isImageText
            ? "按这张卡完成标题、正文结构、配图和互动引导。"
            : "不用背逐字稿，按这张卡完成拍摄、字幕和收尾。"}
        </p>

        {/* 当前输入来源信息 */}
        <div className="mb-6 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
          <span>当前输入来源：</span>
          <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            {currentInputSource.badge}
          </span>
        </div>

        {/* 开头 3 秒 / 图文封面 */}
        <section className="mb-8">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
            {isImageText ? "封面 / 首图文案" : "开头 3 秒"}
          </p>
          <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 dark:border-yellow-800 dark:bg-yellow-950/40">
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-yellow-700 dark:text-yellow-400">
                  {isImageText ? "封面文案" : "口播提示"}
                </p>
                <p className="mt-1 text-sm font-medium text-zinc-800 dark:text-zinc-200">
                  {blueprint.hook}
                </p>
              </div>
              {isImageText ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">配图建议</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      {blueprint.suggestedVisual || "可用真实场景照或资料截图，突出核心问题。"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">目的</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      首图先抛出问题或场景，让读者愿意继续滑动阅读。
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">画面建议</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">本人出镜，直接进入问题场景。</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">字幕重点</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">先抛出核心问题，让观众想继续看</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">目的</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">前 3 秒先抛出冲突，让观众愿意继续看。</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 正片结构 / 正文结构 */}
        {blueprint.points.length > 0 && (
          <section className="mb-8">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
              {isImageText ? "正文结构" : "正片结构"}
            </p>
            <div className="space-y-4">
              {blueprint.points.map((point, i) => {
                const shot = getDefaultShotSuggestion(i);
                return (
                  <div
                    key={i}
                    className="rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800"
                  >
                    <p className="mb-3 text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                      {String(i + 1).padStart(2, "0")}｜{point.keyword}
                    </p>
                    <div className="grid gap-y-2.5">
                      <div className="flex gap-2">
                        <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">
                          {isImageText ? "重点内容" : "你要讲什么"}
                        </span>
                        <span className="text-xs text-zinc-700 dark:text-zinc-300">
                          {point.explanation}
                        </span>
                      </div>
                      {isImageText ? (
                        <>
                          <div className="flex gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">配图建议</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-400">
                              {shot.brollSuggestion}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">怎么拍</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-400">{shot.howToShoot}</span>
                          </div>
                          <div className="flex gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">字幕重点</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-400">{shot.subtitleFocus}</span>
                          </div>
                          <div className="flex gap-2">
                            <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">补充画面</span>
                            <span className="text-xs text-zinc-600 dark:text-zinc-400">{shot.brollSuggestion}</span>
                          </div>
                        </>
                      )}
                      <div className="flex gap-2">
                        <span className="shrink-0 text-[11px] font-medium text-zinc-400 w-20">
                          {isImageText ? "读者收获" : "观众会记住什么"}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {point.userPerception}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 收尾互动 / 结尾与互动 */}
        <section>
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-zinc-400">
            {isImageText ? "结尾与互动" : "收尾互动"}
          </p>
          <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800">
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">
                  {isImageText ? "结尾文案" : "收口口播"}
                </p>
                <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                  {blueprint.ending}
                </p>
              </div>
              {isImageText ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">评论引导</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      邀请读者分享自己的相关经历，或在评论区告诉你他们的具体情况。
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">CTA 建议</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                      引导收藏、转发给有需要的朋友。
                    </p>
                  </div>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">互动引导</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">邀请观众分享自己的相关经历，或在评论区告诉你他们的具体情况。</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">结尾画面建议</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">本人回到镜头前，用一句话总结视频核心观点。</p>
                  </div>
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wide text-zinc-400">结尾字幕</p>
                    <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">更多详情｜收藏备用｜欢迎评论</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Strategy Trace */}
      <StrategyTrace
        context={context}
        appliedFeedback={context.feedbackMemory?.appliedStrategyHint}
      />

      {/* Guardrail 表达风险提醒 — 渲染层 inline 检测（扫描 hook / points / ending） */}
      {blueprint && (
        <GuardrailSectionAdapter
          context={context}
          blueprint={blueprint}
          onGuardrailFix={onGuardrailFix}
        />
      )}

      {/* 修订记录提示 */}
      {revisionMessage && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-400">
          {revisionMessage}
        </div>
      )}

      {/* Revision Box — Step 5 专属文案，选项使用默认 SCRIPT_GUIDED_OPTIONS */}
      <RevisionBox
        targetModule="scriptBlueprint"
        mode={runMode}
        loading={isRevisingScript}
        onSubmit={onReviseScript}
      />

      {/* Revision Memory Panel — 按模块过滤，只展示 scriptBlueprint 记忆 */}
      <RevisionMemoryPanel
        revisionMemory={context.revisionMemory}
        currentModule="scriptBlueprint"
        context={context}
      />

      {/* 推荐操作 CTA */}
      <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
          推荐操作：进入发布与互动模块生成发布策略。
        </p>
        <button
          type="button"
          onClick={() => onNavigateToPublish?.()}
          className="mt-3 rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          进入发布与互动
        </button>
      </div>
    </div>
  );
}

/* ===== GuardrailSectionAdapter — ScriptBlueprint 动态 inline 检测 ===== */

type ScriptGuardrailAdapterProps = {
  context: KOCContext;
  blueprint: NonNullable<KOCContext["generatedContent"]["scriptBlueprint"]>;
  onGuardrailFix?: (updatedContext: KOCContext) => void;
};

function GuardrailSectionAdapter({
  context,
  blueprint,
  onGuardrailFix,
}: ScriptGuardrailAdapterProps) {
  const [fixingId, setFixingId] = useState<string | null>(null);

  // 扫描 scriptBlueprint 的所有文本字段
  const dynamicFlags = useMemo(() => {
    const flags: RiskFlag[] = [];

    // hook
    if (blueprint.hook) {
      flags.push(
        ...scanTextForRiskWords(
          blueprint.hook,
          "generatedContent.scriptBlueprint.hook"
        )
      );
    }

    // ending
    if (blueprint.ending) {
      flags.push(
        ...scanTextForRiskWords(
          blueprint.ending,
          "generatedContent.scriptBlueprint.ending"
        )
      );
    }

    // points: keyword / explanation / userPerception
    if (blueprint.points) {
      blueprint.points.forEach((point, i) => {
        if (point.keyword) {
          flags.push(
            ...scanTextForRiskWords(
              point.keyword,
              `generatedContent.scriptBlueprint.points.${i}.keyword`
            )
          );
        }
        if (point.explanation) {
          flags.push(
            ...scanTextForRiskWords(
              point.explanation,
              `generatedContent.scriptBlueprint.points.${i}.explanation`
            )
          );
        }
        if (point.userPerception) {
          flags.push(
            ...scanTextForRiskWords(
              point.userPerception,
              `generatedContent.scriptBlueprint.points.${i}.userPerception`
            )
          );
        }
      });
    }

    return flags;
  }, [blueprint]);

  // 合并 context.guardrail.riskFlags（仅 Step 5 路径）+ dynamicFlags
  const mergedFlags = useMemo(
    () => mergeRiskFlags(
      (context.guardrail?.riskFlags ?? []).filter((f) => f.path?.includes("scriptBlueprint")),
      dynamicFlags
    ),
    [context.guardrail?.riskFlags, dynamicFlags]
  );

  const handleFix = useCallback(
    (flag: RiskFlag) => {
      if (!onGuardrailFix) return;
      setFixingId(flag.id);
      const result = applyGuardrailFix(context, flag);
      if (result.success) {
        onGuardrailFix(result.context);
      } else {
        console.warn("[Guardrail] ScriptBlueprintStep fix failed:", result.error);
      }
      setFixingId(null);
    },
    [context, onGuardrailFix]
  );

  if (mergedFlags.length === 0) return null;

  return (
    <GuardrailNoticeSection
      riskFlags={mergedFlags}
      onFix={handleFix}
      fixingId={fixingId}
    />
  );
}
