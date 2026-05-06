"use client";

import { findModuleBySub, type NavSubId } from "@/components/layout/StepSidebar";
import type { ModuleRunStatus } from "@/types/koc";

type ModuleNavProps = {
  activeSub: NavSubId | null;
  moduleRunStatus: Record<string, ModuleRunStatus>;
  onSubChange?: (subId: NavSubId) => void;
};

// ====== 状态标签压缩 ======

function statusLabel(status?: ModuleRunStatus): { label: string; dot: string } {
  if (!status || status === "ready") return { label: "就绪", dot: "bg-zinc-400" };
  if (status === "running") return { label: "生成中", dot: "bg-blue-400" };
  if (status === "done") return { label: "已完成", dot: "bg-green-500" };
  if (status === "waitingForUser") return { label: "待输入", dot: "bg-zinc-400" };
  if (status === "error") return { label: "异常", dot: "bg-red-500" };
  return { label: "就绪", dot: "bg-zinc-400" };
}

export default function ModuleNav({ activeSub, moduleRunStatus, onSubChange }: ModuleNavProps) {
  const activeModule = activeSub ? findModuleBySub(activeSub) : null;
  const status = activeSub ? moduleRunStatus[activeSub] : undefined;
  const st = statusLabel(status);

  return (
    <div className="flex items-center justify-between border-b border-[#EEF1F5] bg-white px-6 py-1.5 dark:border-zinc-700 dark:bg-zinc-950">
      {/* 左侧：二级子模块 pills */}
      <div className="flex flex-wrap items-center gap-1">
        {activeModule && activeModule.id !== "content" && activeModule.subs.map((sub) => {
          const isCurrent = activeSub === sub.id;
          const subStatus = moduleRunStatus[sub.id];
          const isDone = subStatus === "done";

          let btnStyle = "";
          if (isCurrent) {
            btnStyle = "bg-[#0052D9] text-white shadow-sm";
          } else if (isDone) {
            btnStyle = "bg-green-50 text-green-700 border border-green-200 dark:bg-green-950 dark:text-green-400 dark:border-green-800";
          } else {
            btnStyle = "text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800";
          }

          return (
            <button
              key={sub.id}
              type="button"
              onClick={() => onSubChange?.(sub.id)}
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium transition-colors ${btnStyle}`}
            >
              {isDone && <span className="text-green-500">✓</span>}
              <span>{sub.label}</span>
            </button>
          );
        })}
        {/* 内容模块不显示 tier-2 pills，由项目工作台 Tab 内化 */}
        {activeModule?.id === "content" && (
          <span className="text-xs text-zinc-400 dark:text-zinc-500 ml-1">
            内容项目工作台
          </span>
        )}
      </div>

      {/* 右侧：轻量状态栏 */}
      <div className="flex items-center gap-2 text-xs text-zinc-400 dark:text-zinc-500">
        <span className={`inline-block h-2 w-2 rounded-full ${st.dot}`} />
        <span>{st.label} · AI生成</span>
      </div>
    </div>
  );
}
