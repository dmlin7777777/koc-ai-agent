"use client";

import type { KOCContext } from "@/types/koc";
import { NAV_MODULES, findModuleBySub, type NavSubId } from "@/components/layout/StepSidebar";

type WorkspaceSidebarProps = {
  context?: KOCContext | null;
  activeSub: NavSubId | null;
  onSubChange?: (subId: NavSubId) => void;
  onOpenSettings?: () => void;
  onOpenMemory?: () => void;
};

// ====== 导航组 ======

type NavGroup = {
  label: string;
  items: NavItem[];
};

type NavItem = {
  id: string;
  label: string;
  /** 点击触发 sub change */
  subId?: NavSubId;
  /** 点击触发回调 */
  onClick?: () => void;
  /** 是否高亮（基于 activeSub 所属模块） */
  moduleId?: string;
  badge?: number | string;
};

function buildNavItems(
  activeSub: NavSubId | null,
  contentItemCount?: number,
): { workbench: NavGroup; tools: NavGroup } {
  return {
    workbench: {
      label: "工作台",
      items: NAV_MODULES.map((mod) => ({
        id: mod.id,
        label: mod.label,
        subId: mod.subs[0]?.id,
        moduleId: mod.id,
        badge: mod.id === "content" ? (contentItemCount ?? 0) : undefined,
      })),
    },
    tools: {
      label: "工具",
      items: [
        { id: "settings", label: "全局配置", onClick: undefined /* set by props */ },
      ],
    },
  };
}

export default function WorkspaceSidebar({
  context,
  activeSub,
  onSubChange,
  onOpenSettings,
  onOpenMemory,
}: WorkspaceSidebarProps) {
  const contentItemCount = context?.contentItems?.length ?? 0;
  const nav = buildNavItems(activeSub, contentItemCount);

  const role = context?.creatorProfile?.role || "未设置账号";
  const llmConfigured = true; // always AI mode

  return (
    <aside className="flex w-[188px] shrink-0 flex-col border-r border-[#EEF1F5] bg-white dark:border-slate-800 dark:bg-slate-900">
      {/* Logo 区 */}
      <div className="border-b border-[#EEF1F5] px-4 py-5 dark:border-slate-800">
        <h1 className="text-lg font-semibold tracking-tight text-zinc-800 dark:text-zinc-100">
          观复
        </h1>
      </div>

      {/* 导航区 */}
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {/* 工作台导航 */}
        <NavSection
          label={nav.workbench.label}
          items={nav.workbench.items.map((item) => ({
            ...item,
            isActive: item.moduleId === (activeSub ? findModuleBySub(activeSub)?.id : null),
            onClick: item.subId ? () => onSubChange?.(item.subId!) : undefined,
          }))}
        />

        <div className="mx-3 border-t border-zinc-100 dark:border-zinc-800" />

        {/* 工具导航 */}
        <NavSection
          label={nav.tools.label}
          items={nav.tools.items.map((item) => ({
            ...item,
            isActive: item.id === "memory" ? activeSub === "memory" : false,
            onClick: item.id === "memory"
              ? () => onOpenMemory?.()
              : () => onOpenSettings?.(),
          }))}
        />
      </nav>

      {/* Footer — 账号 / 连接状态 */}
      <div className="border-t border-[#EEF1F5] px-4 py-3 dark:border-slate-800">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-[11px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
            {role.charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
              内容进化工坊
            </p>
            <div className="mt-0.5 flex items-center gap-1 text-[10px]">
              <span className={`inline-block h-1.5 w-1.5 rounded-full ${llmConfigured ? "bg-green-400" : "bg-zinc-300"}`} />
              <span className="text-zinc-400 dark:text-zinc-500">
                {llmConfigured ? "已连接" : "待配置"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}

// ====== 导航分组组件 ======

function NavSection({
  label,
  items,
}: {
  label: string;
  items: Array<{
    id: string;
    label: string;
    isActive: boolean;
    badge?: number | string;
    onClick?: () => void;
  }>;
}) {
  return (
    <div>
      <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-zinc-300 dark:text-zinc-600">
        {label}
      </p>
      <div className="space-y-0.5">
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            className={`flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
              item.isActive
                ? "bg-blue-50 text-[#0052D9] font-medium dark:bg-blue-950/30 dark:text-blue-400"
                : "text-zinc-600 hover:bg-zinc-50 dark:text-zinc-400 dark:hover:bg-zinc-800"
            }`}
          >
            <span>{item.label}</span>
            {item.badge !== undefined && item.badge !== 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                item.isActive
                  ? "bg-blue-100 text-blue-600 dark:bg-blue-900/40 dark:text-blue-300"
                  : "bg-zinc-100 text-zinc-400 dark:bg-zinc-800 dark:text-zinc-500"
              }`}>
                {item.badge}
              </span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
