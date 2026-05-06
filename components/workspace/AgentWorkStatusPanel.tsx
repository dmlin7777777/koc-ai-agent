"use client";

import type { ModuleRunStatus } from "@/types/koc";

export type WorkStatusConfig = {
  /** 模块标题 */
  taskTitle: string;
  /** 模块描述（status=ready 时显示） */
  taskDescription: string;
  /** 正在进行的步骤列表（status=running 时逐条显示） */
  runningSteps: string[];
  /** 已完成输出的概要标签（status=done 时显示） */
  completedOutputs: { label: string; value: string }[];
  /** 操作按钮文案 */
  actionButtonLabel: string;
  /** 进度参考说明 */
  progressReference?: string;
};

type AgentWorkStatusPanelProps = {
  status: ModuleRunStatus;
  config: WorkStatusConfig;
  /** "开始分析"按钮回调（只在 ready 时显示） */
  onRunAction?: () => void;
  /** 操作按钮 disabled 状态 */
  actionDisabled?: boolean;
  /** done 状态"重新运行"按钮文案（可选，仅 done 状态且存在 onRunAction 时显示） */
  rerunLabel?: string;
  /** 错误信息（error 状态时显示） */
  errorMessage?: string;
};

/** 模块化排列颜色映射 */
const STATUS_BADGE: Record<
  ModuleRunStatus,
  { label: string; className: string; icon: string }
> = {
  ready: {
    label: "就绪",
    className: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
    icon: "○",
  },
  running: {
    label: "正在分析",
    className:
      "bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-400",
    icon: "⟳",
  },
  done: {
    label: "已完成",
    className:
      "bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-400",
    icon: "✓",
  },
  waitingForUser: {
    label: "等待操作",
    className:
      "bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400",
    icon: "◎",
  },
  error: {
    label: "出错了",
    className: "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-400",
    icon: "✕",
  },
};

function StepListItem({ text, done }: { text: string; done: boolean }) {
  return (
    <div className="flex items-start gap-2">
      <span
        className={`mt-0.5 shrink-0 text-xs ${
          done
            ? "text-green-500 dark:text-green-400"
            : "text-zinc-300 dark:text-zinc-600"
        }`}
      >
        {done ? "✓" : "○"}
      </span>
      <span
        className={`text-xs ${
          done
            ? "text-zinc-600 dark:text-zinc-400"
            : "text-blue-700 dark:text-blue-300"
        }`}
      >
        {text}
      </span>
    </div>
  );
}

export default function AgentWorkStatusPanel({
  status,
  config,
  onRunAction,
  actionDisabled,
  rerunLabel,
  errorMessage,
}: AgentWorkStatusPanelProps) {
  const badge = STATUS_BADGE[status];

  return (
    <div
      className={`rounded-xl border p-5 ${
        status === "running"
          ? "border-blue-200 bg-blue-50 dark:border-blue-800 dark:bg-blue-950/40"
          : status === "done"
            ? "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950/30"
            : status === "error"
              ? "border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/30"
              : status === "waitingForUser"
                ? "border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/30"
                : "border-zinc-200 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/50"
      }`}
    >
      {/* 头部：图标 + 标题 + 状态徽章 */}
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span
            className={`text-lg ${
              status === "running" ? "motion-safe:animate-pulse" : ""
            }`}
          >
            {status === "running" ? "⟳" : status === "done" ? "✓" : "○"}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              {config.taskTitle}
            </h3>
            {status === "running" && (
              <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-300">
                正在分析中，请稍候…
              </p>
            )}
          </div>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      {/* 就绪状态：任务描述 + 开始按钮 */}
      {status === "ready" && (
        <div className="space-y-3">
          <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {config.taskDescription}
          </p>
          {onRunAction && (
            <button
              type="button"
              onClick={onRunAction}
              disabled={actionDisabled}
              className="rounded-lg bg-[#0052D9] px-4 py-2 text-sm font-medium text-white shadow-[0_4px_12px_rgba(0,82,217,0.16)] transition-colors hover:bg-[#0047C3] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              {actionDisabled ? "分析中…" : config.actionButtonLabel}
            </button>
          )}
        </div>
      )}

      {/* 运行中状态：步骤列表 */}
      {status === "running" && (
        <div className="space-y-3">
          <div className="space-y-1">
            {config.runningSteps.map((stepText, i) => (
              <StepListItem key={i} text={stepText} done={false} />
            ))}
          </div>
          {config.progressReference && (
            <p className="text-[11px] text-zinc-400 dark:text-zinc-500">
              {config.progressReference}
            </p>
          )}
        </div>
      )}

      {/* 完成状态：输出概要 */}
      {status === "done" && (
        <div className="space-y-2">
          {config.completedOutputs.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {config.completedOutputs.map((output, i) => (
                <div
                  key={i}
                  className="rounded-md bg-white/70 px-2.5 py-1.5 dark:bg-zinc-900/50"
                >
                  <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {output.label}
                  </p>
                  <p className="mt-0.5 text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate">
                    {output.value}
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="text-[11px] text-green-600 dark:text-green-400">
            ✓ 分析完成，以下为详细结果
          </p>
          {onRunAction && rerunLabel && (
            <div className="pt-2">
              <button
                type="button"
                onClick={onRunAction}
                disabled={actionDisabled}
                className="rounded-lg border border-green-200 bg-white px-3 py-1.5 text-xs font-medium text-green-700 transition-colors hover:bg-green-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-green-800 dark:bg-zinc-900 dark:text-green-400 dark:hover:bg-green-950"
              >
                {actionDisabled ? "运行中…" : rerunLabel}
              </button>
            </div>
          )}
        </div>
      )}

      {/* 等待用户操作状态 */}
      {status === "waitingForUser" && (
        <p className="text-xs text-amber-700 dark:text-amber-300">
          等待用户操作…
        </p>
      )}

      {/* 错误状态 */}
      {status === "error" && (
        <div className="space-y-2">
          <p className="text-xs text-red-700 dark:text-red-300">
            {errorMessage || "模块运行出错，请重试。"}
          </p>
          {onRunAction && (
            <button
              type="button"
              onClick={onRunAction}
              className="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 dark:border-red-800 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950"
            >
              重试
            </button>
          )}
        </div>
      )}
    </div>
  );
}
