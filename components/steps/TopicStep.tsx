"use client";

import { useCallback, useMemo } from "react";
import type { KOCContext, RunMode, ModuleRunStatus, TopicSuggestion, GuidedRevisionSubmission } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import RevisionBox from "@/components/revision/RevisionBox";
import RevisionMemoryPanel from "@/components/revision/RevisionMemoryPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import StrategyTrace from "@/components/workspace/StrategyTrace";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import { getRevisionMemoryForModule } from "@/lib/revision/getRevisionMemoryForModule";
import { hasTopicMemory, selectTopicMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";
import { detectTopicInputIntent } from "@/lib/modules/topicInputIntent";
import { deriveTopicStatus, isRealTopicInput, topicStatusToModuleRunStatus, type TopicDataStatus } from "@/lib/contentItems";

type TopicStepProps = {
  context: KOCContext | null;
  runMode: RunMode;
  onReviseTopic: (submission: GuidedRevisionSubmission) => Promise<void>;
  isRevisingTopic: boolean;
  revisionMessage: string | null;
  shouldRevealResult?: boolean;
  onRun?: () => void;
  moduleStatus?: ModuleRunStatus;
  workStatusConfig?: WorkStatusConfig;
  /** Phase 11.6 — 编辑后脏标记 */
  showDirtyBadge?: boolean;
  /** Phase 11.6 — 编辑保存时回调，updater 更新 context */
  onInputsSaved?: (updater: (ctx: KOCContext) => KOCContext) => void;
  /** 数据来源 badge 文案 */
  sourceBadge?: string;
  /** 数据来源说明小字 */
  sourceNote?: string;
  /** Phase 11.9: AI Mode 3选1 — 用户点击切换选题 */
  onSelectTopic?: (topicId: string) => void;
  /** Phase 11.9: 导航至 Step 4 内容成稿 */
  onNavigateToCreativeTransform?: () => void;
};

/** Phase 11.9: 判断选题卡片是否当前选中 — 优先按 ID 匹配，fallback 按标题匹配 */
function determineIsSelected(
  topic: TopicSuggestion,
  selectedTopicId: string | undefined,
  selectedTopicTitle: string
): boolean {
  if (selectedTopicId) {
    return topic.id === selectedTopicId;
  }
  return topic.title === selectedTopicTitle;
}

export default function TopicStep({
  context,
  runMode,
  onReviseTopic,
  isRevisingTopic,
  revisionMessage,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  onSelectTopic,
  onNavigateToCreativeTransform,
}: TopicStepProps) {
  /** Phase 11.6: 编辑保存处理 */
  const handleItemsSaved = useCallback(
    (savedItems: UserInputItem[]) => {
      if (!onInputsSaved) return;
      onInputsSaved((ctx) => ({
        ...ctx,
        contentTask: {
          ...ctx.contentTask,
          selectedTopic:
            typeof savedItems[0]?.value === "string"
              ? savedItems[0].value
              : ctx.contentTask.selectedTopic,
          riskBoundary:
            savedItems[3]?.value && Array.isArray(savedItems[3].value)
              ? (savedItems[3].value as string[])
              : ctx.contentTask.riskBoundary,
        },
        revisionMemory: savedItems[4]?.value
          ? {
              ...ctx.revisionMemory,
              summary:
                typeof savedItems[4].value === "string"
                  ? savedItems[4].value.replace(/^Agent 已记住：/, "")
                  : ctx.revisionMemory?.summary ?? "",
            }
          : ctx.revisionMemory,
      }));
    },
    [onInputsSaved]
  );

  /** 按模块过滤的选题修订记忆（仅 topicRecommendation） */
  const topicMemoryDisplay = useMemo(
    () => getRevisionMemoryForModule(context, "topicRecommendation"),
    [context]
  );

  /** Phase 12A-2A/2D: 选题策略反馈记忆 */
  const showTopicMemoryHint = useMemo(
    () => (context ? hasTopicMemory(context) : false),
    [context]
  );
  const topicMemoryForUI = useMemo(
    () => (context ? selectTopicMemoryForPrompt(context) : null),
    [context]
  );

  /** 检测输入意图（必须在 early return 之前） */
  const inputText = context?.contentTask.selectedTopic ?? "";
  const userEdited = !!showDirtyBadge;
  const topicIntent = useMemo(
    () => detectTopicInputIntent(inputText, userEdited),
    [inputText, userEdited]
  );

  // ====== 核心：数据驱动状态 ======
  const topicDataStatus: TopicDataStatus = useMemo(
    () => context ? deriveTopicStatus(context, moduleStatus === "running") : "等待输入",
    [context, moduleStatus]
  );

  const hasRealInput = context ? isRealTopicInput(context.contentTask.selectedTopic) : false;

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在拆解内容角度",
      description: "正在基于定位与栏目，结合趋势推荐适合的选题…",
      button: "拆解中...",
    };
    if (!hasRealInput) return {
      title: "等待灵感输入",
      description: "填写灵感原点后即可拆解，其他字段可选填。",
      button: "编辑信息",
    };
    if (topicDataStatus === "已完成") return {
      title: "内容切入已完成",
      description: "已拆解出适合发布的内容角度，可进入内容成稿。",
      button: "重新分析",
    };
    return {
      title: "生成内容切入",
      description: "观复会基于你的灵感原点和账号定位，拆解适合发布的内容角度。",
      button: "开始拆解",
    };
  })();

  // 将 TopicDataStatus 映射为 AgentWorkStatusPanel 可用的 ModuleRunStatus
  const effectivePanelStatus: ModuleRunStatus = useMemo(
    () => topicStatusToModuleRunStatus(topicDataStatus),
    [topicDataStatus]
  );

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

  const topicInputItems: UserInputItem[] = [
    {
      label: "灵感原点",
      value: context.contentTask.selectedTopic || undefined,
      emptyText: "今天想做什么内容？一句话描述你的想法…",
    },
    {
      label: "客户常问问题",
      emptyText: "列出你的客户/受众最常问的 2-3 个问题…",
    },
    {
      label: "已有素材",
      emptyText: "暂无已有素材",
    },
    {
      label: "不想碰的话题",
      value: context.contentTask.riskBoundary,
    },
    {
      label: "选题风格偏好",
      value: topicMemoryDisplay?.displayText
        ? `Agent 已记住：${topicMemoryDisplay.displayText}`
        : undefined,
      emptyText: "更真实案例型、更专业可信…",
    },
  ];

  // ====== 状态 1：等待输入 ======
  if (topicDataStatus === "等待输入") {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={topicInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            contentTask: {
              ...ctx.contentTask,
              selectedTopic: "买二手房，合同里这四个字一定要看清",
            },
          }))}
        />

        {/* 空状态卡片 */}
        <div className="rounded-xl border-2 border-dashed border-zinc-200 bg-zinc-50 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
            <svg className="h-6 w-6 text-zinc-400 dark:text-zinc-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
          </div>
          <h3 className="text-base font-semibold text-zinc-600 dark:text-zinc-300">等待内容切入</h3>
          <p className="mt-2 text-sm text-zinc-400 dark:text-zinc-500">
            填写灵感原点或加载示例数据后，观复会帮你拆解可发布的内容角度。
          </p>
          <div className="mt-4 flex justify-center gap-3">
            <button
              type="button"
              onClick={onRun}
              disabled={!onRun}
              className="rounded-lg bg-[#0052D9] px-4 py-2 text-sm font-medium text-white shadow-[0_4px_12px_rgba(0,82,217,0.16)] transition-colors hover:bg-[#0047C3] disabled:cursor-not-allowed disabled:opacity-40"
            >
              开始拆解
            </button>
            <button
              type="button"
              onClick={() => onInputsSaved?.((ctx) => ({
                ...ctx,
                contentTask: {
                  ...ctx.contentTask,
                  selectedTopic: "买二手房，合同里这四个字一定要看清",
                },
              }))}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              加载示例数据
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ====== 状态 2：待拆解 ======
  if (topicDataStatus === "待拆解") {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={topicInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            contentTask: {
              ...ctx.contentTask,
              selectedTopic: "买二手房，合同里这四个字一定要看清",
            },
          }))}
        />
        <AgentWorkStatusPanel
          status={effectivePanelStatus}
          config={{
            taskTitle: actionCardConfig.title,
            taskDescription: actionCardConfig.description,
            runningSteps: workStatusConfig?.runningSteps ?? [],
            completedOutputs: [],
            actionButtonLabel: workStatusConfig?.actionButtonLabel ?? actionCardConfig.button,
          }}
          onRunAction={hasRealInput ? onRun : undefined}
        />
      </div>
    );
  }

  // ====== 状态 3：拆解中 ======
  if (topicDataStatus === "拆解中") {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={topicInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
        />
        <AgentWorkStatusPanel
          status="running"
          config={
            workStatusConfig ?? {
              taskTitle: "内容切入",
              taskDescription: "正在基于你的定位与主打栏目，结合近期趋势推荐适合你的选题。",
              runningSteps: [
                "扫描主打栏目…",
                "匹配近期趋势…",
                "评估内容潜力…",
                "生成选题建议…",
              ],
              completedOutputs: [],
              actionButtonLabel: "开始分析",
              progressReference: "基于定位策略与价值标签",
            }
          }
        />
      </div>
    );
  }

  // ====== 状态 4：待确认（有候选视角，未选择） ======
  if (topicDataStatus === "待确认") {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={topicInputItems}
          editable={!!onInputsSaved}
          showDirtyBadge={showDirtyBadge}
          onSave={onInputsSaved ? handleItemsSaved : undefined}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
        />

        <AgentWorkStatusPanel
          status={effectivePanelStatus}
          config={{
            taskTitle: "内容切入",
            taskDescription: "已生成切入角度，请选择一个方向继续。",
            runningSteps: [],
            completedOutputs: [
              { label: "切入视角", value: `${context.contentTask.topicSuggestions.length} 个角度` },
            ],
            actionButtonLabel: "重新分析",
            progressReference: "基于定位策略与价值标签",
          }}
          onRunAction={onRun}
          rerunLabel="重新分析"
        />

        {/* Phase 12A-2A: 选题策略反馈提示 */}
        {showTopicMemoryHint && topicMemoryForUI && (
          <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
            <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
              ✨ 已读取上轮反馈：可用于优化本轮选题方向
            </p>
            {topicMemoryForUI.topicMemory.length > 0 && (
              <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
                {topicMemoryForUI.topicMemory.slice(0, 2).join("；")}
              </p>
            )}
            {topicMemoryForUI.topicStrategyHints.length > 0 && (
              <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
                {topicMemoryForUI.topicStrategyHints.slice(0, 2).join("；")}
              </p>
            )}
          </div>
        )}

        <StrategyTrace
          context={context}
          appliedFeedback={context.feedbackMemory?.appliedStrategyHint}
          title="Agent 思考路径"
          subtitle={
            topicIntent.density === "concrete"
              ? "你这个想法已经比较具体了。与其重新换题，不如把它拆成几个更容易传播的切入角度。"
              : "已根据你的账号人设、目标受众和价值标签，筛选出以下高潜力切入角度。"
          }
        />

        {/* 选题推荐列表 — 待确认状态 */}
        <div className="space-y-4">
          <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
            建议切入视角
            <span className="ml-1.5 text-sm font-normal text-zinc-400">
              （{context.contentTask.topicSuggestions.length} 个推荐）
            </span>
          </h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {context.contentTask.topicSuggestions.map((topic, i) => (
              <button
                key={topic.id}
                type="button"
                onClick={() => onSelectTopic?.(topic.id)}
                className="group relative flex flex-col rounded-xl border-2 border-zinc-200 bg-white p-4 text-left transition-all hover:border-blue-200 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-blue-700"
              >
                {/* 序号 + 类型标签 */}
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-bold text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                    {i + 1}
                  </span>
                  <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {topic.type}
                  </span>
                  {topic.angle && (
                    <span className="inline-flex shrink-0 items-center whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-400">
                      {topic.angle}
                    </span>
                  )}
                </div>

                <h3 className="mb-2 text-base font-semibold leading-snug text-zinc-900 dark:text-zinc-50">
                  {topic.title}
                </h3>

                <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {topic.reason}
                </p>

                {topic.goal && (
                  <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
                    目标：{topic.goal}
                  </p>
                )}

                {topic.socialCurrency && topic.socialCurrency.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {topic.socialCurrency.map((sc) => (
                      <span key={sc} className="rounded-md bg-zinc-50 px-2 py-0.5 text-xs text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                        {sc}
                      </span>
                    ))}
                  </div>
                )}

                {topic.riskWarnings && topic.riskWarnings.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {topic.riskWarnings.map((rw) => (
                      <span key={rw} className="inline-flex items-center whitespace-nowrap rounded-md border border-amber-200 bg-amber-50/50 px-1.5 py-0.5 text-[11px] text-amber-600 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400">
                        {rw.length > 16 ? rw.slice(0, 16) + "…" : rw}
                      </span>
                    ))}
                  </div>
                )}

                <div className="mt-3 text-xs">
                  <span className="text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-zinc-500">
                    选择这个角度
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* E. Guided Revision Panel */}
        <RevisionBox
          targetModule="topicRecommendation"
          mode={runMode}
          loading={isRevisingTopic}
          onSubmit={onReviseTopic}
          title="不满意这些角度？"
          subtitle="你不需要写完整指令。选择你想调整的方向，观复会重新生成 3 个角度。"
          submitLabel="重新生成 3 个角度"
          targetLabel={topicIntent.label}
        />

        {/* 提示：请选择一个角度 */}
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            请先选择一个选题作为本轮内容主题。
          </p>
        </div>

        {/* 修订记录提示 */}
        {revisionMessage && (
          <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-400">
            {revisionMessage}
          </div>
        )}

        <RevisionMemoryPanel
          revisionMemory={context.revisionMemory}
          currentModule="topicRecommendation"
          context={context}
        />
      </div>
    );
  }

  // ====== 状态 5：已完成（已选中选题） ======
  // topicDataStatus === "已完成"
  return (
    <div className="space-y-6">
      {/* A. 你提供的素材与要求 */}
      <UserInputPanel
        items={topicInputItems}
        editable={!!onInputsSaved}
        showDirtyBadge={showDirtyBadge}
        onSave={onInputsSaved ? handleItemsSaved : undefined}
        sourceBadge={sourceBadge}
        sourceNote={sourceNote}
      />

      {/* Phase 12A-2A: 选题策略反馈提示 */}
      {showTopicMemoryHint && topicMemoryForUI && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
            ✨ 已读取上轮反馈：可用于优化本轮选题方向
          </p>
          {topicMemoryForUI.topicMemory.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {topicMemoryForUI.topicMemory.slice(0, 2).join("；")}
            </p>
          )}
          {topicMemoryForUI.topicStrategyHints.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {topicMemoryForUI.topicStrategyHints.slice(0, 2).join("；")}
            </p>
          )}
        </div>
      )}

      {/* C. Agent 思考路径 */}
      <StrategyTrace
        context={context}
        appliedFeedback={context.feedbackMemory?.appliedStrategyHint}
        title="Agent 思考路径"
        subtitle={
          topicIntent.density === "concrete"
            ? "你这个想法已经比较具体了。与其重新换题，不如把它拆成几个更容易传播的切入角度。"
              : "已根据你的账号人设、目标受众和价值标签，筛选出以下高潜力切入角度。"
        }
      />

      {/* D. 选题推荐列表 */}
      <div className="space-y-4">
        <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
          建议切入视角
          {context.contentTask.topicSuggestions &&
            context.contentTask.topicSuggestions.length > 0 && (
              <span className="ml-1.5 text-sm font-normal text-zinc-400">
                （{context.contentTask.topicSuggestions.length} 个推荐）
              </span>
            )}
        </h2>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {context.contentTask.topicSuggestions.map((topic, i) => {
            const isSelected = determineIsSelected(
              topic,
              context.contentTask.selectedTopicId,
              context.contentTask.selectedTopic
            );
            return (
              <button
                key={topic.id}
                type="button"
                disabled={isSelected || !onSelectTopic}
                onClick={() => onSelectTopic?.(topic.id)}
                className={`group relative flex flex-col rounded-xl border-2 p-4 text-left transition-all ${
                  isSelected
                    ? "border-blue-500 bg-blue-50 shadow-sm dark:border-blue-400 dark:bg-blue-950/30"
                    : "border-zinc-200 bg-white hover:border-blue-200 hover:shadow-sm dark:border-zinc-700 dark:bg-zinc-900 dark:hover:border-blue-700"
                }`}
              >
                {/* 选中标记 */}
                {isSelected && (
                  <div className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-blue-500 text-white dark:bg-blue-400 dark:text-blue-950">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="h-4 w-4"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4.5-4.5a.75.75 0 011.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 011.05-.143z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </div>
                )}

                {/* 序号 + 类型标签 */}
                <div className="mb-2 flex flex-wrap items-center gap-1.5">
                  <span
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      isSelected
                        ? "bg-blue-500 text-white dark:bg-blue-400 dark:text-blue-950"
                        : "bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {i + 1}
                  </span>
                  <span
                    className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
                      isSelected
                        ? "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300"
                        : "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                    }`}
                  >
                    {topic.type}
                  </span>
                  {topic.angle && (
                    <span
                      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isSelected
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300"
                          : "bg-emerald-50 text-emerald-600 dark:bg-emerald-900/60 dark:text-emerald-400"
                      }`}
                    >
                      {topic.angle}
                    </span>
                  )}
                </div>

                {/* 标题 */}
                <h3
                  className={`mb-2 text-base font-semibold leading-snug ${
                    isSelected
                      ? "text-blue-900 dark:text-blue-200"
                      : "text-zinc-900 dark:text-zinc-50"
                  }`}
                >
                  {topic.title}
                </h3>

                {/* 理由 */}
                <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
                  {topic.reason}
                </p>

                {/* 目标 */}
                {topic.goal && (
                  <p className="mt-2 text-xs text-zinc-400 dark:text-zinc-500">
                    目标：{topic.goal}
                  </p>
                )}

                {/* 价值标签 */}
                {topic.socialCurrency &&
                  topic.socialCurrency.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {topic.socialCurrency.map((sc) => (
                        <span
                          key={sc}
                          className={`rounded-md px-2 py-0.5 text-xs ${
                            isSelected
                              ? "bg-blue-100/60 text-blue-600 dark:bg-blue-900/40 dark:text-blue-400"
                              : "bg-zinc-50 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400"
                          }`}
                        >
                          {sc}
                        </span>
                      ))}
                    </div>
                  )}

                {/* 风险提醒 */}
                {topic.riskWarnings && topic.riskWarnings.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {topic.riskWarnings.map((rw) => (
                      <span
                        key={rw}
                        className="inline-flex items-center whitespace-nowrap rounded-md border border-amber-200 bg-amber-50/50 px-1.5 py-0.5 text-[11px] text-amber-600 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
                      >
                        {rw.length > 16 ? rw.slice(0, 16) + "…" : rw}
                      </span>
                    ))}
                  </div>
                )}

                {/* 选中 / 点击切换提示 */}
                <div className="mt-3 text-xs">
                  {isSelected ? (
                    <span className="font-medium text-blue-600 dark:text-blue-400">
                      当前选中
                    </span>
                  ) : (
                    <span className="text-zinc-400 opacity-0 transition-opacity group-hover:opacity-100 dark:text-zinc-500">
                      选择这个角度
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* E. Guided Revision Panel */}
      <RevisionBox
        targetModule="topicRecommendation"
        mode={runMode}
        loading={isRevisingTopic}
        onSubmit={onReviseTopic}
        title="不满意这些角度？"
        subtitle="你不需要写完整指令。选择你想调整的方向，观复会重新生成 3 个角度。"
        submitLabel="重新生成 3 个角度"
        targetLabel={topicIntent.label}
      />

      {/* F. Final Action Area — 锁定选题后进入 Step 4 */}
      {context.contentTask.selectedTopicId ? (
        <div className="rounded-xl border-2 border-blue-300 bg-blue-50 p-5 dark:border-blue-700 dark:bg-blue-950/30">
          <div className="flex items-center justify-between">
            <div>
                <p className="text-sm font-medium text-blue-800 dark:text-blue-200">
                  已锁定{topicIntent.mode === "decomposeAngles" ? "切入视角" : "选题"}
                </p>
              <p className="mt-0.5 text-sm font-semibold text-blue-900 dark:text-blue-100">
                {context.contentTask.selectedTopic}
              </p>
              <p className="mt-1 text-xs text-blue-500 dark:text-blue-400">
                将基于当前选择进入内容成稿。
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateToCreativeTransform}
              disabled={!onNavigateToCreativeTransform}
              className="shrink-0 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-400"
            >
              使用当前角度进入内容成稿 →
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-5 text-center dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">
            请先选择一个选题作为本轮内容主题。
          </p>
        </div>
      )}

      {/* 修订记录提示 */}
      {revisionMessage && (
        <div className="rounded-lg bg-green-50 p-3 text-sm text-green-700 dark:bg-green-950 dark:text-green-400">
          {revisionMessage}
        </div>
      )}

      {/* Revision Memory Panel */}
      <RevisionMemoryPanel
        revisionMemory={context.revisionMemory}
        currentModule="topicRecommendation"
        context={context}
      />
    </div>
  );
}
