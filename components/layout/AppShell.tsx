"use client";

import { useState } from "react";
import type { KOCContext, ModuleRunStatus } from "@/types/koc";
import type { NavSubId } from "./StepSidebar";
import { findModuleBySub } from "./StepSidebar";
import WorkspaceSidebar from "./WorkspaceSidebar";
import ModuleNav from "@/components/workspace/ModuleNav";
import LLMSettingsPanel from "@/components/settings/LLMSettingsPanel";
import StrategyMemoryPage from "@/components/settings/StrategyMemoryPage";

type AppShellProps = {
  activeSub: NavSubId | null;
  context?: KOCContext | null;
  runMode: string;
  moduleRunStatus: Record<string, ModuleRunStatus>;
  onSubChange?: (subId: NavSubId) => void;
  onUpdateContext?: (updater: (ctx: KOCContext) => KOCContext) => void;
  children: React.ReactNode;
};

export default function AppShell({
  activeSub,
  context,
  moduleRunStatus,
  onSubChange,
  onUpdateContext,
  children,
}: AppShellProps) {
  const [showSettings, setShowSettings] = useState(false);
  const [showMemory, setShowMemory] = useState(false);

  return (
    <div className="flex h-screen bg-[#F7F9FC] dark:bg-zinc-950">
      {/* 左侧：纯导航 Sidebar */}
      <WorkspaceSidebar
        context={context}
        activeSub={activeSub}
        onSubChange={onSubChange}
        onOpenSettings={() => setShowSettings(true)}
        onOpenMemory={() => {
          setShowMemory(true);
          onSubChange?.("memory");
        }}
      />

      {/* 右侧：Topbar + 主内容 */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Topbar：ModuleNav (二级 tab + 状态栏) */}
        <div className="shrink-0 border-b border-[#EEF1F5] bg-white dark:border-zinc-800">
          <ModuleNav
            activeSub={activeSub}
            moduleRunStatus={moduleRunStatus}
            onSubChange={(subId) => {
              setShowMemory(false);
              onSubChange?.(subId);
            }}
          />
        </div>

        {/* 主内容 */}
        <main className="flex flex-1 flex-col overflow-y-auto">
          <div className={
            findModuleBySub(activeSub ?? ("" as NavSubId))?.id === "content"
              ? ""
              : "mx-auto w-full max-w-7xl p-4 sm:p-6"
          }>
            {showMemory || activeSub === "memory" ? (
              <StrategyMemoryPage
                context={context ?? null}
                onUpdateContext={onUpdateContext ?? (() => {})}
                onClose={() => { setShowMemory(false); }}
              />
            ) : (
              children
            )}
          </div>
        </main>
      </div>

      {/* 全局 Modal：智能核心配置 */}
      {showSettings && (
        <LLMSettingsPanel
          onClose={() => setShowSettings(false)}
          onConfigChange={() => {}}
        />
      )}
    </div>
  );
}
