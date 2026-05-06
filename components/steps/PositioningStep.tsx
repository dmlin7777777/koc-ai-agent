"use client";

import { useCallback, useMemo, useState } from "react";
import type { KOCContext, ContentPillar, ModuleRunStatus } from "@/types/koc";
import type { WorkStatusConfig } from "@/components/workspace/AgentWorkStatusPanel";
import type { UserInputItem } from "@/components/workspace/UserInputPanel";
import AgentWorkStatusPanel from "@/components/workspace/AgentWorkStatusPanel";
import UserInputPanel from "@/components/workspace/UserInputPanel";
import { hasPositioningMemory, selectPositioningMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";

/** 简易图标映射 — 价值标签 → emoji */
const SC_ICON_MAP: Record<string, string> = {
  "替人发声": "📣",
  "智力优越感": "💡",
  "展示品味": "🧭",
  "避坑提醒": "⚠️",
  "经验分享": "🧭",
  "专业判断": "💡",
  "情绪共鸣": "❤️",
  "信息差": "🔍",
};

function getScIcon(sc: string): string {
  return SC_ICON_MAP[sc] ?? "🏷️";
}

/** 解析占比字符串 "60%" → 数字 60 */
function parseRatio(ratio: string): number {
  const n = parseFloat(ratio);
  return Number.isNaN(n) ? 0 : Math.min(100, Math.max(0, n));
}

/** 快捷 Chip 选项 */
const REVISION_CHIPS = [
  "增加实操占比",
  "更专业一些",
  "更口语化",
  "少一点销售感",
  "多讲用户痛点",
  "换一个内容方向",
] as const;

type PositioningStepProps = {
  context: KOCContext | null;
  shouldRevealResult?: boolean;
  onRun?: () => void;
  moduleStatus?: ModuleRunStatus;
  workStatusConfig?: WorkStatusConfig;
  /** Phase 11.6: 输入已更新 badge */
  showDirtyBadge?: boolean;
  /** Phase 11.6: 保存用户输入 → 重置模块状态为 ready */
  onInputsSaved?: (updater: (ctx: KOCContext) => KOCContext) => void;
  /** 数据来源 badge 文案 */
  sourceBadge?: string;
  /** 数据来源说明小字 */
  sourceNote?: string;
  /** Step 2 Revision: 用户提交修改意见 → 重新规划定位 */
  onRevisePositioning?: (instruction: string) => Promise<void>;
  /** Step 2 Revision: 是否正在重新规划 */
  isRevisingPositioning?: boolean;
};

export default function PositioningStep({
  context,
  shouldRevealResult = true,
  onRun,
  moduleStatus = "ready",
  workStatusConfig,
  showDirtyBadge = false,
  onInputsSaved,
  sourceBadge,
  sourceNote,
  onRevisePositioning,
  isRevisingPositioning = false,
}: PositioningStepProps) {
  /** 保存编辑 → 通过 onInputsSaved 更新 context */
  const handleSave = useCallback(
    (_items: UserInputItem[]) => {
      if (!onInputsSaved) return;
      onInputsSaved((ctx) => ({
        ...ctx,
        // 定位步骤的编辑主要影响 creatorProfile 基础字段
        creatorProfile: {
          ...ctx.creatorProfile,
          targetAudience: _items[1]?.value as string || ctx.creatorProfile.targetAudience,
          businessGoal: _items[3]?.value as string || ctx.creatorProfile.businessGoal,
        },
      }));
    },
    [onInputsSaved]
  );

  /** Phase 12A-2B: 检查是否存在定位反馈记忆（必须在 early return 之前） */
  const positioningMemoryForUI = useMemo(
    () => (context ? selectPositioningMemoryForPrompt(context) : null),
    [context]
  );
  const showFeedbackHint = useMemo(
    () => (context ? hasPositioningMemory(context) : false),
    [context]
  );

  // ====== Step 2 Revision State（必须在 early return 之前）======
  const [selectedChips, setSelectedChips] = useState<string[]>([]);
  const [freeText, setFreeText] = useState("");
  const [revisionSubmitted, setRevisionSubmitted] = useState(false);

  /** 切换 Chip 选中状态 */
  const toggleChip = useCallback((chip: string) => {
    setSelectedChips((prev) =>
      prev.includes(chip) ? prev.filter((c) => c !== chip) : [...prev, chip]
    );
  }, []);

  /** 构造 revisionInstruction */
  const buildInstruction = useCallback(() => {
    const parts: string[] = [];
    if (selectedChips.length > 0) {
      parts.push(`用户希望：${selectedChips.join("、")}。`);
    }
    if (freeText.trim()) {
      parts.push(`补充说明：${freeText.trim()}`);
    }
    return parts.join(" ") || "用户希望调整内容方向。";
  }, [selectedChips, freeText]);

  /** 提交 revision */
  const handleSubmitRevision = useCallback(async () => {
    if (!onRevisePositioning) return;
    setRevisionSubmitted(true);
    try {
      await onRevisePositioning(buildInstruction());
    } finally {
      setRevisionSubmitted(false);
    }
  }, [onRevisePositioning, buildInstruction]);

  /** 取消 revision — 清空输入 */
  const handleCancelRevision = useCallback(() => {
    setSelectedChips([]);
    setFreeText("");
  }, []);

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

  const positioning = context.positioning;
  const pillars = positioning.contentPillars ?? [];
  const profile = context.creatorProfile;

  // ====== 状态判定 ======
  const hasInput = !!(
    (profile?.role && profile.role.trim() && profile.role !== "未填写") ||
    (profile?.targetAudience && profile.targetAudience.trim() && profile.targetAudience !== "未填写") ||
    (profile?.businessGoal && profile.businessGoal.trim() && profile.businessGoal !== "未填写")
  );
  const hasResult = !!(
    positioning.persona ||
    positioning.professionalTrack ||
    pillars.length > 0
  );

  // ====== 操作卡动态文案 ======
  const actionCardConfig = (() => {
    if (moduleStatus === "running") return {
      title: "正在生成账号定位",
      description: "正在梳理账号定位，生成人设方向与内容策略...",
      button: "生成中...",
    };
    if (moduleStatus === "error") return {
      title: "生成失败",
      description: "上一次生成遇到问题，请重试。",
      button: "重新生成",
    };
    if (!hasInput && !hasResult) return {
      title: "等待账号信息",
      description: "填写行业、目标用户和业务目标后，可生成账号定位。",
      button: "编辑信息",
    };
    if (hasResult) return {
      title: "账号定位已生成",
      description: "账号定位已生成，你可以查看结果或重新生成。",
      button: "重新生成账号定位",
    };
    return {
      title: "生成账号定位",
      description: "观复会基于账号信息，梳理人设方向、差异化定位和内容栏目。",
      button: "生成账号定位",
    };
  })();

  /** 构建 UserInputPanel items */
  const inputItems: UserInputItem[] = [
    { label: "当前账号角色", value: profile?.role, emptyText: "未填写" },
    { label: "目标用户", value: profile?.targetAudience, emptyText: "未填写" },
    { label: "内容领域", value: positioning.professionalTrack || undefined, emptyText: "生成定位后自动填充" },
    { label: "业务目标", value: profile?.businessGoal, emptyText: "未填写" },
    {
      label: "定位参考",
      value: (() => {
        const items: string[] = [];
        if (positioning.persona) items.push(positioning.persona);
        if (positioning.differentiation) items.push(`差异化：${positioning.differentiation}`);
        return items.length > 0 ? items : undefined;
      })(),
      emptyText: "生成定位后自动填充",
    },
  ];

  // Phase 11.6: 阶段性揭示
  if (!shouldRevealResult) {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={inputItems}
          description="帮你看清人设定位，规划接下来的内容重点。"
          editable={true}
          onSave={handleSave}
          showDirtyBadge={showDirtyBadge}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            creatorProfile: {
              ...ctx.creatorProfile,
              role: ctx.creatorProfile.role || "房产中介 / 经纪人",
              targetAudience: ctx.creatorProfile.targetAudience || "25-35 岁首套房买家",
              businessGoal: ctx.creatorProfile.businessGoal || "建立专业信任，获取到店咨询",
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
          onRunAction={hasInput || hasResult ? onRun : undefined}
        />
        {/* 空状态占位 — 与 ProfileInputStep 对齐 */}
        <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 dark:border-zinc-700 dark:bg-zinc-900/30">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            定位生成后，你将在这里看到：
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400 dark:text-zinc-500">
            <span>· 专业赛道</span>
            <span>· 人设方向</span>
            <span>· 差异化定位</span>
            <span>· 价值标签</span>
            <span>· 内容发力点</span>
            <span>· 表达风格建议</span>
          </div>
        </div>
      </div>
    );
  }

  // 已揭示结果但无真实数据 → 就绪态
  if (!hasResult) {
    return (
      <div className="space-y-6">
        <UserInputPanel
          items={inputItems}
          description="帮你看清人设定位，规划接下来的内容重点。"
          editable={true}
          onSave={handleSave}
          showDirtyBadge={showDirtyBadge}
          sourceBadge={sourceBadge}
          sourceNote={sourceNote}
          onLoadExample={() => onInputsSaved?.((ctx) => ({
            ...ctx,
            creatorProfile: {
              ...ctx.creatorProfile,
              role: ctx.creatorProfile.role || "房产中介 / 经纪人",
              targetAudience: ctx.creatorProfile.targetAudience || "25-35 岁首套房买家",
              businessGoal: ctx.creatorProfile.businessGoal || "建立专业信任，获取到店咨询",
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
          onRunAction={hasInput ? onRun : undefined}
        />
        <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-6 dark:border-zinc-700 dark:bg-zinc-900/30">
          <p className="text-sm font-medium text-zinc-500 dark:text-zinc-400">
            定位生成后，你将在这里看到：
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-zinc-400 dark:text-zinc-500">
            <span>· 专业赛道</span>
            <span>· 人设方向</span>
            <span>· 差异化定位</span>
            <span>· 价值标签</span>
            <span>· 内容发力点</span>
            <span>· 表达风格建议</span>
          </div>
        </div>
      </div>
    );
  }

  // 有真实结果 → 展示结果卡片（不显示重复的 AgentWorkStatusPanel）

  return (
    <div className="space-y-6">
      {/* 你提供的素材与要求 */}
      <UserInputPanel
        items={inputItems}
        description="帮你看清人设定位，规划接下来的内容重点。"
        editable={true}
        onSave={handleSave}
        showDirtyBadge={showDirtyBadge}
        sourceBadge={sourceBadge}
        sourceNote={sourceNote}
        onLoadExample={() => onInputsSaved?.((ctx) => ({
          ...ctx,
          creatorProfile: {
            ...ctx.creatorProfile,
            role: ctx.creatorProfile.role || "房产中介 / 经纪人",
            targetAudience: ctx.creatorProfile.targetAudience || "25-35 岁首套房买家",
            businessGoal: ctx.creatorProfile.businessGoal || "建立专业信任，获取到店咨询",
          },
        }))}
      />

      {/* Phase 12A-2B: 上轮反馈提示 */}
      {showFeedbackHint && positioningMemoryForUI && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 dark:border-blue-800 dark:bg-blue-950/30">
          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">
            ✨ 已读取上轮反馈：可用于校准账号定位
          </p>
          {positioningMemoryForUI.positioningUpdateHints.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {positioningMemoryForUI.positioningUpdateHints.slice(0, 2).join("；")}
            </p>
          )}
          {positioningMemoryForUI.positioningMemory.length > 0 && (
            <p className="mt-1 text-[11px] text-blue-600 dark:text-blue-400">
              {positioningMemoryForUI.positioningMemory.slice(0, 2).join("；")}
            </p>
          )}
        </div>
      )}

      {/* 账号定位卡片 */}
      <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
        <h2 className="mb-4 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
          你的账号定位
        </h2>

        <div className="space-y-4">
          {/* 专业赛道 + 人设方向 双栏 */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">专业赛道</p>
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                {positioning.professionalTrack || "—"}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">人设方向</p>
              <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
                {positioning.persona || "—"}
              </p>
            </div>
          </div>

          {/* 和别人不一样的地方 */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              和别人不一样的地方
            </p>
            <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
              {positioning.differentiation || "—"}
            </p>
          </div>

          {/* 价值标签 — Chip 样式 */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
              用户关注你的理由
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {/* 核心价值标签 */}
              {positioning.primarySocialCurrency && (
                <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 dark:bg-blue-900/30 dark:text-blue-300">
                  {getScIcon(positioning.primarySocialCurrency)}{" "}
                  {positioning.primarySocialCurrency}
                </span>
              )}
              {/* 辅助价值标签 */}
              {positioning.secondarySocialCurrency && (
                <>
                  {Array.isArray(positioning.secondarySocialCurrency)
                    ? positioning.secondarySocialCurrency.map((sc, i) => (
                        <span
                          key={i}
                          className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
                        >
                          {getScIcon(sc)} {sc}
                        </span>
                      ))
                    : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-2 py-0.5 text-xs text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          {getScIcon(positioning.secondarySocialCurrency)}{" "}
                          {positioning.secondarySocialCurrency}
                        </span>
                      )}
                </>
              )}
            </div>
          </div>

          {/* 推荐语气 */}
          {positioning.recommendedTone && positioning.recommendedTone.length > 0 && (
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-zinc-400">
                适合你的表达风格
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {positioning.recommendedTone.map((tone, i) => (
                  <span
                    key={i}
                    className="inline-flex rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300"
                  >
                    {tone}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 创作避坑提醒 — 紧凑卡片网格 */}
          {positioning.positioningRisks && positioning.positioningRisks.length > 0 && (
            <div>
              <p className="mb-3 text-xs font-medium uppercase tracking-wide text-zinc-400">
                创作避坑提醒
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                {positioning.positioningRisks.map((risk, i) => (
                  <div
                    key={i}
                    className="rounded-lg border border-amber-100 bg-amber-50/50 px-3 py-2.5 dark:border-amber-900/50 dark:bg-amber-950/20"
                  >
                    <p className="text-xs font-medium text-amber-800 dark:text-amber-300">
                      {risk.length > 28 ? risk.slice(0, 28) + "…" : risk}
                    </p>
                    <p className="mt-0.5 text-[11px] text-amber-600 dark:text-amber-400">
                      {risk}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 内容发力点 */}
      {pillars.length > 0 && (
        <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
          <h2 className="mb-1 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
            内容发力点
          </h2>
          <p className="mb-5 text-xs text-zinc-400 dark:text-zinc-500">
            根据你的定位，以下是你应该重点发力的内容方向
          </p>
          <div className="space-y-3">
            {pillars.map((pillar: ContentPillar, i: number) => {
              const pct = parseRatio(pillar.ratio);
              return (
                <div
                  key={i}
                  className="rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-800"
                >
                  {/* 标题行：名称 + 占比 + 标签 */}
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                        {pillar.name}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {pillar.socialCurrency && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-600 dark:bg-blue-900/30 dark:text-blue-300">
                          {getScIcon(pillar.socialCurrency)} {pillar.socialCurrency}
                        </span>
                      )}
                      <span className="text-sm font-bold tabular-nums text-zinc-600 dark:text-zinc-400">
                        {pillar.ratio}
                      </span>
                    </div>
                  </div>

                  {/* 进度条 */}
                  <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                    <div
                      className="h-full rounded-full bg-blue-500 transition-all duration-700 dark:bg-blue-400"
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  {/* 示例 */}
                  {pillar.example && (
                    <p className="mt-2 text-xs text-zinc-500 dark:text-zinc-400">
                      💬 例如：{pillar.example}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ====== Revision Box ====== */}
      {onRevisePositioning && moduleStatus === "done" && (
        <div className="space-y-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/30">
            <h3 className="mb-1 text-sm font-medium text-amber-800 dark:text-amber-300">
              想怎么调整定位？
            </h3>
            <p className="mb-4 text-xs text-amber-600 dark:text-amber-400">
              如果你觉得人设方向、价值标签或内容发力点不够贴合，可以直接告诉观复你的想法。
            </p>

            {/* 快捷 Chip */}
            <div className="mb-4 flex flex-wrap gap-2">
              {REVISION_CHIPS.map((chip) => {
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
              placeholder="例如：我想多讲买房避坑，少讲情绪共鸣；也希望内容更像真实经验分享。"
              rows={2}
              className="mb-4 w-full resize-none rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-zinc-700 placeholder:text-zinc-400 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 dark:border-amber-700 dark:bg-zinc-800 dark:text-zinc-300 dark:placeholder:text-zinc-500"
            />

            {/* 提交 / 取消 */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleSubmitRevision}
                disabled={isRevisingPositioning || revisionSubmitted}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-500 disabled:cursor-wait disabled:opacity-50"
              >
                {isRevisingPositioning || revisionSubmitted
                  ? "正在重新规划…"
                  : "重新规划定位"}
              </button>
              <button
                type="button"
                onClick={handleCancelRevision}
                disabled={isRevisingPositioning}
                className="rounded-lg px-3 py-2 text-sm text-zinc-400 transition-colors hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300"
              >
                先不调整
              </button>
            </div>
          </div>

          {/* 提交成功提示 */}
          {revisionSubmitted && !isRevisingPositioning && (
            <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs text-green-700 dark:border-green-800 dark:bg-green-950/30 dark:text-green-400">
              ✨ 已重新规划定位。新的比例更偏向你刚刚强调的创作重点。
            </div>
          )}
        </div>
      )}
    </div>
  );
}
