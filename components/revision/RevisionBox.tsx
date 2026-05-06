"use client";

import { useState, useCallback } from "react";
import type { RunMode, GuidedRevisionOption, GuidedRevisionSubmission } from "@/types/koc";
import { getGuidedOptions } from "./guidedRevisionOptions";

type RevisionTargetModule =
  | "topicRecommendation"
  | "creativeTransformation"
  | "scriptBlueprint";

const PLACEHOLDER_MAP: Record<RevisionTargetModule, string> = {
  topicRecommendation:
    "也可以补充你的想法，例如：不要再围绕贷款资格，换成看房现场避坑。",
  creativeTransformation:
    "例如：这个版本还是太像中介，帮我改得更像朋友提醒，开头更直接一点。",
  scriptBlueprint:
    "例如：脚本太长，帮我压缩到 45 秒内，拍摄动作更简单。",
};

const DEFAULT_TITLE_MAP: Record<RevisionTargetModule, string> = {
  topicRecommendation: "不满意这批选题？",
  creativeTransformation: "想调整当前改写版本？",
  scriptBlueprint: "想调整内容生产卡？",
};

const DEFAULT_SUBTITLE_MAP: Record<RevisionTargetModule, string> = {
  topicRecommendation:
    "你不需要自己写完整指令。选择你想调整的方向，Agent 会重新推荐 3 个选题。",
  creativeTransformation:
    "选择你希望这版文案怎么变，Agent 会重新改写当前内容。",
  scriptBlueprint:
    "选择你希望脚本更适合哪种拍摄方式，Agent 会重新生成生产卡。",
};

const DEFAULT_SUBMIT_LABEL_MAP: Record<RevisionTargetModule, string> = {
  topicRecommendation: "重新推荐 3 个选题",
  creativeTransformation: "重新生成改写版本",
  scriptBlueprint: "重新生成生产卡",
};

const DEFAULT_LOADING_LABEL_MAP: Record<RevisionTargetModule, string> = {
  topicRecommendation: "重新生成中...",
  creativeTransformation: "重新生成中...",
  scriptBlueprint: "重新生成中...",
};

export type RevisionBoxProps = {
  targetModule: RevisionTargetModule;
  targetLabel?: string;
  disabled?: boolean;
  loading?: boolean;
  mode: RunMode;
  onSubmit: (submission: GuidedRevisionSubmission) => Promise<void> | void;

  // ── 文案覆盖 ──
  title?: string;
  subtitle?: string;
  submitLabel?: string;
  loadingLabel?: string;
  placeholder?: string;
  /** 自定义选项（不传则使用 targetModule 默认值） */
  guidedOptions?: GuidedRevisionOption[];
};

export default function RevisionBox({
  targetModule,
  targetLabel,
  disabled = false,
  loading = false,
  mode,
  onSubmit,
  title,
  subtitle,
  submitLabel,
  loadingLabel,
  placeholder,
  guidedOptions,
}: RevisionBoxProps) {
  const [freeText, setFreeText] = useState("");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const options = guidedOptions ?? getGuidedOptions(targetModule);
  const resolvedTitle = title ?? DEFAULT_TITLE_MAP[targetModule];
  const resolvedSubtitle = subtitle ?? DEFAULT_SUBTITLE_MAP[targetModule];
  const resolvedSubmitLabel =
    submitLabel ?? DEFAULT_SUBMIT_LABEL_MAP[targetModule];
  const resolvedLoadingLabel =
    loadingLabel ?? DEFAULT_LOADING_LABEL_MAP[targetModule];
  const resolvedPlaceholder =
    placeholder ?? PLACEHOLDER_MAP[targetModule];

  const selectedOptions = options.filter((o) => selectedIds.has(o.id));
  const hasAnyInput = selectedIds.size > 0 || freeText.trim().length > 0;


  /** 切换单个引导选项 */
  const toggleOption = useCallback((option: GuidedRevisionOption) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(option.id)) {
        next.delete(option.id);
      } else {
        next.add(option.id);
      }
      return next;
    });
  }, []);

  /** 合成 revisionInstruction 并提交 */
  const handleSubmit = useCallback(async () => {
    if (!hasAnyInput || loading) return;

    // 合成 revisionInstruction
    const selectedInstruction = selectedOptions
      .map((o) => o.instructionHint)
      .join("；");

    let revisionInstruction: string;
    if (selectedInstruction && freeText.trim()) {
      revisionInstruction = `${selectedInstruction}。补充要求：${freeText.trim()}`;
    } else if (selectedInstruction) {
      revisionInstruction = selectedInstruction;
    } else {
      revisionInstruction = freeText.trim();
    }

    const submission: GuidedRevisionSubmission = {
      selectedOptions,
      freeText: freeText.trim(),
      revisionInstruction,
    };

    await onSubmit(submission);
    // 重置状态
    setFreeText("");
    setSelectedIds(new Set());
  }, [hasAnyInput, loading, selectedOptions, freeText, onSubmit]);

  const handleClear = useCallback(() => {
    setFreeText("");
    setSelectedIds(new Set());
  }, []);

  return (
    <div className="mt-6 rounded-2xl border border-amber-200/60 bg-amber-50/60 p-5 dark:border-amber-800/40 dark:bg-amber-950/20">
      {/* 标题区 */}
      <h3 className="mb-1 text-sm font-medium text-amber-800 dark:text-amber-300">
        {resolvedTitle}
      </h3>
      <p className="mb-4 text-xs text-amber-600 dark:text-amber-400">
        {resolvedSubtitle}
      </p>

      {/* 引导选项卡片 */}
      <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {options.map((option) => {
          const isSelected = selectedIds.has(option.id);
          return (
            <button
              key={option.id}
              type="button"
              disabled={disabled || loading}
              onClick={() => toggleOption(option)}
              className={`group rounded-lg border p-3 text-left transition-all disabled:cursor-not-allowed disabled:opacity-40 ${
                isSelected
                  ? "border-amber-400 bg-amber-100 shadow-sm dark:border-amber-500 dark:bg-amber-900/60"
                  : "border-amber-200 bg-white hover:border-amber-300 dark:border-amber-700 dark:bg-zinc-800 dark:hover:border-amber-600"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    {isSelected && (
                      <span className="text-xs text-amber-600 dark:text-amber-400">
                        ✓
                      </span>
                    )}
                    <span
                      className={`text-sm font-medium ${
                        isSelected
                          ? "text-amber-800 dark:text-amber-200"
                          : "text-zinc-700 dark:text-zinc-300"
                      }`}
                    >
                      {option.title}
                    </span>
                    {option.effectTag && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-medium ${
                          isSelected
                            ? "bg-amber-200 text-amber-700 dark:bg-amber-800 dark:text-amber-300"
                            : "bg-zinc-100 text-zinc-500 dark:bg-zinc-700 dark:text-zinc-400"
                        }`}
                      >
                        {option.effectTag}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                    {option.description}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* 自由补充输入框 — 始终可用 */}
      {targetLabel && (
        <p className="mb-1 text-xs text-amber-600 dark:text-amber-400">
          当前内容：{targetLabel}
        </p>
      )}
      <textarea
        value={freeText}
        onChange={(e) => setFreeText(e.target.value)}
        placeholder={resolvedPlaceholder}
        disabled={disabled || loading}
        rows={2}
        className="w-full resize-none rounded-lg border border-amber-200 bg-white p-3 text-sm text-zinc-800 placeholder-zinc-400 focus:border-amber-400 focus:outline-none focus:ring-1 focus:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-700 dark:bg-zinc-900 dark:text-zinc-200 dark:placeholder-zinc-500"
      />

      {/* 已选选项摘要（有选项选中时显示） */}
      {selectedIds.size > 0 && (
        <p className="mt-2 text-[11px] text-amber-600 dark:text-amber-400">
          已选：{options.filter((o) => selectedIds.has(o.id)).map((o) => o.title).join("、")}
        </p>
      )}

      {/* 操作按钮 */}
      <div className="mt-3 flex items-center justify-between">
        <div className="flex gap-2">
          <button
            type="button"
            disabled={disabled || loading || !hasAnyInput}
            onClick={handleSubmit}
            className="rounded-lg bg-[#0052D9] px-4 py-2 text-sm font-medium text-white shadow-[0_4px_12px_rgba(0,82,217,0.16)] transition-colors hover:bg-[#0047C3] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? resolvedLoadingLabel : resolvedSubmitLabel}
          </button>
          {hasAnyInput && (
            <button
              type="button"
              onClick={handleClear}
              disabled={disabled || loading}
              className="rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-600 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-700"
            >
              取消
            </button>
          )}
        </div>

        {(
          <span className="text-xs text-amber-600 dark:text-amber-400">
            AI 生成模式调用 LLM 生成，失败时使用 fallback 保底。
          </span>
        )}
      </div>
    </div>
  );
}
