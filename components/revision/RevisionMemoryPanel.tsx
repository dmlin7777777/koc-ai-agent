"use client";

import { useMemo } from "react";
import type { KOCContext } from "@/types/koc";
import {
  getRevisionMemoryForModule,
  type RevisionTargetModule,
} from "@/lib/revision/getRevisionMemoryForModule";

type RevisionMemoryPanelProps = {
  revisionMemory: KOCContext["revisionMemory"];
  /** 当前模块，用于过滤显示。不传则回退到旧行为（显示全部）。 */
  currentModule?: RevisionTargetModule;
  /** 可选的 context，用于更精确的过滤。优先于 revisionMemory prop。 */
  context?: KOCContext | null;
};

const MODULE_LABELS: Record<string, string> = {
  topicRecommendation: "今日选题",
  creativeTransformation: "内容成稿",
  scriptBlueprint: "内容生产卡",
};

export default function RevisionMemoryPanel({
  revisionMemory,
  currentModule,
  context,
}: RevisionMemoryPanelProps) {
  // 如果传入了 context + currentModule，使用精确的模块过滤
  const moduleMemory = useMemo(() => {
    if (currentModule && context) {
      return getRevisionMemoryForModule(context, currentModule);
    }
    return null;
  }, [currentModule, context]);

  if (!revisionMemory) {
    return null;
  }

  const { history } = revisionMemory;

  // ── 模块过滤模式：严格只显示当前模块的记忆 ──
  if (currentModule && moduleMemory) {
    // 无模块记忆 → 轻空状态
    if (!moduleMemory.hasMemory) {
      return (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900">
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            当前暂无本模块修订偏好。
          </p>
        </div>
      );
    }

    // 有模块记忆 → 只展示当前模块
    const recentHistory = [...moduleMemory.history].reverse().slice(0, 3);

    return (
      <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900">
        {/* Module-specific display text */}
        {moduleMemory.displayText && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              Agent 已记住的本模块偏好
            </p>
            <div className="mt-2 space-y-1">
              {moduleMemory.displayText.split("\n").map((line, i) => (
                <p
                  key={i}
                  className="text-sm text-zinc-700 dark:text-zinc-300"
                >
                  {line}
                </p>
              ))}
            </div>
          </div>
        )}

        {/* Divider */}
        {moduleMemory.displayText && recentHistory.length > 0 && (
          <div className="border-t border-zinc-200 dark:border-zinc-700" />
        )}

        {/* Module-specific recent history */}
        {recentHistory.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              最近修改记录
            </p>
            <div className="mt-2 space-y-2">
              {recentHistory.map((record, idx) => (
                <div
                  key={record.id ?? idx}
                  className="rounded border border-zinc-300 bg-white p-3 text-xs dark:border-zinc-600 dark:bg-zinc-800"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-700 dark:text-zinc-300">
                      {MODULE_LABELS[record.targetModule] || record.targetModule}
                    </span>
                    <span className="text-zinc-400 dark:text-zinc-500">
                      {record.createdAt
                        ? new Date(record.createdAt).toLocaleTimeString(
                            "zh-CN",
                            {
                              hour: "2-digit",
                              minute: "2-digit",
                            }
                          )
                        : "—"}
                    </span>
                  </div>
                  <div className="mt-2 flex items-start gap-2 text-zinc-600 dark:text-zinc-400">
                    <span className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                      你的反馈：
                    </span>
                    <span>{record.userFeedback}</span>
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        record.overwrittenOutput
                          ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-400"
                          : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-400"
                      }`}
                    >
                      {record.overwrittenOutput ? "已应用" : "未覆盖"}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── 旧行为：无 currentModule 时展示全部（Step 7 成长反馈等模块仍可全局查看） ──

  const hasAnyHistory = (history || []).length > 0;

  if (!hasAnyHistory) {
    return (
      <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          暂无修改记录。你可以在本步骤下方输入反馈，让 Agent 根据你的偏好重新生成。
        </p>
      </div>
    );
  }

  // 无 currentModule：展示全部最近 3 条
  const recentHistory = [...(history || [])].reverse().slice(0, 3);

  return (
    <div className="space-y-3 rounded-lg border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-900">
      {/* Note: global summary no longer displayed directly in module pages.
           Each step now only shows its own module-specific memory.
           This fallback panel (no currentModule) is preserved for Step 7 / admin views. */}

      {recentHistory.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            所有模块修改记录
          </p>
          <div className="mt-2 space-y-2">
            {recentHistory.map((record, idx) => (
              <div
                key={record.id ?? idx}
                className="rounded border border-zinc-300 bg-white p-3 text-xs dark:border-zinc-600 dark:bg-zinc-800"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    {MODULE_LABELS[record.targetModule] || record.targetModule}
                  </span>
                  <span className="text-zinc-400 dark:text-zinc-500">
                    {record.createdAt
                      ? new Date(record.createdAt).toLocaleTimeString(
                          "zh-CN",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                          }
                        )
                      : "—"}
                  </span>
                </div>
                <div className="mt-2 flex items-start gap-2 text-zinc-600 dark:text-zinc-400">
                  <span className="shrink-0 font-medium text-zinc-500 dark:text-zinc-400">
                    你的反馈：
                  </span>
                  <span>{record.userFeedback}</span>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      record.overwrittenOutput
                        ? "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-400"
                        : "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-400"
                    }`}
                  >
                    {record.overwrittenOutput ? "已应用" : "未覆盖"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
