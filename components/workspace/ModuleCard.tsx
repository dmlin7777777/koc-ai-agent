"use client";

import type { ModuleRunStatus } from "@/types/koc";

/** 统一模块容器卡片 — 每个 Step 的外层包裹 */

type ModuleCardProps = {
  step: string | number;
  label: string;
  subtitle: string;
  status: ModuleRunStatus;
  children: React.ReactNode;
};

const STATUS_STYLE: Record<string, string> = {
  done: "bg-green-50 text-green-700 border-green-200 dark:bg-green-950/40 dark:text-green-400 dark:border-green-800",
  running: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800",
  ready: "bg-zinc-50 text-zinc-500 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700",
  waitingForUser: "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800",
  error: "bg-red-50 text-red-700 border-red-200 dark:bg-red-950/40 dark:text-red-400 dark:border-red-800",
};

const STATUS_LABEL: Record<string, string> = {
  done: "已完成",
  running: "进行中",
  ready: "待开始",
  waitingForUser: "等待输入",
  error: "异常",
};

export default function ModuleCard({ subtitle, status, children }: ModuleCardProps) {
  return (
    <div className="rounded-2xl border border-[#EEF1F5] bg-white shadow-[0_8px_24px_rgba(0,0,0,0.04)] dark:border-slate-800 dark:bg-slate-900">
      {/* Module Header — 以说明为主，避免和顶部锚点标题重复 */}
      <div className="border-b border-zinc-100 px-6 py-4 dark:border-slate-800">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-zinc-400 dark:text-zinc-500">
              {subtitle}
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-medium ${STATUS_STYLE[status] ?? STATUS_STYLE.waitingForUser}`}
          >
            {STATUS_LABEL[status] ?? "待开始"}
          </span>
        </div>
      </div>

      {/* Card Body */}
      <div className="p-5 sm:p-6">{children}</div>
    </div>
  );
}
