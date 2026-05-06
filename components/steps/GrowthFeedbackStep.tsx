"use client";

import { useCallback, useMemo, useState } from "react";
import type { KOCContext, ModuleRunStatus, PerformanceMetrics } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import { stripModuleInput, parseModuleInput } from "./moduleInputStore";

type GrowthFeedbackStepProps = {
  context: KOCContext | null;
  onApplyFeedbackHint?: () => Promise<void> | void;
  isApplyingFeedback?: boolean;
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
  /** 导航到指定步骤（仅导航，不自动生成） */
  onNavigateToStep?: (step: number) => void;
};

export default function GrowthFeedbackStep({
  context,
  onApplyFeedbackHint,
  isApplyingFeedback,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  onNavigateToStep,
}: GrowthFeedbackStepProps) {
  /** 从 moduleInputCache 恢复反馈输入 */
  const feedbackInputData = useMemo(() => {
    return parseModuleInput<Record<string, string | string[]>>(
      context?.moduleInputCache,
      "feedback"
    );
  }, [context?.moduleInputCache]);

  /** Phase 12C: 用户是否已显式加载 示例反馈 */
  const [sampleDataLoaded, setSampleDataLoaded] = useState(false);

  /** 加载示例数据：注入文本反馈 + 表现指标 + 评论关键词 */
  const handleLoadExample = useCallback(() => {
    setSampleDataLoaded(true);
    onInputsSaved?.((ctx) => ({
      ...ctx,
      moduleInputCache: {
        ...ctx.moduleInputCache,
        feedback: JSON.stringify({
          "内容表现观察": "完播率 62%，中段（合同条款拆解部分）留存最好。收藏率 3.3%，高于同类内容均值。评论区集中在合同细节追问，私信咨询 7 条。",
          "评论反馈": "「这个交付标准真的太坑了，我上次就是被坑了」\n「请问已签完合同还能改条款吗？」\n「怎么判断违约责任条款写得好不好？」\n「收藏了，买房前再来看一遍」",
          "私信问题": "用户A：合同里没有写交房标准怎么办？\n用户B：已签合同还能加补充协议吗？\n用户C：能帮我看看我的合同吗？",
          "用户反应": "对真实案例和合同细节的互动明显更多。收藏意图强，但评论偏咨询型而非讨论型。标题吸引力足够，但中段信息密度偏高，部分观众 15 秒后跳出。",
          "下轮目标": "降低中段信息密度，把 5 个要点压缩到 3 个。结尾加一句具体提问引导评论。尝试用客户真实案例开头。",
          "人工备注": "下期可以试试把「按现状交付」这个点单独做一期，评论区有人追着问这个。",
        }),
      },
    }));
  }, [onInputsSaved]);

  /** Phase 11.6: 编辑保存处理 */
  const handleItemsSaved = useCallback(
    (savedItems: UserInputItem[]) => {
      const prefix = "feedback";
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

  /** 计算当前 Step 7 的数据来源 */
  const currentDataSource = useMemo((): string => {
    const hasManualInput = !!feedbackInputData?.["内容表现观察"];
    if (hasManualInput && sampleDataLoaded) return "手动输入 + 示例反馈";
    if (sampleDataLoaded) return "示例反馈";
    if (hasManualInput) return "手动输入";
    return "";
  }, [feedbackInputData, sampleDataLoaded]);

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

  const feedback = context.feedbackMemory;
  const appliedStrategyHint = feedback?.appliedStrategyHint ?? false;

  // ====== 输入检测 ======
  const hasFeedbackInput = !!(feedbackInputData?.["内容表现观察"] || sampleDataLoaded);
  const hasResults = !!(feedback?.summary || feedback?.growthDataAnalysis);

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在生成成长复盘",
      description: "正在基于反馈信号和评论观察，整理内容优化方向…",
      button: "生成中...",
    };
    if (!hasFeedbackInput && !hasResults) return {
      title: "等待成长反馈",
      description: "发布内容后，可记录反馈数据并沉淀策略经验。",
      button: "编辑信息",
    };
    if (hasResults) return {
      title: "成长复盘已生成",
      description: "已生成反馈分析和策略建议，可查看结果或重新生成。",
      button: "重新生成成长复盘",
    };
    return {
      title: "生成成长复盘",
      description: "观复会基于反馈信号和评论观察，整理下一轮内容优化方向。",
      button: "生成成长复盘",
    };
  })();

  const feedbackInputItems: UserInputItem[] = [
    {
      label: "内容表现观察",
      value:
        (feedbackInputData?.["内容表现观察"] as string) ??
        (sampleDataLoaded ? "评论区更关注真实案例和合同风险细节" : ""),
      emptyText: "完播率感觉如何？哪段内容互动最多？…",
    },
    {
      label: "评论反馈",
      value:
        (feedbackInputData?.["评论反馈"] as string) ??
        (sampleDataLoaded ? "用户询问最多的是合同条款中的具体细节" : ""),
      emptyText: "复制几条有代表性的评论粘贴到这里…",
    },
    {
      label: "私信问题",
      value:
        (feedbackInputData?.["私信问题"] as string) ??
        (sampleDataLoaded ? "用户通过私信咨询具体合同条款和风险点" : ""),
      emptyText: "用户私信中反复出现的问题…",
    },
    {
      label: "用户反应",
      value:
        (feedbackInputData?.["用户反应"] as string) ??
        (sampleDataLoaded ? "更关注真实案例和合同风险，对夸张标题反应冷淡" : ""),
      emptyText: "观众整体反馈是正面还是负面？有什么意外发现？…",
    },
    {
      label: "下轮目标",
      value:
        (feedbackInputData?.["下轮目标"] as string) ??
        (sampleDataLoaded ? "多用真实案例开头，少用夸张标题，增加实操细节" : ""),
      emptyText: "下一期内容你希望改进什么方向？…",
    },
    {
      label: "人工备注",
      value:
        (feedbackInputData?.["人工备注"] as string) ??
        "",
      emptyText: "你的额外备注或观察…",
    },
  ];

  // Phase 11.6: 阶段性揭示 — 含 Phase 12C 反馈数据入口
  if (!shouldRevealResult) {
    const hasManualInput = !!feedbackInputData?.["内容表现观察"];
    const showEmptyHint = !sampleDataLoaded && !hasManualInput;

    return (
      <div className="space-y-6">
        {/* 反馈数据说明 */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-800">
          <h2 className="mb-2 text-sm font-semibold text-zinc-700 dark:text-zinc-300">
            反馈数据入口
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            可加载示例反馈数据辅助测试。未来可接入真实平台数据，但当前版本不读取真实后台。
          </p>
          {sampleDataLoaded && (
            <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-green-100 bg-green-50 px-3 py-1.5 text-xs font-medium text-green-600 dark:border-green-800 dark:bg-green-950 dark:text-green-400">
              ✓ 示例数据已载入
            </div>
          )}
        </div>

        <UserInputPanel
          description="基于反馈信号、评论样本和人工观察，整理下一轮内容优化方向。"
          items={feedbackInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={currentDataSource || "暂无数据"}
          sourceNote={currentDataSource ? `当前数据来源：${currentDataSource}` : ""}
          onLoadExample={handleLoadExample}
          sampleLoaded={sampleDataLoaded}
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
          onRunAction={hasFeedbackInput ? onRun : undefined}
        />
      </div>
    );
  }

  // ====== 空结果 guard：moduleStatus === "done" 但无 summary → 降级为 error ======
  const isEmptyDone = moduleStatus === "done" && !feedback?.summary;
  const effectiveStatus: ModuleRunStatus = isEmptyDone ? "error" : moduleStatus;

  // done 态下基于 GDA 存在性推断数据源
  const growthDataAnalysis = context.feedbackMemory.growthDataAnalysis;
  const doneSourceBadge = growthDataAnalysis ? "示例反馈" : (currentDataSource || "示例反馈");

  return (
    <div className="space-y-6">
      {/* 你提供的素材与要求 */}
            <UserInputPanel
                description="基于反馈信号、评论样本和人工观察，整理下一轮内容优化方向。"
                items={feedbackInputItems}
                editable={!!onInputsSaved}
                showDirtyBadge={showDirtyBadge}
                onSave={onInputsSaved ? handleItemsSaved : undefined}
                sourceBadge={doneSourceBadge}
                sourceNote={doneSourceBadge ? `当前数据来源：${doneSourceBadge}` : ""}
                onLoadExample={handleLoadExample}
                sampleLoaded={sampleDataLoaded}
            />

            {/* 空结果提示：done 但无 summary — 类似于 ScriptBlueprintStep 的 H4 guard */}
            {isEmptyDone && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
                <p className="font-medium">⚠️ 成长复盘结果为空</p>
                <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                  请点击下方按钮重新生成成长复盘。
                </p>
              </div>
            )}

            {/* Feedback 已应用提示 */}
            {appliedStrategyHint && (
                <div className="rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950">
                    <p className="text-sm font-medium text-green-800 dark:text-green-300">
                        ✓ 本期反馈已记录，Agent 将优先生成更适合真实案例开头的选题。
                    </p>
                </div>
            )}

            {/* ====== 🤖 AI 教练点评 ====== */}
            {growthDataAnalysis && (
              <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-5 dark:border-indigo-800 dark:from-indigo-950 dark:to-zinc-900">
                <div className="mb-2 flex items-center gap-2">
                  <span className="inline-flex rounded-full bg-indigo-100 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300">AI 教练点评</span>
                  <span className="text-xs text-zinc-400">基于 {doneSourceBadge} 分析</span>
                </div>
                <p className="text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
                  {growthDataAnalysis.performanceSummary}
                </p>
              </div>
            )}

            {/* 示例数据说明 */}
            {(
              <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-4 py-2.5 text-xs text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-400">
                当前数据来源：<span className="font-medium text-zinc-600 dark:text-zinc-300">{doneSourceBadge}</span>。未来平台数据暂未接入，以下为示例或手动输入数据分析，不代表真实平台表现。
              </div>
            )}

            {/* ====== 📊 表现数据看板 ====== */}
            {(() => {
              const metrics = context.feedbackMemory.performanceMetrics;
              const hasMetrics = metrics && Object.keys(metrics).filter(
                k => k !== "commentKeywords" && (metrics as Record<string, unknown>)[k] !== undefined
              ).length > 0;

              const coreCards: { label: string; key: keyof PerformanceMetrics; format: (v: unknown) => string; icon: string }[] = [
                { label: "完播率", key: "completionRate", format: (v) => typeof v === "number" ? `${v}%` : "暂无数据", icon: "▶️" },
                { label: "收藏", key: "saves", format: (v) => typeof v === "number" ? String(v) : "暂无数据", icon: "⭐" },
                { label: "私信咨询", key: "privateMessages", format: (v) => typeof v === "number" ? `${v} 条` : "暂无数据", icon: "💬" },
              ];

              const secondaryCards: { label: string; key: keyof PerformanceMetrics; format: (v: unknown) => string }[] = [
                { label: "曝光", key: "views", format: (v) => typeof v === "number" ? v.toLocaleString() : "—" },
                { label: "点赞", key: "likes", format: (v) => typeof v === "number" ? String(v) : "—" },
                { label: "评论", key: "comments", format: (v) => typeof v === "number" ? String(v) : "—" },
                { label: "转发", key: "shares", format: (v) => typeof v === "number" ? String(v) : "—" },
                { label: "互动率", key: "engagementRate", format: (v) => typeof v === "number" ? `${v}%` : "—" },
              ];

              if (!metrics || !hasMetrics) {
                return (
                  <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-6 dark:border-zinc-700 dark:bg-zinc-800">
                    <h2 className="mb-2 text-lg font-semibold text-zinc-400 dark:text-zinc-500">📊 表现数据看板</h2>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">暂无结构化指标，可通过手动输入评论、私信或表现观察进行复盘分析。</p>
                  </div>
                );
              }

              return (
                <div className="rounded-xl border border-purple-200 bg-white p-6 dark:border-purple-800 dark:bg-zinc-900">
                  <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">📊 表现数据看板</h2>

                  {/* 3 核心指标大卡 */}
                  <div className="mb-4 grid grid-cols-3 gap-3">
                    {coreCards.map((card) => {
                      const raw = (metrics as Record<string, unknown>)[card.key];
                      const val = card.format(raw);
                      const isMissing = val === "暂无数据";
                      return (
                        <div key={card.key} className={`rounded-lg border p-4 text-center ${isMissing ? "border-dashed border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800" : "border-purple-100 bg-purple-50 dark:border-purple-800 dark:bg-purple-950"}`}>
                          <p className="mb-1 text-xl">{card.icon}</p>
                          <p className={`text-2xl font-bold ${isMissing ? "text-zinc-300 dark:text-zinc-500" : "text-purple-700 dark:text-purple-300"}`}>{val}</p>
                          <p className={`mt-0.5 text-xs ${isMissing ? "text-zinc-400 dark:text-zinc-500" : "text-purple-500 dark:text-purple-400"}`}>{card.label}</p>
                        </div>
                      );
                    })}
                  </div>

                  {/* 次级指标小卡 */}
                  <div className="grid grid-cols-5 gap-2">
                    {secondaryCards.map((card) => {
                      const raw = (metrics as Record<string, unknown>)[card.key];
                      const val = raw !== undefined ? card.format(raw) : "—";
                      return (
                        <div key={card.key} className="rounded-lg border border-zinc-100 bg-zinc-50 px-2 py-2.5 text-center dark:border-zinc-700 dark:bg-zinc-800">
                          <p className="text-base font-semibold text-zinc-700 dark:text-zinc-300">{val}</p>
                          <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">{card.label}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* ====== 📊 数据复盘诊断 — 基于当前数值指标动态生成 ====== */}
            {(() => {
              const metrics = context.feedbackMemory.performanceMetrics;
              if (!metrics) return null;

              // Phase 12D-fix: 纯数值阈值判断，不再匹配文本等级词
              const n = (v: unknown): number | undefined => (typeof v === "number" ? v : undefined);

              const compRate = n(metrics.completionRate);   // e.g. 62
              const saves = n(metrics.saves);               // e.g. 42
              const comments = n(metrics.comments);          // e.g. 31
              const shares = n(metrics.shares);              // e.g. 18
              const likes = n(metrics.likes);                // e.g. 86
              const views = n(metrics.views);                // e.g. 1280
              const pms = n(metrics.privateMessages);        // e.g. 7

              interface Diagnosis {
                condition: boolean;
                text: string;
              }

              const diagnoses: Diagnosis[] = [
                {
                  condition: compRate !== undefined && compRate < 40,
                  text: "完播率偏低 → 中段信息密度可能过高，建议精简到 3 个核心要点，减少铺垫时间。",
                },
                {
                  condition: saves !== undefined && comments !== undefined && saves > comments * 1.5,
                  text: "收藏较高、评论相对偏弱 → 内容有实用价值，但互动入口不够明确，建议结尾加入具体提问（如'你遇到过这种情况吗？'）。",
                },
                {
                  condition: shares !== undefined && likes !== undefined && shares >= likes * 0.3 && likes < 50,
                  text: "转发意愿较强、但点赞偏弱 → 内容具备社交货币，但情绪认同仍可增强，建议加入个人真实经历拉近心理距离。",
                },
                {
                  condition: pms !== undefined && pms >= 5,
                  text: "私信咨询较多 → 用户有进一步行动意图，下轮可补充更具体的自查清单或 FAQ 承接咨询。",
                },
                {
                  condition: saves !== undefined && comments !== undefined && saves >= 30 && comments >= 25,
                  text: "收藏和评论均较活跃 → 内容兼具实用价值和讨论引子，可延续此风格并强化结尾互动引导。",
                },
                {
                  condition: likes !== undefined && shares !== undefined && views !== undefined && likes < 40 && shares < 15,
                  text: "曝光有量但点赞转发偏弱 → 内容可能触达了人群但未能激发共鸣或分享冲动，建议强化情感锚点或给出明确的分享理由。",
                },
              ];

              const matched = diagnoses.filter((d) => d.condition);

              if (matched.length === 0) {
                return (
                  <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-700 dark:bg-zinc-800">
                    <h2 className="mb-2 text-lg font-semibold text-zinc-400 dark:text-zinc-500">📊 数据复盘诊断</h2>
                    <p className="text-xs text-zinc-400 dark:text-zinc-500">
                      当前指标不足，暂不生成数据诊断。可补充完播、收藏、评论或私信数据后再复盘。
                    </p>
                  </div>
                );
              }

              return (
                <div className="rounded-xl border border-amber-200 bg-white p-5 dark:border-amber-800 dark:bg-zinc-900">
                  <h2 className="mb-3 text-lg font-semibold text-zinc-800 dark:text-zinc-100">📊 数据复盘诊断</h2>
                  <p className="mb-3 text-xs text-zinc-400 dark:text-zinc-500">
                    基于当前表现指标，自动匹配诊断建议。该分析为推断，不代表真实因果关系。
                  </p>
                  <div className="space-y-2.5">
                    {matched.map((d, i) => (
                      <div key={i} className="rounded-lg border-l-4 border-l-amber-400 bg-amber-50 p-3 dark:border-l-amber-600 dark:bg-amber-950">
                        <p className="text-sm text-zinc-700 dark:text-zinc-300">{d.text}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* ====== 用户最关心的问题 ====== */}
            {(() => {
              const metrics = context.feedbackMemory.performanceMetrics;
              const keywords = metrics?.commentKeywords;
              const fallbackKeywords = !keywords?.length && growthDataAnalysis
                ? [...(growthDataAnalysis.audienceReactionInsights?.slice(0, 2) ?? []), ...(growthDataAnalysis.topicOpportunities?.slice(0, 1) ?? [])]
                : [];
              const displayKeywords = keywords?.length ? keywords : fallbackKeywords;
              if (!displayKeywords.length) return null;

              return (
                <div className="rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900">
                  <h2 className="mb-3 text-lg font-semibold text-zinc-800 dark:text-zinc-100">用户最关心的问题</h2>
                  <div className="flex flex-wrap gap-2">
                    {displayKeywords.map((kw) => (
                      <span key={kw} className="inline-flex rounded-full border border-indigo-100 bg-indigo-50 px-3 py-1 text-sm text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300">
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* ====== 本轮有效信号 vs 下轮优化机会 ====== */}
            {growthDataAnalysis && (() => {
              const gda = growthDataAnalysis;
              const hasTop = gda.topSignals.length > 0;
              const hasWeak = gda.weakSignals.length > 0;
              if (!hasTop && !hasWeak) return null;
              return (
                <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
                  <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">本轮复盘</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {hasTop && (
                      <div className="rounded-lg border border-green-100 bg-green-50 p-4 dark:border-green-900 dark:bg-green-950">
                        <p className="mb-2 text-sm font-semibold text-green-700 dark:text-green-400">✅ 本轮有效信号</p>
                        <ul className="space-y-1.5">
                          {gda.topSignals.slice(0, 3).map((s, i) => (
                            <li key={i} className="text-xs text-zinc-600 dark:text-zinc-400">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {hasWeak && (
                      <div className="rounded-lg border border-amber-100 bg-amber-50 p-4 dark:border-amber-900 dark:bg-amber-950">
                        <p className="mb-2 text-sm font-semibold text-amber-700 dark:text-amber-400">⚠️ 下轮优化机会</p>
                        <ul className="space-y-1.5">
                          {gda.weakSignals.slice(0, 3).map((s, i) => (
                            <li key={i} className="text-xs text-zinc-600 dark:text-zinc-400">• {s}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                  {/* 受众反应 + 风险提醒 */}
                  {(gda.audienceReactionInsights.length > 0 || gda.riskWarnings.length > 0) && (
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {gda.audienceReactionInsights.length > 0 && (
                        <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
                          <p className="mb-1 text-xs font-medium text-blue-500">👤 受众反应</p>
                          <ul className="space-y-0.5">
                            {gda.audienceReactionInsights.slice(0, 3).map((r, i) => (
                              <li key={i} className="text-xs text-zinc-600 dark:text-zinc-400">• {r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {gda.riskWarnings.length > 0 && (
                        <div className="rounded-lg border border-orange-200 bg-orange-50 p-3 dark:border-orange-800 dark:bg-orange-950">
                          <p className="mb-1 text-xs font-medium text-orange-700 dark:text-orange-400">🚨 风险提醒</p>
                          <ul className="space-y-0.5">
                            {gda.riskWarnings.map((w, i) => (
                              <li key={i} className="text-xs text-orange-600 dark:text-orange-300">• {w}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* ====== 🧠 Agent 进化中 ====== */}
            {growthDataAnalysis && (() => {
              const gda = growthDataAnalysis;
              const hasStrategyHints =
                (gda.profileUpdateHints?.length ?? 0) > 0 ||
                (gda.positioningUpdateHints?.length ?? 0) > 0 ||
                (gda.topicStrategyHints?.length ?? 0) > 0 ||
                (gda.rewriteStyleHints?.length ?? 0) > 0;
              if (!hasStrategyHints) return null;
              return (
                <div className="rounded-xl border border-teal-200 bg-white p-6 dark:border-teal-800 dark:bg-zinc-900">
                  <h2 className="mb-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">🧠 Agent 进化中</h2>
                  <p className="mb-4 text-xs text-zinc-400 dark:text-zinc-500">本次复盘已写入策略记忆，后续模块可读取这些建议。</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {gda.profileUpdateHints && gda.profileUpdateHints.length > 0 && (
                      <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
                        <div className="mb-1.5 flex items-center gap-2">
                          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">画像记忆</p>
                          <span className="inline-flex rounded bg-teal-100 px-1.5 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-900 dark:text-teal-300">Updated</span>
                        </div>
                        <ul className="space-y-0.5">
                          {gda.profileUpdateHints.map((h, i) => (
                            <li key={i} className="text-xs text-zinc-500 dark:text-zinc-400">• {h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {gda.positioningUpdateHints && gda.positioningUpdateHints.length > 0 && (
                      <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
                        <div className="mb-1.5 flex items-center gap-2">
                          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">定位记忆</p>
                          <span className="inline-flex rounded bg-teal-100 px-1.5 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-900 dark:text-teal-300">Updated</span>
                        </div>
                        <ul className="space-y-0.5">
                          {gda.positioningUpdateHints.map((h, i) => (
                            <li key={i} className="text-xs text-zinc-500 dark:text-zinc-400">• {h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {gda.topicStrategyHints && gda.topicStrategyHints.length > 0 && (
                      <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
                        <div className="mb-1.5 flex items-center gap-2">
                          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">选题记忆</p>
                          <span className="inline-flex rounded bg-teal-100 px-1.5 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-900 dark:text-teal-300">Updated</span>
                        </div>
                        <ul className="space-y-0.5">
                          {gda.topicStrategyHints.map((h, i) => (
                            <li key={i} className="text-xs text-zinc-500 dark:text-zinc-400">• {h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {gda.rewriteStyleHints && gda.rewriteStyleHints.length > 0 && (
                      <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-800">
                        <div className="mb-1.5 flex items-center gap-2">
                          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">改写记忆</p>
                          <span className="inline-flex rounded bg-teal-100 px-1.5 py-0.5 text-xs font-medium text-teal-700 dark:bg-teal-900 dark:text-teal-300">Updated</span>
                        </div>
                        <ul className="space-y-0.5">
                          {gda.rewriteStyleHints.map((h, i) => (
                            <li key={i} className="text-xs text-zinc-500 dark:text-zinc-400">• {h}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* ====== 📋 下一轮行动清单 ====== */}
            {growthDataAnalysis && (() => {
              const gda = growthDataAnalysis;
              const experiments = gda.nextExperimentSuggestions?.slice(0, 3) ?? [];
              const styles = gda.contentStyleRecommendations?.slice(0, 2) ?? [];
              const risks = gda.riskWarnings?.slice(0, 1) ?? [];
              const allItems = [...experiments, ...styles, ...risks];
              if (!allItems.length) return null;
              return (
                <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
                  <h2 className="mb-3 text-lg font-semibold text-zinc-800 dark:text-zinc-100">📋 下一轮行动清单</h2>
                  <div className="space-y-2">
                    {allItems.slice(0, 5).map((item, i) => (
                      <div key={i} className="flex items-start gap-2 rounded-lg bg-zinc-50 px-3 py-2 dark:bg-zinc-800">
                        <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-medium text-zinc-600 dark:bg-zinc-700 dark:text-zinc-400">{i + 1}</span>
                        <p className="text-sm text-zinc-600 dark:text-zinc-300">{item}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* ====== 🧭 快捷入口 ====== */}
            {growthDataAnalysis && (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
              <h2 className="mb-3 text-lg font-semibold text-zinc-800 dark:text-zinc-100">🧭 快捷入口</h2>
              <p className="mb-4 text-xs text-zinc-400 dark:text-zinc-500">基于本次复盘，选择下一步优化方向。点击只导航，不自动生成内容。</p>
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={() => onNavigateToStep?.(2)} disabled={!onNavigateToStep}
                  className="rounded-lg border border-purple-200 bg-purple-50 px-4 py-2 text-sm font-medium text-purple-700 transition-colors hover:bg-purple-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-purple-800 dark:bg-purple-950 dark:text-purple-300 dark:hover:bg-purple-900">
                  📝 去内容切入看新选题
                </button>
                <button type="button" onClick={() => onNavigateToStep?.(3)} disabled={!onNavigateToStep}
                  className="rounded-lg border border-pink-200 bg-pink-50 px-4 py-2 text-sm font-medium text-pink-700 transition-colors hover:bg-pink-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-pink-800 dark:bg-pink-950 dark:text-pink-300 dark:hover:bg-pink-900">
                  ✏️ 去内容成稿调整表达
                </button>
                <button type="button" onClick={() => onNavigateToStep?.(1)} disabled={!onNavigateToStep}
                  className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-sm font-medium text-blue-700 transition-colors hover:bg-blue-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300 dark:hover:bg-blue-900">
                  🎯 检查账号定位
                </button>
                {onApplyFeedbackHint && (
                  <button type="button" onClick={() => onApplyFeedbackHint()} disabled={isApplyingFeedback}
                    className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-700 transition-colors hover:bg-teal-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-teal-800 dark:bg-teal-950 dark:text-teal-300 dark:hover:bg-teal-900">
                    {isApplyingFeedback ? "应用中..." : "🔄 应用反馈建议并继续"}
                  </button>
                )}
              </div>
            </div>
            )}

            {/* 投放素材潜质 */}
            {feedback?.adConversionPotential && (
                <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
                    <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
                        投放素材潜质
                    </h2>
                    <div className="mb-3 flex items-center gap-2">
                        <span
                            className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${feedback.adConversionPotential!.label === "high"
                                ? "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400"
                                : feedback.adConversionPotential!.label === "medium"
                                    ? "bg-yellow-100 text-yellow-700 dark:bg-yellow-950 dark:text-yellow-400"
                                    : "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400"
                                }`}
                        >
                            {feedback.adConversionPotential!.label === "high"
                                ? "📈 高潜力"
                                : feedback.adConversionPotential!.label === "medium"
                                    ? "→ 中等"
                                    : "📉 低潜力"}
                        </span>
                    </div>
                    {feedback.adConversionPotential!.reason && feedback.adConversionPotential!.reason.length > 0 && (
                        <div className="mb-3 space-y-1">
                            {feedback.adConversionPotential!.reason.map((reason, i) => (
                                <p key={i} className="text-xs text-zinc-600 dark:text-zinc-400">• {reason}</p>
                            ))}
                        </div>
                    )}
                    {feedback.adConversionPotential!.nextAction && (
                        <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">建议：{feedback.adConversionPotential!.nextAction}</p>
                    )}
                </div>
            )}
        </div>
    );
}
