"use client";

import { useSyncExternalStore } from "react";
import type { KOCContext } from "@/types/koc";
import { hasLLMConfig } from "@/lib/llm/llmConfig";

type HeaderProps = {
  context?: KOCContext | null;
  onUpdateContext?: (updater: (ctx: KOCContext) => KOCContext) => void;
  onOpenSettings?: () => void;
  onOpenMemory?: () => void;
};

export default function Header({
  context, onUpdateContext, onOpenSettings, onOpenMemory,
}: HeaderProps) {

  const llmConfigured = useSyncExternalStore(
    () => () => {},
    () => hasLLMConfig(),
    () => false
  );

  const llmStatusLabel = llmConfigured ? "已连接" : "未配置";
  const llmIndicator = !llmConfigured ? "未配置" : llmStatusLabel;

  return (
    <>
      <header className="flex h-12 items-center justify-between px-6">
        {/* 左侧：品牌 + 模式 */}
        <div className="flex items-center gap-3">
          <span className="text-lg font-semibold tracking-tight text-zinc-800 dark:text-zinc-100">
            观复
          </span>
          <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700 dark:bg-blue-950/40 dark:text-blue-400">
            AI生成
          </span>
        </div>

        {/* 右侧：LLM 状态 + 操作 */}
        <div className="flex items-center gap-3">
          {/* LLM 状态 */}
          <span className="hidden text-xs text-zinc-400 sm:inline dark:text-zinc-500">
            智能核心：{llmIndicator}
          </span>

          {/* 配置按钮 */}
          <button
            onClick={() => onOpenSettings?.()}
            className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-200 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            全局配置
          </button>

          {/* 记忆管理入口 */}
          <button
            onClick={() => onOpenMemory?.()}
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-500 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800"
          >
            记忆管理
            {(() => {
              const s = context?.feedbackToStrategy;
              const f = context?.feedbackMemory;
              const count = [
                ...(s?.positioningMemory ?? []),
                ...(s?.topicMemory ?? []),
                ...(s?.rewriteMemory ?? []),
                ...(s?.profileMemory ?? []),
                ...(f?.summary ? [f.summary] : []),
                ...(f?.userReactionInsights ?? []),
                ...(f?.contentStyleAdjustments ?? []),
                ...(f?.nextTopicHints ?? []),
              ].filter(Boolean).length;
              return count > 0 ? ` ${count}` : "";
            })()}
          </button>
        </div>
      </header>

    </>
  );
}
