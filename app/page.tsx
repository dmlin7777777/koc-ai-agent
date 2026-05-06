"use client";

import { useState, useCallback, useEffect } from "react";
import type { KOCContext, RunMode, ModuleRunStatus, GuidedRevisionSubmission } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import AppShell from "@/components/layout/AppShell";
import { NAV_MODULES, findModuleBySub, type NavSubId } from "@/components/layout/StepSidebar";
import ModuleCard from "@/components/workspace/ModuleCard";
import { syncGlobalToActiveContent, writeFeedbackRecord } from "@/lib/contentItems";
import { createInitialContext, applySelectedVersion, loadPersistedContentItems, persistContentItems } from "@/lib/kocContext";
import ContentHub from "@/components/content-hub/ContentHub";

import { runTopicRecommender } from "@/lib/modules/topicRecommender";
import { runCreativeTransformation } from "@/lib/modules/creativeTransformation";
import { runActionableScriptBlueprint } from "@/lib/modules/actionableScriptBlueprint";
import { runProfileRefinement } from "@/lib/modules/profileRefinement";
import { runPositioningStrategy } from "@/lib/modules/positioningStrategy";
import { runPublishingStrategyPlanner } from "@/lib/modules/publishingStrategyPlanner";
import { runInteractionOptimizer } from "@/lib/modules/interactionOptimizer";
import { runLoopbackAttribution } from "@/lib/modules/loopbackAttribution";
import {
  buildRevisionInstructionWithSummary,
  appendRevisionHistory,
  markLatestRevisionOverwritten,
} from "@/lib/revision/revisionHelpers";
import ProfileInputStep from "@/components/steps/ProfileInputStep";
import PositioningStep from "@/components/steps/PositioningStep";
import StartPage from "@/components/onboarding/StartPage";

// ====== 各 Workspace Agent 状态面板配置 ======
const WORK_STATUS_CONFIGS: Record<string, WorkStatusConfig> = {
  "profile": {
    taskTitle: "生成账号画像",
    taskDescription:
      "观复会基于当前账号信息，梳理职业角色、目标受众和账号标签。",
    runningSteps: [
      "读懂你的账号资料…",
      "找准你的专业人设…",
      "挖掘你的内容闪光点…",
    ],
    completedOutputs: [
      { label: "账号角色", value: "—" },
      { label: "目标受众", value: "—" },
      { label: "业务目标", value: "—" },
    ],
    actionButtonLabel: "生成账号画像",
    progressReference: "填写账号资料后即可生成画像",
  },
"positioning": {
    taskTitle: "生成账号定位",
    taskDescription:
      "观复会基于账号信息，梳理人设方向、差异化定位和内容栏目。",
    runningSteps: [
      "看清你的账号定位...",
      "找到用户关注你的理由...",
      "规划适合你的内容发力点...",
      "整理表达风格与创作提醒...",
    ],
    completedOutputs: [],
    actionButtonLabel: "生成账号定位",
    progressReference: "基于你的账号画像与行业特征",
  },
"topic": {
    taskTitle: "内容切入",
    taskDescription:
      "正在基于你的定位与主打栏目，结合近期趋势推荐 3 个适合你的选题。",
    runningSteps: [
      "扫描主打栏目…",
      "匹配近期趋势…",
      "评估内容潜力…",
      "生成选题建议…",
    ],
    completedOutputs: [
      { label: "切入视角", value: "3 个角度" },
      { label: "策略路径", value: "避坑 / 专业拆解 / 案例复盘" },
    ],
    actionButtonLabel: "开始分析",
    progressReference: "基于定位策略与价值标签",
  },
"rewrite": {
    taskTitle: "内容成稿",
    taskDescription:
      "没文案先生成底稿，有文案就优化成稿。",
    runningSteps: [
      "读取内容角度与原始文案…",
      "构其理：构建内容骨架…",
      "织其文：优化传播表达…",
      "生成成稿版本…",
    ],
    completedOutputs: [
      { label: "诊断维度", value: "4 项评估" },
      { label: "成稿版本", value: "2-3 个版本" },
    ],
    actionButtonLabel: "开始内容成稿",
    progressReference: "基于内容策略四维诊断模型",
  },
"script": {
    taskTitle: "生成内容生产卡",
    taskDescription:
      "Agent 正在基于多来源输入生成内容生产卡，包含开头、正片结构、收尾互动和图文建议。",
    runningSteps: [
      "分析输入来源…",
      "构建开头 3 秒话术…",
      "规划正片结构…",
      "生成收尾互动引导…",
      "优化拍摄与字幕建议…",
    ],
    completedOutputs: [
      { label: "开头话术", value: "已生成" },
      { label: "正片结构", value: "已规划" },
      { label: "收尾互动", value: "已生成" },
    ],
    actionButtonLabel: "开始生成",
    progressReference: "基于多来源内容输入",
  },
"publishing": {
    taskTitle: "生成发布互动",
    taskDescription:
      "Agent 正在基于当前内容生成标题建议、发布时机、评论引导和互动回复方案。",
    runningSteps: [
      "分析发布输入来源…",
      "构建标题建议…",
      "生成私域启动文案…",
      "准备种子评论话术…",
      "规划互动运营方案…",
    ],
    completedOutputs: [
      { label: "发布窗口", value: "工作日晚上" },
      { label: "标题建议", value: "已生成" },
      { label: "互动方案", value: "已生成" },
    ],
    actionButtonLabel: "开始生成策略",
    progressReference: "基于内容类型与用户发布要求",
  },
"feedback": {
    taskTitle: "生成成长复盘",
    taskDescription:
      "Agent 基于反馈信号、评论样本和人工观察，整理下一轮内容优化方向和建议。",
    runningSteps: [
      "分析反馈信号…",
      "提炼用户反应洞察…",
      "生成下期选题建议…",
      "调整内容风格方向…",
      "更新修订记忆…",
    ],
    completedOutputs: [
      { label: "反馈总结", value: "已生成" },
      { label: "用户反应洞察", value: "已生成" },
      { label: "下期选题建议", value: "已生成" },
    ],
    actionButtonLabel: "生成成长复盘",
    progressReference: "基于反馈信号与内容表现",
  },
};

const MODULE_SUBTITLES = [
  "读懂账号资料，整理你的账号底稿。",
  "看清人设方向，规划接下来的内容重点。",
  "基于定位与灵感，拆解适合发布的内容角度。",
  "没文案先生成底稿，有文案就优化成稿。",
  "整理成可发布的内容生产卡。",
  "优化发布标题、评论引导与互动策略。",
  "复盘内容表现，沉淀策略记忆。",
];

/** 模块副标题映射 — 替代旧版 "正在整理XXX…" 过程文案。空字符串 = 不显示副标题 */
const MODULE_SUBTITLE_MAP: Partial<Record<NavSubId, string>> = {
  profile: "",
  positioning: "",
  topic: "基于当前内容项目，拆解适合发布的内容角度。",
  rewrite: "基于选题或原文，生成并优化可传播的内容表达。",
  script: "整理当前内容为可拍摄或可发布的生产结构。",
  publishing: "生成标题、发布时间、评论引导和互动回复建议。",
  feedback: "记录内容反馈，沉淀可复用的策略经验。",
  memory: "沉淀跨内容项目的有效经验，让后续创作持续优化。",
};

export default function Home() {
  const [activeSub, setActiveSub] = useState<NavSubId | null>(null);
  const runMode: RunMode = "ai";
  const [context, setRawContext] = useState<KOCContext | null>(() => {
    const base = createInitialContext();
    // Phase D: 加载持久化的 contentItems
    const persisted = loadPersistedContentItems();
    if (persisted) {
      return { ...base, contentItems: persisted.items, activeContentId: persisted.activeId };
    }
    return base;
  });
  /** Phase D3: 自动同步全局字段 → activeContentItem + localStorage 持久化 */
  const setContext = useCallback((updater: KOCContext | null | ((prev: KOCContext | null) => KOCContext | null)) => {
    setRawContext((prev) => {
      if (!prev) return null;
      const next = typeof updater === "function" ? (updater as (p: KOCContext) => KOCContext)(prev) : updater;
      if (!next) return null;
      const synced = next.activeContentId ? syncGlobalToActiveContent(next) : next;
      // Phase D: persist content items
      if (synced.contentItems) persistContentItems(synced);
      return synced;
    });
  }, []);
  const isWorkflowLoading = false;
  const [isRevisingTopic, setIsRevisingTopic] = useState(false);
  const [isRevisingCreative, setIsRevisingCreative] = useState(false);
  const [isRevisingScript, setIsRevisingScript] = useState(false);
  const [isGeneratingCreative, setIsGeneratingCreative] = useState(false);
  const [isGeneratingScript, setIsGeneratingScript] = useState(false);
  const setIsRevisingPublishing = useState(false)[1];
  const setIsRevisingFeedback = useState(false)[1];
  const [isApplyingFeedback, setIsApplyingFeedback] = useState(false);
  const [revisionMessage, setRevisionMessage] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [hasStarted, setHasStarted] = useState(false);
  const [isRevisingPositioning2, setIsRevisingPositioning2] = useState(false);
  const [isRevisingProfile1, setIsRevisingProfile1] = useState(false);
  const [moduleRunStatus, setModuleRunStatus] = useState<
    Record<string, ModuleRunStatus>
  >({});

  /** 标记哪些模块的输入已被用户修改（等待重新生成） */
  const [dirtyModules, setDirtyModules] = useState<Record<string, boolean>>({});

  // 进入工作台：直接进入，默认选中第一个模块的第一个子功能
  const handleEnter = useCallback(() => {
    if (!context || isWorkflowLoading) return;
    setHasStarted(true);
    const firstSub = NAV_MODULES[0]?.subs[0];
    if (firstSub && !activeSub) setActiveSub(firstSub.id);
  }, [context, isWorkflowLoading, activeSub]);

  // 处理子模块切换
  const handleSubChange = useCallback((subId: NavSubId) => {
    setActiveSub(subId);
    setRevisionMessage(null);
    setFallbackNotice(null);
  }, []);

  // 初始化：useState 从空初始上下文开始

  // ====== runModuleWithReveal — Agent 产出过程感（Phase 11.6） ======

  /** Phase 11.6 核心函数 — 运行指定模块的阶段性揭示流程 */
  const runModuleWithReveal = useCallback(
    async (subId: NavSubId) => {
      // 允许 ready / error / done 重新运行；running 不可重复触发
      const runnableStatuses: ModuleRunStatus[] = ["ready", "error", "done"];
      if (!runnableStatuses.includes(moduleRunStatus[subId])) {
        return;
      }
      setModuleRunStatus((prev) => ({ ...prev, [subId]: "running" }));

      try {
          switch (subId) {
            case "topic": {
              // 今日选题：调用 runTopicRecommender
              if (context && context.contentTask.selectedTopic) {
                const oldTopic = context.contentTask.selectedTopic;
                let nextCtx = context;
                setIsRevisingTopic(true);
                try {
                  nextCtx = await runTopicRecommender(context, "ai");
                  setContext(nextCtx);
                } finally {
                  setIsRevisingTopic(false);
                }
                // Fallback 检测：LLM 失败时 fallback 保留旧数据
                if (nextCtx.contentTask.selectedTopic === oldTopic) {
                  setFallbackNotice("AI 调用暂不可用，已使用预设内容。");
                }
              }
              break;
            }
            case "rewrite": {
              // 内容重组：直接调用 runCreativeTransformation 以获得返回的 context
              if (context) {
                const oldContent =
                  context.generatedContent.rewrittenVersions?.[0]?.content;
                let nextCtx = context;
                setIsGeneratingCreative(true);
                try {
                  nextCtx = await runCreativeTransformation(context, "ai");
                  setContext(nextCtx);
                } finally {
                  setIsGeneratingCreative(false);
                }
                // Fallback 检测
                if (
                  oldContent &&
                  nextCtx.generatedContent.rewrittenVersions?.[0]
                    ?.content === oldContent
                ) {
                  setFallbackNotice("AI 调用暂不可用，已使用预设内容。");
                }
              }
              break;
            }
            case "script": {
              // 短视频生产卡：直接调用 runActionableScriptBlueprint 以获得返回的 context
              if (context) {
                const oldHook =
                  context.generatedContent.scriptBlueprint?.hook;
                let nextCtx = context;
                setIsGeneratingScript(true);
                try {
                  nextCtx = await runActionableScriptBlueprint(context, "ai");
                  setContext(nextCtx);
                } finally {
                  setIsGeneratingScript(false);
                }
                // Fallback 检测
                if (
                  oldHook &&
                  nextCtx.generatedContent.scriptBlueprint?.hook === oldHook
                ) {
                  setFallbackNotice("AI 调用暂不可用，已使用预设内容。");
                }
              }
              break;
            }
            case "profile": {
              // 账号画像精炼：调用 runProfileRefinement
              if (context) {
                let nextCtx = context;
                nextCtx = await runProfileRefinement(context, "ai");
                setContext(nextCtx);
                // 跳过 fallback 检测：Profile Refinement 没有旧数据比较基准
              }
              break;
            }
            case "positioning": {
              // 账号定位策略：调用 runPositioningStrategy
              // 不吞异常 — skillRunner 内部处理 LLM/validate/fallback 失败
              // 真实 coding exception 直达外层 catch → moduleRunStatus = "error"
              // 跳过 fallback notice：宁可不显示也不要 false positive
              if (context) {
                const nextCtx = await runPositioningStrategy(context, "ai");
                setContext(nextCtx);
              }
              break;
            }
            case "publishing": {
              // 发布策略生成：调用 runPublishingStrategyPlanner
              if (context) {
                const oldTitle = context.publishPlan.titleSuggestion;
                let nextCtx = context;
                setIsRevisingPublishing(true);
                try {
                  nextCtx = await runPublishingStrategyPlanner(
                    context,
                    runMode
                  );
                  setContext(nextCtx);
                } finally {
                  setIsRevisingPublishing(false);
                }
                // Fallback 检测
                if (
                  oldTitle &&
                  nextCtx.publishPlan.titleSuggestion === oldTitle
                ) {
                  setFallbackNotice("AI 调用暂不可用，已使用预设内容。");
                }
              }
              break;
            }
            case "feedback": {
              // 成长反馈模拟：调用 runLoopbackAttribution
              if (context) {
                const oldSummary = context.feedbackMemory.summary;
                let nextCtx = context;
                setIsRevisingFeedback(true);
                try {
                  nextCtx = await runLoopbackAttribution(context, "ai");
                  // P1-8: 复盘结果绑定 activeContentItem.feedbackRecord
                  nextCtx = writeFeedbackRecord(nextCtx, {
                    summary: nextCtx.feedbackMemory.summary,
                    reviewId: `review-${Date.now()}`,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  });
                  setContext(nextCtx);
                } finally {
                  setIsRevisingFeedback(false);
                }
                // Fallback 检测
                if (
                  oldSummary &&
                  nextCtx.feedbackMemory.summary === oldSummary
                ) {
                  setFallbackNotice("AI 调用暂不可用，已使用预设内容。");
                }
              }
              break;
            }
            default:
              await new Promise((resolve) => setTimeout(resolve, 900));
          }
        setModuleRunStatus((prev) => ({ ...prev, [subId]: "done" }));
      } catch {
        // 真正崩溃（非 LLM fallback，skillRunner 绝不 throw）
        setModuleRunStatus((prev) => ({ ...prev, [subId]: "error" }));
        setFallbackNotice("模块运行异常，请检查配置后重试。");

        // H2: 确保任何异常场景下 loading flags 恢复 false
        setIsRevisingTopic(false);
        setIsGeneratingCreative(false);
        setIsGeneratingScript(false);
        setIsRevisingPublishing(false);
        setIsRevisingFeedback(false);
      }
    },
    [runMode, context, moduleRunStatus, setIsRevisingPublishing, setIsRevisingFeedback]
  );

  // ====== 用户输入更新处理（编辑素材与要求后调用） ======
  const handleInputsSaved = useCallback(
    (subId: NavSubId, updater: (ctx: KOCContext) => KOCContext) => {
      if (!context) return;
      const updated = updater(context);
      setContext(updated);
      setModuleRunStatus((prev) => {
        const statusReady = "ready" as ModuleRunStatus;
        const next: Record<string, ModuleRunStatus> = { ...prev, [subId]: statusReady };
        // 级联：画像完成后，定位自动就绪
        if (subId === "profile") next["positioning"] = statusReady;
        return next;
      });
      setDirtyModules((prev) => {
        const next = { ...prev, [subId]: true };
        if (subId === "profile") next["positioning"] = true;
        return next;
      });
    },
    [context]
  );

  // revisionMessage 自动清除
  useEffect(() => {
    if (revisionMessage) {
      const timer = setTimeout(() => setRevisionMessage(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [revisionMessage]);

  // fallbackNotice 自动清除（留更长时间给用户阅读）
  useEffect(() => {
    if (fallbackNotice) {
      const timer = setTimeout(() => setFallbackNotice(null), 8000);
      return () => clearTimeout(timer);
    }
  }, [fallbackNotice]);

  // ====== Revision Handlers ======

/** 将 GuidedRevisionSubmission 格式化为 revision history 的 userFeedback 字符串 */
function formatSubmissionFeedback(submission: GuidedRevisionSubmission): string {
  const parts: string[] = [];
  if (submission.selectedOptions.length > 0) {
    parts.push(
      "选择：" +
        submission.selectedOptions.map((o) => o.title).join("、")
    );
  }
  if (submission.freeText) {
    parts.push(`补充：${submission.freeText}`);
  }
  return parts.join("；");
}

  const handleTopicRevision = useCallback(
    async (submission: GuidedRevisionSubmission) => {
      if (!context || isRevisingTopic) return;
      if (!submission.selectedOptions.length && !submission.freeText) return;

      const userFeedback = formatSubmissionFeedback(submission);

      const instruction = buildRevisionInstructionWithSummary({
        userFeedback: submission.revisionInstruction,
        revisionSummary: context.revisionMemory?.summary,
      });
      const contextWithHistory = appendRevisionHistory(context, {
        targetModule: "topicRecommendation",
        userFeedback,
        revisionInstruction: instruction,
        overwrittenOutput: false,
      });

      setIsRevisingTopic(true);
      try {
        // AI Mode：清除旧选题让 runTopicRecommender 生成新的
        const ctxForRegen = false
          ? {
              ...contextWithHistory,
              contentTask: {
                ...contextWithHistory.contentTask,
                selectedTopic: "",
                selectedTopicId: undefined,
              },
            }
          : contextWithHistory;

        // 调用 runTopicRecommender（LLM 失败时走 fallback）
        const nextContext = await runTopicRecommender(
          ctxForRegen,
          runMode,
          runMode === "ai" ? instruction : undefined
        );
        const finalContext = markLatestRevisionOverwritten(nextContext, true);

        // 选题变更后重置下游全部状态 Step 4–6（内容已清空，需重新运行）
        setModuleRunStatus(prev => ({ ...prev, [3]: "ready", [4]: "ready", [5]: "ready" }));
        // 选题变更后清空下游 generatedContent + publishPlan + interactionPlan + guardrail
        setContext({
          ...finalContext,
          generatedContent: {
            ...finalContext.generatedContent,
            beforeDiagnostics: undefined,
            rewrittenVersions: undefined,
            selectedVersionId: undefined,
            scriptBlueprint: undefined,
          },
          publishPlan: {},
          interactionPlan: {
            highFrequencyQuestions: [],
            replyTemplates: [],
            commentAvoidance: [],
          },
          guardrail: {
            riskFlags: [],
            safeRewriteSuggestions: [],
          },
        });
        setRevisionMessage("已根据你的反馈重新生成选题建议。");
      } catch {
        setContext(markLatestRevisionOverwritten(context, false));
        setRevisionMessage("AI 修订失败，已保留原结果。");
      } finally {
        setIsRevisingTopic(false);
      }
    },
    [context, isRevisingTopic, setModuleRunStatus]
  );

  const handleCreativeRevision = useCallback(
    async (submission: GuidedRevisionSubmission) => {
      if (!context || isRevisingCreative) return;
      if (!submission.selectedOptions.length && !submission.freeText) return;

      const userFeedback = formatSubmissionFeedback(submission);

      const instruction = buildRevisionInstructionWithSummary({
        userFeedback: submission.revisionInstruction,
        revisionSummary: context.revisionMemory?.summary,
      });
      const contextWithHistory = appendRevisionHistory(context, {
        targetModule: "creativeTransformation",
        userFeedback,
        revisionInstruction: instruction,
        overwrittenOutput: false,
      });

      setIsRevisingCreative(true);
      try {
        // runCreativeTransformation 调用 LLM Skill Pipeline，失败时走 fallback
        const nextContext = await runCreativeTransformation(
          contextWithHistory,
          runMode,
          runMode === "ai" ? instruction : undefined
        );
        const finalContext = markLatestRevisionOverwritten(nextContext, true);

        // Step 4 revision 不能重置 Step 3 的 topicSuggestions / selectedTopicId。
        // 但必须清除下游：清空 selectedVersionId，标记 Step 5/6 dirty，
        // 清空 guardrail，因为脚本/发布策略依赖旧改写版本。
        setContext({
          ...finalContext,
          generatedContent: {
            ...finalContext.generatedContent,
            selectedVersionId: undefined,
            scriptBlueprint: undefined,
          },
          guardrail: {
            riskFlags: [],
            safeRewriteSuggestions: [],
          },
        });
        setModuleRunStatus((prev) => ({
          ...prev,
          [4]: "ready", // Step 5 ScriptBlueprint
          [5]: "ready", // Step 6 PublishStrategy
        }));
        setDirtyModules((prev) => ({
          ...prev,
          [4]: true,
          [5]: true,
        }));
        setRevisionMessage("已根据你的反馈重新生成改写版本。");
      } catch {
        setContext(markLatestRevisionOverwritten(context, false));
        setRevisionMessage("AI 修订失败，已保留原结果。");
      } finally {
        setIsRevisingCreative(false);
      }
    },
    [context, isRevisingCreative]
  );

  const handleScriptRevision = useCallback(
    async (submission: GuidedRevisionSubmission) => {
      if (runMode !== "ai" || !context) return;
      if (!submission.selectedOptions.length && !submission.freeText) return;

      const userFeedback = formatSubmissionFeedback(submission);

      setIsRevisingScript(true);
      try {
        const instruction = buildRevisionInstructionWithSummary({
          userFeedback: submission.revisionInstruction,
          revisionSummary: context.revisionMemory?.summary,
        });
        const contextWithHistory = appendRevisionHistory(context, {
          targetModule: "scriptBlueprint",
          userFeedback,
          revisionInstruction: instruction,
          overwrittenOutput: false,
        });
        const nextContext = await runActionableScriptBlueprint(
          contextWithHistory,
          runMode,
          instruction
        );
        const finalContext = markLatestRevisionOverwritten(nextContext, true);
        setContext(finalContext);
        setRevisionMessage("已根据你的反馈重新生成内容生产卡。");
      } catch {
        setContext(markLatestRevisionOverwritten(context, false));
        setRevisionMessage("AI 修订失败，已保留原结果。");
      } finally {
        setIsRevisingScript(false);
      }
    },
    [context]
  );

  // ====== Step 2 Revision: 用户"我想改改" → 重新规划定位 ======

  const handleRevisePositioning = useCallback(
    async (instruction: string) => {
      if (!context) return;
      setIsRevisingPositioning2(true);
      setRevisionMessage(null);
      try {
        const nextCtx = await runPositioningStrategy(
          context,
          runMode,
          instruction
        );
        setContext(nextCtx);
        setRevisionMessage("已重新规划定位。新的比例更偏向你刚刚强调的创作重点。");
      } catch {
        setRevisionMessage("调整失败，已保留当前定位结果。你可以稍后再试。");
      } finally {
        setIsRevisingPositioning2(false);
      }
    },
    [context]
  );

  // ====== Step 1 Revision: 用户"再帮我看看" → 重新整理画像 ======

  const handleReviseProfile = useCallback(
    async (instruction: string) => {
      if (!context) return;
      setIsRevisingProfile1(true);
      setRevisionMessage(null);
      try {
        const nextCtx = await runProfileRefinement(
          context,
          runMode,
          instruction
        );
        setContext(nextCtx);
        setRevisionMessage("已重新整理画像。新的账号底稿更贴近你的补充。");
      } catch {
        setRevisionMessage("整理失败，已保留当前画像。你可以稍后再试。");
      } finally {
        setIsRevisingProfile1(false);
      }
    },
    [context]
  );

  // ====== Phase 11.9: AI Mode 3选1 — 用户切换选题 ======

  const handleSelectTopic = useCallback(
    (topicId: string) => {
      if (!context) return;
      const topic = context.contentTask.topicSuggestions?.find(
        (t) => t.id === topicId
      );
      if (!topic || topic.title === context.contentTask.selectedTopic) return;

      // 更新选中选题
      setContext((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          contentTask: {
            ...prev.contentTask,
            selectedTopic: topic.title,
            selectedTopicId: topic.id,
            topicType: topic.type,
            contentGoal: topic.goal,
            originalDraft: "",
          },
          // 选题切换 → 清空下游生成结果 + guardrail 风险标记
          generatedContent: {
            ...prev.generatedContent,
            beforeDiagnostics: undefined,
            rewrittenVersions: undefined,
            selectedVersionId: undefined,
            scriptBlueprint: undefined,
          },
          guardrail: {
            riskFlags: [],
            safeRewriteSuggestions: [],
          },
        };
      });
      // 重置下游模块状态（内容重组 + 内容生产卡待重新生成）
      setModuleRunStatus((prev) => ({
        ...prev,
        [3]: "ready",
        [4]: "ready",
      }));
      // 标记下游模块为"已过期"（需重新生成后才清除 dirty 标记）
      setDirtyModules((prev) => ({
        ...prev,
        [3]: true,
        [4]: true,
      }));
      setRevisionMessage(`已切换至选题：「${topic.title}」`);
    },
    [context]
  );

  async function handleGenerateCreative() {
    if (isGeneratingCreative || !context) return;
    setIsGeneratingCreative(true);
    setModuleRunStatus((prev) => ({ ...prev, [3]: "running" }));
    try {
      const nextContext = await runCreativeTransformation(context, "ai");
      const hasRewriteResult =
        (nextContext.generatedContent?.rewrittenVersions?.length ?? 0) > 0;
      if (!hasRewriteResult) {
        setModuleRunStatus((prev) => ({ ...prev, [3]: "error" }));
        setFallbackNotice("内容成稿生成结果为空，请重新生成。");
        return;
      }
      setContext(nextContext);
      setModuleRunStatus((prev) => ({ ...prev, [3]: "done" }));
    } catch (error) {
      console.warn("[GenerateCreative] failed", error);
      setModuleRunStatus((prev) => ({ ...prev, [3]: "error" }));
      setFallbackNotice("内容成稿生成失败，请重试。");
    } finally {
      setIsGeneratingCreative(false);
    }
  }

  async function handleGenerateScript() {
    if (isGeneratingScript || !context) return;

    setIsGeneratingScript(true);
    setModuleRunStatus((prev) => ({ ...prev, [4]: "running" }));
    try {
      const nextContext = await runActionableScriptBlueprint(context, "ai");
      const hasBlueprint =
        nextContext.generatedContent?.scriptBlueprint?.hook &&
        (nextContext.generatedContent?.scriptBlueprint?.points?.length ?? 0) > 0;
      if (!hasBlueprint) {
        setModuleRunStatus((prev) => ({ ...prev, [4]: "error" }));
        setFallbackNotice("内容生产卡生成结果为空，请重试。");
        return;
      }
      setContext(nextContext);
      setModuleRunStatus((prev) => ({ ...prev, [4]: "done" }));
    } catch (error) {
      console.warn("[GenerateScript] failed", error);
      setModuleRunStatus((prev) => ({ ...prev, [4]: "error" }));
      setFallbackNotice("内容生产卡生成失败，请重试。");
    } finally {
      setIsGeneratingScript(false);
    }
  }

  async function handleApplyFeedbackHint() {
    if (!context || isApplyingFeedback) return;
    setIsApplyingFeedback(true);
    try {
      // Feedback Loop: 标记反馈已应用，然后回到今日选题模块重新开始选题循环
      const nextContext = {
        ...context,
        feedbackMemory: {
          ...context.feedbackMemory,
          appliedStrategyHint: true,
        },
      };
      setContext(nextContext);
      setActiveSub("topic"); // 回到内容切入模块
      setRevisionMessage("本期反馈已记录，已回到今日选题模块。Agent 将参考本次反馈优化下一期选题。");
    } catch (error) {
      console.warn("[ApplyFeedbackHint] failed", error);
    } finally {
      setIsApplyingFeedback(false);
    }
  }

  // ====== Guardrail Handler ======

  const handleGuardrailFix = useCallback((updatedContext: KOCContext) => {
    setContext(updatedContext);
  }, []);

  // ====== 版本选择 Handler ======

  const handleSelectRewrittenVersion = useCallback(
    (versionId: string) => {
      if (!context) return;
      setContext(applySelectedVersion(context, versionId));
    },
    [context]
  );

  // ====== 渲染 ======

  if (!hasStarted) {
    return (
      <StartPage
        onEnter={handleEnter}
        isLoading={isWorkflowLoading || !context}
      />
    );
  }

  const stepContent = getStepPlaceholder(activeSub);
  const userInputSourceBadge = "";
  const userInputSourceNote = "";

  return (
    <AppShell
      activeSub={activeSub}
      context={context}
      runMode={runMode}

      moduleRunStatus={moduleRunStatus}
      onSubChange={handleSubChange}
      onUpdateContext={(updater) => setContext((prev) => (prev ? updater(prev) : prev))}
    >
      <div className={`flex w-full flex-col gap-6 ${activeSub && findModuleBySub(activeSub)?.id === "content" ? "" : "mx-auto max-w-3xl"}`}>
        {/* 步骤标题 — 内容管理模块由 ContentHub 自行渲染，不显示顶层标题 */}
        {!(activeSub && findModuleBySub(activeSub)?.id === "content") && (
        <div>
          <h1 className="text-xl font-semibold text-zinc-800 dark:text-zinc-100">
            {NAV_MODULES.find(m => m.subs.some(s => s.id === activeSub))?.subs.find(s => s.id === activeSub)?.label ?? "选择一个模块开始"}
          </h1>
          {(isWorkflowLoading || (activeSub && MODULE_SUBTITLE_MAP[activeSub])) && (
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              {isWorkflowLoading
                ? "正在初始化演示流程…"
                : activeSub
                  ? (MODULE_SUBTITLE_MAP[activeSub]
                    ?? `正在进行${NAV_MODULES.flatMap(m => m.subs).find(s => s.id === activeSub)!.label}…`)
                  : "选择一个模块开始"}
            </p>
          )}
        </div>
        )}

        {/* Phase D2: 内容池 — 仅在内容管理模块显示 */}
        {/* 已移至 ContentHub 内部 */}

        {/* Fallback 轻量提示 — AI Mode LLM 失败时显示（内容管理模块内由 ContentHub 自行渲染） */}
        {fallbackNotice && activeSub && findModuleBySub(activeSub)?.id !== "content" && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
            <span className="font-medium">提示：</span>
            {fallbackNotice}
          </div>
        )}

        {/* 步骤内容 */}
        {isWorkflowLoading ? (
          <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-zinc-200 p-16 dark:border-zinc-700">
            <div className="text-center">
              <div className="text-4xl text-zinc-300 dark:text-zinc-600">
                {stepContent.icon}
              </div>
              <p className="mt-4 text-sm text-zinc-400 dark:text-zinc-500">
                正在运行 8 步管线…
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* 内容管理 → Content Hub（对象导向内容项目工作台） */}
            {activeSub && findModuleBySub(activeSub)?.id === "content" && (
              <ContentHub
                context={context}
                runMode={runMode}
                moduleRunStatus={moduleRunStatus}
                dirtyModules={dirtyModules}
                revisionMessage={revisionMessage}
                fallbackNotice={fallbackNotice}
                isRevisingTopic={isRevisingTopic}
                isRevisingCreative={isRevisingCreative}
                isRevisingScript={isRevisingScript}
                isGeneratingCreative={isGeneratingCreative}
                isGeneratingScript={isGeneratingScript}
                workStatusConfigs={WORK_STATUS_CONFIGS}
                onUpdateContext={(updater) => setContext((prev) => (prev ? updater(prev) : prev))}
                onRun={runModuleWithReveal}
                onTopicRevision={handleTopicRevision}
                onCreativeRevision={handleCreativeRevision}
                onScriptRevision={handleScriptRevision}
                onSelectTopic={handleSelectTopic}
                onSelectRewrittenVersion={handleSelectRewrittenVersion}
                onGenerateCreative={handleGenerateCreative}
                onGenerateScript={handleGenerateScript}
                onGuardrailFix={handleGuardrailFix}
                onInputsSaved={handleInputsSaved}
                onApplyFeedbackHint={handleApplyFeedbackHint}
                isApplyingFeedback={isApplyingFeedback}
              />
            )}
            {/* 模块 1: 账号画像 */}
            {activeSub === "profile" && (
              <ModuleCard
                step="profile"
                label={NAV_MODULES[0].subs[0].label}
                subtitle={"读懂账号资料，整理你的账号底稿。"}
                status={moduleRunStatus["profile"]}
              >
              <ProfileInputStep
                context={context}
                shouldRevealResult={
                  moduleRunStatus["profile"] === "done"
                }
                onRun={() => runModuleWithReveal("profile")}
                moduleStatus={moduleRunStatus["profile"]}
                workStatusConfig={{
                  ...WORK_STATUS_CONFIGS["profile"],
                  actionButtonLabel:
                    dirtyModules["profile"] && moduleRunStatus["profile"] === "ready"
                      ? "输入已更新，可重新生成"
                      : WORK_STATUS_CONFIGS["profile"].actionButtonLabel,
                }}
                showDirtyBadge={!!dirtyModules["profile"]}
                onInputsSaved={(updater) => handleInputsSaved("profile", updater)}
                sourceBadge={userInputSourceBadge}
                sourceNote={userInputSourceNote}
                onReviseProfile={handleReviseProfile}
                isRevisingProfile={isRevisingProfile1}
              />
              </ModuleCard>
            )}

            {/* 模块 2: 账号定位 */}
            {activeSub === "positioning" && (
              <ModuleCard step="positioning" label={NAV_MODULES[0].subs[1].label} subtitle={MODULE_SUBTITLES[1]} status={moduleRunStatus["positioning"]}>
              <PositioningStep
                context={context}
                shouldRevealResult={
                  moduleRunStatus["positioning"] === "done"
                }
                onRun={() => runModuleWithReveal("positioning")}
                moduleStatus={moduleRunStatus["positioning"]}
                workStatusConfig={WORK_STATUS_CONFIGS["positioning"]}
                showDirtyBadge={!!dirtyModules["positioning"]}
                onInputsSaved={(updater) => handleInputsSaved("positioning", updater)}
                sourceBadge={userInputSourceBadge}
                sourceNote={userInputSourceNote}
                onRevisePositioning={handleRevisePositioning}
                isRevisingPositioning={isRevisingPositioning2}
              />
              </ModuleCard>
            )}

            {/* 模块 3: 今日选题 */}
            {/* 内容模块 (topic/rewrite/script/publishing/feedback) 已迁移至 ContentHub */}
          </>
        )}

        {/* 导航按钮 — 内容模块内由 ContentHub 自行导航 */}
        {activeSub && activeSub !== "memory" && findModuleBySub(activeSub)?.id !== "content" && (
        <div className="flex justify-between">
          <button
            disabled={activeSub === "profile" || isWorkflowLoading}
            onClick={() => {
              const mod = findModuleBySub(activeSub);
              if (!mod) return;
              const idx = mod.subs.findIndex(s => s.id === activeSub);
              if (idx > 0) handleSubChange(mod.subs[idx - 1].id);
            }}
            className="rounded-lg border border-zinc-200 px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 disabled:opacity-30 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            ← 上一模块
          </button>

          <button
            disabled={activeSub === "positioning" || isWorkflowLoading}
            onClick={() => {
              const mod = findModuleBySub(activeSub);
              if (!mod) return;
              const idx = mod.subs.findIndex(s => s.id === activeSub);
              if (idx < mod.subs.length - 1) handleSubChange(mod.subs[idx + 1].id);
            }}
            className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-30 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            下一模块 →
          </button>
        </div>
        )}
      </div>
    </AppShell>
  );
}

function getStepPlaceholder(subId: NavSubId | null): { subtitle: string; icon: string; placeholder: string } {
  const sub = subId ? NAV_MODULES.flatMap(m => m.subs).find(s => s.id === subId) : null;
  return { subtitle: sub ? `正在整理${sub.label}…` : "选择一个模块开始", icon: "📋", placeholder: sub ? `尚未生成${sub.label}，点击上方按钮开始。` : "请从导航中选择一个模块。" };
}

