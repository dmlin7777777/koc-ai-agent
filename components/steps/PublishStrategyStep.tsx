"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { KOCContext, ModuleRunStatus } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import { stripModuleInput, parseModuleInput } from "./moduleInputStore";
import { getScriptCacheFormat, normalizeContentFormat } from "@/lib/utils/contentFormat";
import { hasPublishMemory, selectPublishMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";

/** 从 scriptBlueprint 生成视频内容摘要 */
function buildScriptSummary(context: KOCContext): string {
  const bp = context?.generatedContent?.scriptBlueprint;
  if (!bp) return "";
  const parts: string[] = [];
  if (bp.hook) parts.push(`开头：${bp.hook}`);
  if (bp.ending) parts.push(`结尾：${bp.ending}`);
  if (bp.points?.length) {
    parts.push(`正片要点：${bp.points.map((p) => p.keyword).join("、")}`);
  }
  return parts.join(" | ") || "已有内容生产卡";
}

type PublishStrategyStepProps = {
  context: KOCContext | null;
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
  /** Phase 12A-2A: 导航到 Step 7 成长复盘 */
  onNavigateToStep?: (step: number) => void;
};

export default function PublishStrategyStep({
  context,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  onNavigateToStep,
}: PublishStrategyStepProps) {
  /** 从 moduleInputCache 恢复发布输入 */
  const publishInputData = useMemo(() => {
    return parseModuleInput<Record<string, string | string[]>>(
      context?.moduleInputCache,
      "publish"
    );
  }, [context?.moduleInputCache]);

  /** Phase 11.6: 编辑保存处理 */
  const handleItemsSaved = useCallback(
    (savedItems: UserInputItem[]) => {
      const prefix = "publish";
      const record: Record<string, string | string[]> = {};
      savedItems.forEach((item) => {
        record[item.label] = item.value ?? "";
      });
      onInputsSaved?.((ctx) => ({
        ...ctx,
        moduleInputCache: {
          ...ctx.moduleInputCache,
          [prefix]: JSON.stringify(record),
        },
        revisionMemory: {
          ...ctx.revisionMemory,
          summary: stripModuleInput(ctx.revisionMemory?.summary ?? "", prefix),
        },
      }));
    },
    [onInputsSaved]
  );

  /** 是否有 Step 5 内容生产卡结果 */
  const hasScriptBlueprint = !!(context?.generatedContent?.scriptBlueprint?.hook);
  const videoSummary = context ? buildScriptSummary(context) : "";

  /** D2: 从 activeContentItem / activeContentFormat 派生，响应切换 */
  const activeContentItemFormat = context?.activeContentId && context?.contentItems
    ? context.contentItems.find(c => c.id === context.activeContentId)?.contentFormat
    : undefined;
  const resolvedFormat = normalizeContentFormat(
    activeContentItemFormat ??
    context?.activeContentFormat ??
    publishInputData?.["内容形式"] ??
    getScriptCacheFormat(context?.moduleInputCache)
  ) as "shortVideo" | "imageText";
  const [publishingContentFormat, setPublishingContentFormat] = useState(resolvedFormat);
  const isImageText = publishingContentFormat === "imageText";

  // 当外部 context 变化时同步本地格式（不写回 context）
  useEffect(() => {
    if (resolvedFormat !== publishingContentFormat) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPublishingContentFormat(resolvedFormat);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resolvedFormat]);

  /** 计算当前 Step 6 的输入来源 */
  const currentInputSource = useMemo((): { badge: string; note: string } => {
    if (!context) return { badge: "等待输入", note: "请加载示例数据或手动填写输入内容。" };
    const manualInput = publishInputData?.["发布平台 / 场景"];
    if (hasScriptBlueprint) {
      const fmtLabel = isImageText ? "图文内容卡" : "短视频生产卡";
      return {
        badge: fmtLabel,
        note: `Agent 已读取上一阶段生成的${fmtLabel}，你可以继续调整发布偏好。`,
      };
    }
    if (manualInput) {
      return {
        badge: "用户输入",
        note: "你可以直接提供视频内容和发布偏好，Agent 会生成标题、评论引导和互动回复建议。",
      };
    }
    return {
      badge: "等待输入",
      note: "请加载示例数据或手动填写输入内容。",
    };
  }, [context, publishInputData, hasScriptBlueprint, isImageText]);

  // ====== 输入检测 ======
  const hasPublishInput = !!(publishInputData?.["发布平台 / 场景"] || hasScriptBlueprint);

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在生成发布策略",
      description: "正在基于内容生成标题建议、发布窗口和互动引导…",
      button: "生成中...",
    };
    if (!hasPublishInput && !context?.publishPlan?.titleSuggestion) return {
      title: "等待发布策略",
      description: "完成内容生产卡后，可生成发布时间、标题和互动策略。你也可以手动填写发布偏好。",
      button: "编辑信息",
    };
    if (context?.publishPlan?.titleSuggestion) return {
      title: "发布策略已生成",
      description: "已生成发布窗口、标题建议和互动方案，可查看结果或重新生成。",
      button: "重新生成发布策略",
    };
    return {
      title: "生成发布策略",
      description: "观复会基于内容生成标题建议、发布窗口和互动引导。",
      button: "开始生成策略",
    };
  })();

  /** Phase 12A-2D: 发布互动反馈记忆 */
  const showPublishFeedbackHint = useMemo(
    () => (context ? hasPublishMemory(context) : false),
    [context]
  );
  const publishMemoryForUI = useMemo(
    () => (context ? selectPublishMemoryForPrompt(context) : null),
    [context]
  );

  /** 内容形式感知的文案 */
  const contentLabel = isImageText ? "图文" : "短视频";
  const summaryLabel = isImageText ? "图文内容摘要" : "视频内容摘要";
  const summaryEmptyText = isImageText ? "描述你的图文内容主题、结构、CTA…" : "描述你的视频内容主题、结构、CTA…";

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

  const publishPlan = context.publishPlan;
  const interactionPlan = context.interactionPlan;

  const highFreqQuestions = interactionPlan?.highFrequencyQuestions ?? [];
  const replyTemplates = interactionPlan?.replyTemplates ?? [];
  const commentAvoidance = interactionPlan?.commentAvoidance ?? [];

  const publishInputItems: UserInputItem[] = [
    {
      label: summaryLabel,
      value: videoSummary || undefined,
      emptyText: summaryEmptyText,
    },
    {
      label: "发布平台 / 场景",
      value:
        (publishInputData?.["发布平台 / 场景"] as string) ??
        undefined,
      emptyText: "视频号 / 抖音 / 小红书…",
    },
    {
      label: "标题风格偏好",
      value:
        (publishInputData?.["标题风格偏好"] as string) ??
        undefined,
      emptyText: "简短直接 / 悬念式 / 干货型…",
    },
    {
      label: "发布时间偏好",
      value:
        (publishInputData?.["发布时间偏好"] as string) ??
        undefined,
      emptyText: "工作日 / 周末 / 特定时段…",
    },
    {
      label: "评论区引导目标",
      value:
        (publishInputData?.["评论区引导目标"] as string) ??
        undefined,
      emptyText: "引导讨论 / 收集反馈 / 转化到私信…",
    },
    {
      label: "私信 / 咨询引导方式",
      value:
        (publishInputData?.["私信 / 咨询引导方式"] as string) ??
        undefined,
      emptyText: "评论区引导 / 主页入口 / 留资链接…",
    },
    {
      label: "禁用表达 / 合规边界",
      value:
        (publishInputData?.["禁用表达 / 合规边界"] as string[]) ??
        context?.contentTask.riskBoundary ??
        undefined,
      emptyText: "价格承诺、政策预测…",
    },
  ];

  // Phase 11.6: 阶段性揭示
  if (!shouldRevealResult) {
    return (
      <div className="space-y-6">
        {/* 内容形式切换 — 分段控件，与 Step 5 统一 */}
        <div className="flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 dark:border-zinc-700 dark:bg-zinc-900">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">内容形式</span>
          <div className="flex rounded-lg border border-zinc-200 bg-zinc-50 p-0.5 dark:border-zinc-700 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => {
                setPublishingContentFormat("shortVideo");
                if (context.publishPlan?.titleSuggestion) {
                  onInputsSaved?.((ctx) => ({ ...ctx, activeContentFormat: "shortVideo" as const, publishPlan: { ...ctx.publishPlan, titleSuggestion: undefined, publishWindow: undefined, seedComment: undefined } }));
                } else {
                  onInputsSaved?.((ctx) => ({ ...ctx, activeContentFormat: "shortVideo" as const }));
                }
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                !isImageText
                  ? "bg-white text-zinc-800 shadow-sm dark:bg-zinc-600 dark:text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              }`}
            >
              短视频
            </button>
            <button
              type="button"
              onClick={() => {
                setPublishingContentFormat("imageText");
                if (context.publishPlan?.titleSuggestion) {
                  onInputsSaved?.((ctx) => ({ ...ctx, activeContentFormat: "imageText" as const, publishPlan: { ...ctx.publishPlan, titleSuggestion: undefined, publishWindow: undefined, seedComment: undefined } }));
                } else {
                  onInputsSaved?.((ctx) => ({ ...ctx, activeContentFormat: "imageText" as const }));
                }
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                isImageText
                  ? "bg-white text-zinc-800 shadow-sm dark:bg-zinc-600 dark:text-zinc-100"
                  : "text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              }`}
            >
              图文
            </button>
          </div>
        </div>

        <UserInputPanel
          description={isImageText
            ? "为当前图文内容生成标题、正文发布建议、评论引导和互动回复建议。"
            : "为当前短视频生成发布标题、发布时间、评论引导和互动回复建议。"}
          items={publishInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={currentInputSource.badge}
          sourceNote={currentInputSource.note}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            publishPlan: {
              ...ctx.publishPlan,
              publishWindow: ctx.publishPlan.publishWindow || "工作日 18:00-21:00",
            },
            moduleInputCache: {
              ...ctx.moduleInputCache,
              publish: JSON.stringify({
                "标题风格偏好": "信息差 + 实用价值",
                "评论区引导目标": "引导用户分享自己的经验，建立讨论区",
                "私信 / 咨询引导方式": "评论区留言获取自查清单",
                "发布时间偏好": "工作日 18:00-21:00",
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
          onRunAction={hasPublishInput ? onRun : undefined}
        />
      </div>
    );
  }

  // ====== 空结果 guard：moduleStatus === "done" 但无 publishPlan.titleSuggestion → 降级为 error ======
  const isEmptyDone =
    moduleStatus === "done" && !publishPlan?.titleSuggestion;
  const effectiveStatus = isEmptyDone ? "error" : moduleStatus;

  return (
    <div className="space-y-6">
      {/* 你提供的发布要求 */}
            {/* 空结果提示：done 但无 titleSuggestion — 对齐 Step 5/7 的 false done guard */}
            {isEmptyDone && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
                <p className="font-medium">⚠️ 发布互动结果为空</p>
                <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                  请点击下方按钮重新生成发布互动建议。
                </p>
              </div>
            )}
            <UserInputPanel
                description={isImageText
                  ? "为当前图文内容生成标题、正文发布建议、评论引导和互动回复建议。"
                  : "为当前短视频生成发布标题、发布时间、评论引导和互动回复建议。"}
                items={publishInputItems}
                editable={!!onInputsSaved}
                showDirtyBadge={showDirtyBadge}
                onSave={onInputsSaved ? handleItemsSaved : undefined}
                sourceBadge={currentInputSource.badge}
                sourceNote={currentInputSource.note}
            />

            {/* Phase 12A-2D: 发布互动反馈提示 */}
            {showPublishFeedbackHint && publishMemoryForUI && (
              <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
                <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
                  ✨ 已读取上轮反馈：可用于优化发布与互动策略
                </p>
                {publishMemoryForUI.commentKeywords.length > 0 && (
                  <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
                    评论高频词：{publishMemoryForUI.commentKeywords.join("、")}
                  </p>
                )}
                {publishMemoryForUI.audienceReactionInsights.length > 0 && (
                  <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
                    {publishMemoryForUI.audienceReactionInsights.slice(0, 2).join("；")}
                  </p>
                )}
              </div>
            )}

            {/* 发布策略卡片 */}
            <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
                <h2 className="mb-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
                    发布互动
                </h2>
                <p className="mb-4 text-xs text-zinc-400 dark:text-zinc-500">
                    当前内容形式：{isImageText ? "图文" : "短视频"}
                </p>

                <div className="space-y-4">
                    {/* 标题与封面 / 图文标题 + 首图标题 */}
                    {publishPlan.titleSuggestion && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                {isImageText ? "图文标题" : "标题与封面"}
                            </p>
                            {Array.isArray(publishPlan.titleSuggestion) ? (
                                <ol className="mt-1 space-y-1">
                                    {publishPlan.titleSuggestion.map((title, i) => (
                                        <li key={`title-${i}`} className="rounded-lg bg-yellow-50 p-2 text-sm text-zinc-700 dark:bg-yellow-950 dark:text-zinc-300">
                                            {isImageText && i === 0 ? `首图标题：${title}` : title}
                                        </li>
                                    ))}
                                </ol>
                            ) : (
                                <p className="mt-1 rounded-lg bg-yellow-50 p-2 text-sm text-zinc-700 dark:bg-yellow-950 dark:text-zinc-300">
                                    {publishPlan.titleSuggestion}
                                </p>
                            )}
                        </div>
                    )}

                    {/* 发布时间建议 */}
                    {publishPlan.publishWindow && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                发布时间建议
                            </p>
                            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                                {publishPlan.publishWindow}
                            </p>
                        </div>
                    )}

                    {/* 评论区引导 / 正文导读（图文） */}
                    {isImageText && publishPlan.interactionPrompt && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                正文导读
                            </p>
                            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                                {publishPlan.interactionPrompt}
                            </p>
                        </div>
                    )}

                    {/* 评论区引导 / 收藏转发引导（图文） */}
                    {isImageText ? (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                收藏 / 转发引导
                            </p>
                            <p className="text-xs text-zinc-500 dark:text-zinc-400">
                                图文内容适合引导收藏与转发，建议在正文末或评论区首条发起。
                            </p>
                        </div>
                    ) : (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                评论区引导
                            </p>
                            {publishPlan.interactionPrompt && (
                                <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                                    {publishPlan.interactionPrompt}
                                </p>
                            )}
                        </div>
                    )}

                    {/* 置顶评论 / 评论区问题（图文） */}
                    {publishPlan.seedComment && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                {isImageText ? "评论区问题" : "置顶评论"}
                            </p>
                            <p className="mt-1 rounded-lg bg-green-50 p-2 text-sm text-zinc-700 dark:bg-green-950 dark:text-zinc-300">
                                {publishPlan.seedComment}
                            </p>
                        </div>
                    )}

                    {/* 私信 / 咨询承接 */}
                    {publishPlan.privateDomainSuggestion && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                私信 / 咨询承接
                            </p>
                            <p className="mt-1 rounded-lg bg-blue-50 p-2 text-sm text-zinc-700 dark:bg-blue-950 dark:text-zinc-300">
                                {publishPlan.privateDomainSuggestion}
                            </p>
                        </div>
                    )}

                    {/* 合规边界 */}
                    {publishPlan.riskWarnings && publishPlan.riskWarnings.length > 0 && (
                        <div>
                            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                                合规边界
                            </p>
                            <ul className="mt-1 space-y-0.5">
                                {publishPlan.riskWarnings.map((rw, i) => (
                                    <li key={i} className="text-xs text-amber-600 dark:text-amber-400">• {rw}</li>
                                ))}
                            </ul>
                        </div>
                    )}


                    {/* Phase 11.8: 发布风险提醒 */}
                    {publishPlan.riskWarnings && publishPlan.riskWarnings.length > 0 && (
                        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-950">
                            <p className="mb-1 text-xs font-medium text-orange-700 dark:text-orange-400">
                                发布风险提醒
                            </p>
                            <ul className="space-y-1">
                                {publishPlan.riskWarnings.map((warn, i) => (
                                    <li key={i} className="text-xs text-orange-600 dark:text-orange-300">
                                        • {warn}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>

            {/* 互动运营卡片 */}
            <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
                <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
                    互动运营
                </h2>

                <div className="space-y-4">
                    {/* 高频问题 */}
                    {highFreqQuestions.length > 0 && (
                        <div>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
                                高频问题 & 回答
                            </p>
                            <div className="space-y-2">
                                {highFreqQuestions.map((item, i) => (
                                    <div
                                        key={i}
                                        className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800"
                                    >
                                        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                                            Q: {item.question}
                                        </p>
                                        <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                                            A: {item.answer}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 回复模板 */}
                    {replyTemplates.length > 0 && (
                        <div>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
                                评论回复模板
                            </p>
                            <div className="space-y-2">
                                {replyTemplates.map((template, i) => (
                                    <div
                                        key={i}
                                        className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800"
                                    >
                                        <p className="text-xs text-zinc-700 dark:text-zinc-300">
                                            {template}
                                        </p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* 规避内容 */}
                    {commentAvoidance.length > 0 && (
                        <div>
                            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-zinc-400">
                                规避话题
                            </p>
                            <div className="flex flex-wrap gap-2">
                                {commentAvoidance.map((avoid, i) => (
                                    <span
                                        key={i}
                                        className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-400"
                                    >
                                        {avoid}
                                    </span>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Phase 11.8: 互动风险提醒 */}
                    {interactionPlan?.riskWarnings && interactionPlan.riskWarnings.length > 0 && (
                        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-950">
                            <p className="mb-1 text-xs font-medium text-orange-700 dark:text-orange-400">
                                互动风险提醒
                            </p>
                            <ul className="space-y-1">
                                {interactionPlan.riskWarnings.map((warn, i) => (
                                    <li key={i} className="text-xs text-orange-600 dark:text-orange-300">
                                        • {warn}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            </div>

            {/* Phase 12A-2A: Step 6 → Step 7 CTA — 进入成长复盘 */}
            {onNavigateToStep && moduleStatus === "done" && (
              <div className="rounded-xl border border-teal-200 bg-teal-50 p-5 dark:border-teal-800 dark:bg-teal-950">
                <h2 className="mb-2 text-lg font-semibold text-teal-800 dark:text-teal-200">进入成长复盘</h2>
                <p className="mb-3 text-sm text-teal-700 dark:text-teal-300">
                  基于发布策略、互动建议和手动反馈，整理下一轮内容优化方向。
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateToStep(6)}
                  className="rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:hover:bg-teal-400"
                >
                  进入成长复盘 →
                </button>
                <p className="mt-2 text-xs text-teal-500 dark:text-teal-400">
                  点击只导航到成长复盘，不自动生成。不读取真实平台数据。
                </p>
              </div>
            )}
        </div>
    );
}
