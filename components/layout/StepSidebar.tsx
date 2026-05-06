"use client";

// ============================================================
// 模块导航常量 — 3 组一级模块 × 子功能
// 单源真理：所有导航、状态管理、渲染都从这里读取
// Global IA v2: 历史复盘 → 策略中心, 成长反馈 → 内容项目内部
// ============================================================

export type NavModuleId = "account" | "content" | "review";
export type NavSubId =
  | "profile"    // 账号画像
  | "positioning" // 账号定位
  | "topic"      // 内容切入
  | "rewrite"    // 内容成稿
  | "script"     // 内容生产卡
  | "publishing" // 发布互动
  | "feedback"   // 成长反馈（内容项目内部 tab）
  | "memory";    // 策略记忆（策略中心）

export type NavSubItem = {
  id: NavSubId;
  label: string;
  /** 对应的旧 step index（用于兼容旧 runModule 逻辑） */
  legacyStep?: number;
};

export type NavModule = {
  id: NavModuleId;
  label: string;
  subs: NavSubItem[];
};

/** 3 组一级模块定义 — Global IA v2 */
export const NAV_MODULES: NavModule[] = [
  {
    id: "account",
    label: "账号管理",
    subs: [
      { id: "profile", label: "账号画像", legacyStep: 0 },
      { id: "positioning", label: "账号定位", legacyStep: 1 },
    ],
  },
  {
    id: "content",
    label: "内容管理",
    subs: [
      { id: "topic", label: "内容切入", legacyStep: 2 },
      { id: "rewrite", label: "内容成稿", legacyStep: 3 },
      { id: "script", label: "内容生产卡", legacyStep: 4 },
      { id: "publishing", label: "发布互动", legacyStep: 5 },
      { id: "feedback", label: "成长反馈", legacyStep: 7 }, // 成长反馈 → 内容项目内部 tab，保留 legacyStep=7 兼容
    ],
  },
  {
    id: "review",
    label: "策略中心",
    subs: [
      { id: "memory", label: "策略记忆" },
    ],
  },
];

/** 根据子模块 id 查找所属模块 */
export function findModuleBySub(subId: NavSubId): NavModule | undefined {
  return NAV_MODULES.find((m) => m.subs.some((s) => s.id === subId));
}

/** 旧版 STEPS（兼容尚未迁移的代码） */
export const STEPS = NAV_MODULES.flatMap((m) =>
  m.subs.filter((s) => s.legacyStep !== undefined).map((s) => ({ id: s.legacyStep!, label: s.label }))
).sort((a, b) => a.id - b.id);

/** 旧版 STEPS 对应的子模块信息 */
export const LEGACY_SUB_MAP: Record<number, NavSubId> = {};
NAV_MODULES.forEach((m) => {
  m.subs.forEach((s) => {
    if (s.legacyStep !== undefined) LEGACY_SUB_MAP[s.legacyStep] = s.id;
  });
});
