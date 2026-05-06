"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KOCContext, ModuleRunStatus } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import { hasPositioningMemory } from "@/lib/memory/selectRelevantMemory";

type ProfileInputStepProps = {
  context: KOCContext | null;
  shouldRevealResult?: boolean;
  onRun?: () => void;
  moduleStatus?: ModuleRunStatus;
  workStatusConfig?: WorkStatusConfig;
  showDirtyBadge?: boolean;
  onInputsSaved?: (updater: (ctx: KOCContext) => KOCContext) => void;
  sourceBadge?: string;
  sourceNote?: string;
  /** Step 1 Revision: 用户提交修正意见 → 重新整理画像 */
  onReviseProfile?: (instruction: string) => Promise<void>;
  /** Step 1 Revision: 是否正在重新整理 */
  isRevisingProfile?: boolean;
};

/** 快捷 Chip 选项 */
const PROFILE_REVISION_CHIPS = [
  "角色不太准",
  "目标用户要调整",
  "内容方向想补充",
  "语气想更自然",
  "风险提醒太重",
  "换个角度看看",
] as const;

/** 轻量关键词高亮：在文本中匹配关键词并加重 */

// ====== Placeholder + 状态检测 ======

/** 判断值是否为 placeholder（不计入"已完成"） */
function isPlaceholder(val: unknown): boolean {
  if (val === null || val === undefined) return true;
  if (typeof val === "string") {
    const trimmed = val.trim();
    if (trimmed === "") return true;
    const knownPlaceholders = [
      "未填写", "等待填写", "暂无", "暂未填写", "暂未生成", "—",
    ];
    if (knownPlaceholders.includes(trimmed)) return true;
    return false;
  }
  return false;
}

/** 检查 profile 是否有真实 AI 分析结果（非 placeholder 字段 ≥2） */
function hasRealProfileResult(profile: KOCContext["creatorProfile"]): boolean {
  const aiFields = [
    profile.profileTags?.length ?? 0,       // 账号标签
    profile.contentStrengths?.length ?? 0,   // 内容优势
    profile.riskBoundarySuggestions?.length ?? 0, // 风险边界
    profile.missingInfoQuestions?.length ?? 0,    // 补充信息
  ];
  // 至少 2 个 AI 生成字段非空
  return aiFields.filter((n) => n > 0).length >= 2;
}

/** 检查是否有真实用户输入 */
function hasRealProfileInput(profile: KOCContext["creatorProfile"]): boolean {
  const inputFields = [
    profile.role,
    profile.accountIntro,
    profile.targetAudience,
    profile.businessGoal,
  ];
  return inputFields.filter((v) => !isPlaceholder(v)).length >= 2;
}

function HighlightKeywords({ text, keywords }: { text: string; keywords: string[] }) {
  if (!text || keywords.length === 0) return <span>{text || "—"}</span>;
  let result = text;
  for (const kw of keywords) {
    if (kw.length < 2) continue;
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    result = result.replace(
      new RegExp(`(${escaped})`, "g"),
      "<mark>$1</mark>"
    );
  }
  const parts = result.split(/(<mark>.*?<\/mark>)/g);
  return (
    <>
      {parts.map((part, i) =>
        part.startsWith("<mark>") ? (
          <mark
            key={i}
            className="rounded bg-amber-100 px-0.5 font-semibold text-zinc-800 dark:bg-amber-900/40 dark:text-amber-200"
          >
            {part.replace(/<\/?mark>/g, "")}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      )}
    </>
  );
}

/** 轻量 Skeleton 占位卡片：模拟账号画像卡片结构，仅用于 running 状态 */
function SkeletonProfileCard() {
  return (
    <div className="rounded-xl border border-blue-200 bg-white p-6 dark:border-blue-800 dark:bg-zinc-900">
      {/* 标题占位 */}
      <div className="mb-5 h-5 w-20 animate-pulse rounded bg-zinc-200 dark:bg-zinc-700" />

      {/* 2x2 基础画像占位 */}
      <div className="grid grid-cols-2 gap-x-8 gap-y-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i}>
            <div className="mb-1.5 h-3 w-14 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="h-4 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        ))}
      </div>

      {/* 标签区占位 */}
      <div className="mt-5 border-t border-zinc-100 pt-4 dark:border-zinc-700">
        <div className="mb-2.5 h-3 w-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
        <div className="flex flex-wrap gap-1.5">
          {[44, 56, 48, 40].map((w, i) => (
            <div
              key={i}
              className="h-6 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800"
              style={{ width: `${w}px` }}
            />
          ))}
        </div>
      </div>

      {/* 双栏占位：内容优势 + 风险边界 */}
      <div className="mt-5 grid gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-700 sm:grid-cols-2">
        {/* 左：内容优势 */}
        <div>
          <div className="mb-2.5 h-3 w-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="mb-2 flex items-start gap-2">
              <div className="mt-1 h-3 w-3 shrink-0 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-4 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
        {/* 右：风险边界 */}
        <div>
          <div className="mb-2.5 h-3 w-16 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
          {[1, 2, 3].map((i) => (
            <div key={i} className="mb-2 flex items-start gap-2">
              <div className="mt-1 h-3 w-3 shrink-0 animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
              <div className="h-4 w-full animate-pulse rounded bg-zinc-100 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      </div>

      {/* 底部来源占位 */}
      <div className="mt-5 border-t border-zinc-100 pt-3 dark:border-zinc-700">
        <div className="h-5 w-28 animate-pulse rounded-full bg-zinc-100 dark:bg-zinc-800" />
      </div>
    </div>
  );
}

const LOADING_STEPS = [
  "读懂你的账号资料...",
  "找准你的专业人设...",
  "挖掘你的内容闪光点...",
] as const;

const MIN_DURATION_MS = 900;

export default function ProfileInputStep({
  context,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  onReviseProfile,
  isRevisingProfile = false,
}: ProfileInputStepProps) {
  const handleSave = useCallback(
    (items: UserInputItem[]) => {
      if (!onInputsSaved) return;
      onInputsSaved((ctx) => ({
        ...ctx,
        creatorProfile: {
          ...ctx.creatorProfile,
          role: (items[0]?.value as string) || ctx.creatorProfile.role,
          accountIntro: (items[1]?.value as string) || ctx.creatorProfile.accountIntro,
          targetAudience: (items[2]?.value as string) || ctx.creatorProfile.targetAudience,
          businessGoal: (items[3]?.value as string) || ctx.creatorProfile.businessGoal,
        },
      }));
    },
    [onInputsSaved]
  );

  /** Phase 12A-2B: 检测定位反馈记忆（预留徽章，必须在 early return 前） */
  const showMemoryBadge = useMemo(
    () => (context ? hasPositioningMemory(context) : false),
    [context]
  );

  /** 核心关键词（用于高亮，必须在 early return 前） */
  const highlightKeywords = useMemo(() => {
    if (!context) return [];
    const p = context.creatorProfile;
    const kws: string[] = [];
    if (p.role) kws.push(...p.role.split(/[，,、\s]+/).filter((s) => s.length >= 2));
    if (p.targetAudience) kws.push(...p.targetAudience.split(/[，,、\s]+/).filter((s) => s.length >= 2));
    return [...new Set(kws)].slice(0, 6);
  }, [context?.creatorProfile?.role, context?.creatorProfile?.targetAudience]);

  // ====== Loading 体验优化 ======

  /** 阶段性 loading 文案索引 */
  const [loadingStepIndex, setLoadingStepIndex] = useState(0);

  /** 最低展示时长：running 结束后仍保持骨架一段时间 */
  const runningStartedRef = useRef<number>(0);
  const [forceShowSkeleton, setForceShowSkeleton] = useState(false);

  // loading 文案循环切换
  useEffect(() => {
    if (moduleStatus !== "running") return;

    // running 进入时重置文案索引（async defer 避免 effect body 直接 setState）
    const resetId = setTimeout(() => setLoadingStepIndex(0), 0);

    const interval = setInterval(() => {
      setLoadingStepIndex((prev) => (prev + 1) % LOADING_STEPS.length);
    }, 800);

    return () => {
      clearTimeout(resetId);
      clearInterval(interval);
    };
  }, [moduleStatus]);

  // 最低展示时长管理
  useEffect(() => {
    if (moduleStatus === "running") {
      runningStartedRef.current = Date.now();
      return;
    }
    // 从 running → 非 running 时，检查是否需要延长展示
    if (runningStartedRef.current > 0) {
      const elapsed = Date.now() - runningStartedRef.current;
      if (elapsed < MIN_DURATION_MS) {
        setForceShowSkeleton(true);
        const remaining = MIN_DURATION_MS - elapsed;
        const timer = setTimeout(() => {
          setForceShowSkeleton(false);
          runningStartedRef.current = 0;
        }, remaining);
        return () => clearTimeout(timer);
      }
      runningStartedRef.current = 0;
    }
  }, [moduleStatus]);

  const isShowingSkeleton = moduleStatus === "running" || forceShowSkeleton;

  // ====== Step 1 Revision State（必须在 early return 之前）======
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [freeText, setFreeText] = useState("");
  const [revisionSubmitted, setRevisionSubmitted] = useState(false);

  const toggleChip = useCallback((chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  }, []);

  const buildInstruction = useCallback(() => {
    const parts: string[] = [];
    if (selectedChips.length > 0) {
      parts.push(`用户希望${selectedChips.join("、")}。`);
    }
    if (freeText.trim()) {
      parts.push(`补充说明：${freeText.trim()}`);
    }
    return parts.join(" ") || "用户希望调整账号画像。";
  }, [selectedChips, freeText]);

  const handleSubmitRevision = useCallback(async () => {
    if (!onReviseProfile) return;
    setRevisionSubmitted(true);
    try {
      await onReviseProfile(buildInstruction());
    } finally {
      setRevisionSubmitted(false);
    }
  }, [onReviseProfile, buildInstruction]);

  const handleCancelRevision = useCallback(() => {
    setSelectedChips([]);
    setFreeText("");
  }, []);

  if (!context) {
    return (
      <div className="flex flex-1 items-center justify-center rounded-xl border-2 border-dashed border-zinc-200 p-16 dark:border-zinc-700">
        <div className="text-center">
          <p className="text-sm text-zinc-400 dark:text-zinc-500">请先开始演示流程</p>
        </div>
      </div>
    );
  }

  const profile = context.creatorProfile; // ensure we use context non-null

  const tags = profile.profileTags ?? [];
  const strengths = profile.contentStrengths ?? [];
  const risks = profile.riskBoundarySuggestions ?? [];
  const missing = profile.missingInfoQuestions ?? [];

  // 状态判定
  const realResult = hasRealProfileResult(profile);
  const hasInput = hasRealProfileInput(profile);

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (isShowingSkeleton) return {
      title: "正在生成账号画像",
      description: "正在梳理账号信息，生成专业画像...",
      button: "生成中...",
    };
    if (moduleStatus === "error") return {
      title: "生成失败",
      description: "上一次生成遇到问题，请重试。",
      button: "重新生成",
    };
    if (!hasInput) return {
      title: "等待账号信息",
      description: "填写行业、账号简介、目标受众和业务目标后，可生成账号画像。",
      button: "编辑信息",
    };
    if (realResult) return {
      title: "账号画像已生成",
      description: "账号画像已生成，你可以查看结果或重新生成。",
      button: "重新生成账号画像",
    };
    return {
      title: "生成账号画像",
      description: "观复会基于当前账号信息，梳理职业角色、目标受众和账号标签。",
      button: "生成账号画像",
    };
  })();

  // 模块展示状态：与父组件 ModuleCard 共享同一来源
  const displayStatus: ModuleRunStatus = moduleStatus;

  const inputItems: UserInputItem[] = [
    { label: "行业", value: profile.role || "" },
    { label: "账号简介", value: profile.accountIntro },
    { label: "目标受众", value: profile.targetAudience },
    { label: "业务目标", value: profile.businessGoal },
  ];

  // 运行前：空状态
  if (!shouldRevealResult) {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={inputItems}
          editable={true}
          onSave={handleSave}
          showDirtyBadge={showDirtyBadge}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            creatorProfile: {
              ...ctx.creatorProfile,
              role: "房产中介 / 经纪人",
              accountIntro: "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。熟悉深圳各个片区的交易流程、税费政策和常见陷阱。",
              targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
              businessGoal: "获客到店咨询，最终成交二手房交易",
            },
          }))}
        />
        <AgentWorkStatusPanel
          status={displayStatus}
          config={{
            taskTitle: actionCardConfig.title,
            taskDescription: actionCardConfig.description,
            runningSteps: isShowingSkeleton ? [LOADING_STEPS[loadingStepIndex]] : (workStatusConfig?.runningSteps ?? []),
            progressReference: isShowingSkeleton
              ? actionCardConfig.description
              : workStatusConfig?.progressReference,
            completedOutputs: [],
            actionButtonLabel: workStatusConfig?.actionButtonLabel ?? actionCardConfig.button,
          }}
          onRunAction={isShowingSkeleton ? undefined : (hasInput ? onRun : undefined)}
          rerunLabel={realResult ? "重新生成账号画像" : undefined}
        />
        {/* 运行中 / 空状态：三态区分 */}
        {isShowingSkeleton ? (
          <SkeletonProfileCard />
        ) : (
          <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 dark:border-zinc-700 dark:bg-zinc-900/30">
            <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
              画像生成后，你将在这里看到：
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400 dark:text-zinc-500">
              <span>· 职业角色</span>
              <span>· 目标受众</span>
              <span>· 账号标签</span>
              <span>· 内容优势</span>
              <span>· 风险边界建议</span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 已揭示结果 → 按真实结果分两态
  // Case A: 已揭示但无真实结果 → 空状态/就绪态
  if (shouldRevealResult && !realResult && !isShowingSkeleton) {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={inputItems}
          editable={true}
          onSave={handleSave}
          showDirtyBadge={showDirtyBadge}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            creatorProfile: {
              ...ctx.creatorProfile,
              role: "房产中介 / 经纪人",
              accountIntro: "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。熟悉深圳各个片区的交易流程、税费政策和常见陷阱。",
              targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
              businessGoal: "获客到店咨询，最终成交二手房交易",
            },
          }))}
        />
        <AgentWorkStatusPanel
          status={displayStatus}
          config={{
            taskTitle: actionCardConfig.title,
            taskDescription: actionCardConfig.description,
            runningSteps: workStatusConfig?.runningSteps ?? [],
            completedOutputs: [],
            actionButtonLabel: workStatusConfig?.actionButtonLabel ?? actionCardConfig.button,
          }}
          onRunAction={hasInput ? onRun : undefined}
        />
        {/* 空状态说明 */}
        <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 dark:border-zinc-700 dark:bg-zinc-900/30">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            画像生成后，你将在这里看到：
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400 dark:text-zinc-500">
            <span>· 职业角色</span>
            <span>· 目标受众</span>
            <span>· 账号标签</span>
            <span>· 内容优势</span>
            <span>· 风险边界建议</span>
          </div>
        </div>
      </div>
    );
  }

  // Case B: 有真实结果 → 完整展示
  return (
    <div className="space-y-6">
      <UserInputPanel
        items={inputItems}
        editable={true}
        onSave={handleSave}
        showDirtyBadge={showDirtyBadge}
        sourceBadge={sourceBadge}
        sourceNote={sourceNote}
        onLoadExample={() => onInputsSaved?.((ctx) => ({
          ...ctx,
          creatorProfile: {
            ...ctx.creatorProfile,
            role: "房产中介 / 经纪人",
            accountIntro: "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。熟悉深圳各个片区的交易流程、税费政策和常见陷阱。",
            targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
            businessGoal: "获客到店咨询，最终成交二手房交易",
          },
        }))}
      />

      {/* 策略记忆徽章（预留） */}
      {showMemoryBadge && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-700 dark:border-blue-800 dark:bg-blue-950/30 dark:text-blue-300">
          ✨ 已参考上轮反馈
        </div>
      )}

      {/* 账号画像主卡片 */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
          账号画像
        </h2>

        {/* 基础画像区 */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">职业角色</p>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              <HighlightKeywords text={profile.role || "—"} keywords={highlightKeywords} />
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">账号简介</p>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              <HighlightKeywords text={profile.accountIntro || "—"} keywords={highlightKeywords} />
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">目标受众</p>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              <HighlightKeywords text={profile.targetAudience || "—"} keywords={highlightKeywords} />
            </p>
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">业务目标</p>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">{profile.businessGoal || "—"}</p>
          </div>
        </div>

        {/* 账号标签 */}
        {tags.length > 0 && (
          <div className="mt-4 border-t border-zinc-100 pt-4 dark:border-zinc-700">
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">账号标签</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {tags.map((tag, i) => (
                <span
                  key={i}
                  className="inline-flex rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 内容优势 + 风险边界 双栏 */}
        {(strengths.length > 0 || risks.length > 0) && (
          <div className="mt-4 grid gap-4 border-t border-zinc-100 pt-4 dark:border-zinc-700 sm:grid-cols-2">
            {strengths.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">内容优势</p>
                <ul className="mt-2 space-y-1.5">
                  {strengths.map((s, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
                      <span className="mt-0.5 shrink-0 text-green-500">+</span>
                      <HighlightKeywords text={s} keywords={highlightKeywords} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {risks.length > 0 && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">创作避坑提醒</p>
                <ul className="mt-2 space-y-1.5">
                  {risks.map((r, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-zinc-600 dark:text-zinc-400">
                      <span className="mt-0.5 shrink-0 text-amber-500">⚠</span>
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* 建议补充信息 */}
        {missing.length > 0 && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 dark:border-amber-800 dark:bg-amber-950/30">
            <p className="mb-1 text-xs font-medium text-amber-600 dark:text-amber-400">建议补充信息</p>
            <ul className="space-y-0.5 text-sm text-amber-800 dark:text-amber-300">
              {missing.map((q, i) => (
                <li key={i}>{q}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* ====== Revision Box ====== */}
      {onReviseProfile && moduleStatus === "done" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/30">
            <h3 className="mb-1 text-sm font-medium text-amber-800 dark:text-amber-300">
              哪里不太准？
            </h3>
            <p className="mb-4 text-xs text-amber-600 dark:text-amber-400">
              你可以补充职业背景、目标客户或内容方向，观复会帮你重新整理账号底稿。
            </p>

            {/* 快捷 Chip */}
            <div className="mb-4 flex flex-wrap gap-2">
              {PROFILE_REVISION_CHIPS.map((chip) => {
                const active = selectedChips.includes(chip);
                return (
                  <button
                    key={chip}
                    type="button"
                    onClick={() => toggleChip(chip)}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? "border-amber-400 bg-amber-100 text-amber-800 dark:border-amber-500 dark:bg-amber-900/60 dark:text-amber-200"
                        : "border-amber-200 bg-white text-zinc-600 hover:border-amber-300 dark:border-amber-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-amber-600"
                    }`}
                  >
                    {active ? `✓ ${chip}` : chip}
                  </button>
                );
              })}
            </div>

            {/* 自由文本 */}
            <textarea
              value={freeText}
              onChange={(e) => setFreeText(e.target.value)}
              placeholder="例如：我其实更想做改善型买家，不只是首套房；内容也想更生活化一点。"
              rows={2}
              className="mb-4 w-full resize-none rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-zinc-700 placeholder:text-zinc-400 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 dark:border-amber-700 dark:bg-zinc-800 dark:text-zinc-300 dark:placeholder:text-zinc-500"
            />

            {/* 提交 / 取消 */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSubmitRevision}
                disabled={isRevisingProfile || revisionSubmitted}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500 disabled:cursor-wait disabled:opacity-50"
              >
                {isRevisingProfile || revisionSubmitted
                  ? "正在重新整理…"
                  : "重新整理画像"}
              </button>
              <button
                type="button"
                onClick={handleCancelRevision}
                disabled={isRevisingProfile}
                className="rounded-lg px-3 py-2 text-sm text-zinc-400 transition-colors hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              >
                先不调整
              </button>
            </div>
          </div>

          {/* 提交成功提示 */}
          {revisionSubmitted && !isRevisingProfile && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs text-green-700 dark:border-green-800 dark:bg-green-950/30 dark:text-green-400">
              ✨ 已重新整理画像。新的账号底稿更贴近你的补充。
            </div>
          )}
        </div>
      )}
    </div>
  );
}
