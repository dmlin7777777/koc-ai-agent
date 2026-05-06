"use client";

import { useState } from "react";
import type { RiskFlag } from "@/types/koc";

/* ===== GuardrailNoticeSection — 可复用的风险提示 UI 组件 ===== */

type GuardrailNoticeSectionProps = {
  riskFlags: RiskFlag[];
  onFix: (flag: RiskFlag) => void;
  fixingId?: string | null;
  /** 版本显示名称列表（按 rewrittenVersions 数组索引对齐），用于替代"版本 A/版本 B" */
  versionLabels?: string[];
};

export function GuardrailNoticeSection({
  riskFlags,
  onFix,
  fixingId,
  versionLabels,
}: GuardrailNoticeSectionProps) {
  const [recentlyFixed, setRecentlyFixed] = useState<{
    triggerText: string;
    suggestion: string;
    locationLabel: string;
  } | null>(null);

  if (!riskFlags || riskFlags.length === 0) {
    // 没有风险但还有最近修复记录时，只显示修复记录
    if (!recentlyFixed) return null;
    return (
      <div className="mb-4 rounded-lg border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-950">
        <p className="text-sm font-medium text-green-700 dark:text-green-300">
          已采纳安全表达
        </p>
        <p className="mt-1 text-xs text-green-600 dark:text-green-400">
          {recentlyFixed.locationLabel && (
            <span className="mr-2">{recentlyFixed.locationLabel}</span>
          )}
          「{recentlyFixed.triggerText}」→「{recentlyFixed.suggestion}」
        </p>
      </div>
    );
  }

  /** 点击采纳记录 triggerText → suggestion 用于修复后展示 */
  const handleFix = (flag: RiskFlag) => {
    onFix(flag);
    setRecentlyFixed({
      triggerText: flag.triggerText,
      suggestion: flag.suggestion,
      locationLabel: getRiskLocationLabel(flag.path, versionLabels),
    });
  };

  return (
    <div className="mb-4 space-y-2">
      {recentlyFixed && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm dark:border-green-800 dark:bg-green-950">
          <p className="font-medium text-green-700 dark:text-green-300">
            已采纳安全表达
          </p>
          <p className="mt-0.5 text-xs text-green-600 dark:text-green-400">
            「{recentlyFixed.triggerText}」→「{recentlyFixed.suggestion}」
          </p>
        </div>
      )}

      {riskFlags.map((flag) => (
        <div
          key={flag.id}
          className="flex items-start gap-3 rounded-lg border border-yellow-300 bg-yellow-50 p-4 text-sm dark:border-yellow-600 dark:bg-yellow-950"
        >
          {/* 警告图标 */}
          <span className="mt-0.5 shrink-0 text-yellow-500">⚠️</span>

          <div className="min-w-0 flex-1">
            <p className="font-medium text-yellow-800 dark:text-yellow-200">
              表达风险提醒
            </p>
            {/* 风险位置 */}
            <p className="mt-1 text-xs text-yellow-500 dark:text-yellow-400">
              风险位置：{getRiskLocationLabel(flag.path, versionLabels)}
            </p>
            <p className="mt-1 text-yellow-700 dark:text-yellow-300 break-words">
              {flag.reason}
            </p>
            {flag.suggestion && (
              <p className="mt-1 text-yellow-600 dark:text-yellow-400">
                「{flag.triggerText}」→ 建议替换为「{flag.suggestion}」
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={() => handleFix(flag)}
            disabled={fixingId === flag.id}
            className="shrink-0 rounded-md bg-yellow-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-yellow-500 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {fixingId === flag.id ? "替换中..." : "一键采纳安全表达"}
          </button>
        </div>
      ))}
    </div>
  );
}

/* ===== 风险词检测规则 ===== */

export const GUARDRAIL_RULES: { keyword: string; reason: string }[] = [
  { keyword: "100%", reason: "数字承诺——100% 承诺可能被视为虚假宣传" },
  { keyword: "90%", reason: "数字承诺——90% 这类百分比式绝对化表述，效果因人而异" },
  { keyword: "百分之九十", reason: "数字承诺——'百分之九十'属于百分比式绝对化表述" },
  { keyword: "最好", reason: "绝对化表达——'最好'可能被视为极限用语" },
  { keyword: "唯一", reason: "绝对化表达——'唯一'可能被视为排他性承诺" },
  { keyword: "保证", reason: "过度承诺——'保证'可能涉及虚假宣传风险" },
  { keyword: "稳赚", reason: "过度承诺——'稳赚'属于收益保证类敏感词" },
  { keyword: "一定成功", reason: "过度承诺——'一定成功'属于结果保证类敏感词" },
  { keyword: "绝对有效", reason: "过度承诺——'绝对有效'属于效果保证类敏感词" },
  { keyword: "必然", reason: "绝对化表达——'必然'属于确定性断言类敏感词" },
];

/* ===== 纯函数：扫描文本中的风险词 ===== */

export function scanTextForRiskWords(
  text: string,
  path: string,
  riskBoundary?: string[]
): RiskFlag[] {
  if (!text || typeof text !== "string") return [];

  const flags: RiskFlag[] = [];
  const seen = new Set<string>();

  for (const { keyword, reason } of GUARDRAIL_RULES) {
    const pattern = new RegExp(keyword, "");
    const match = pattern.exec(text);
    if (match) {
      const triggerText = match[0];
      const dedupKey = `${path}:${triggerText}`;
      if (seen.has(dedupKey)) continue;
      seen.add(dedupKey);
      flags.push({
        id: `guardrail-${path}-${triggerText}`,
        path,
        triggerText,
        suggestion: getSuggestion(triggerText),
        reason,
      });
    }
  }

  if (riskBoundary && riskBoundary.length > 0) {
    for (const boundary of riskBoundary) {
      if (boundary.length < 4) continue;
      if (text.includes(boundary)) {
        const dedupKey = `${path}:${boundary}`;
        if (seen.has(dedupKey)) continue;
        seen.add(dedupKey);
        flags.push({
          id: `guardrail-${path}-${boundary}`,
          path,
          triggerText: boundary,
          suggestion: "建议避免此表达，采用更中性说法",
          reason: `表达边界提示——'${boundary}'，注意内容合规`,
        });
      }
    }
  }

  return flags;
}

/* ===== 合并 + 去重 ===== */

export function mergeRiskFlags(
  mockFlags: RiskFlag[],
  dynamicFlags: RiskFlag[]
): RiskFlag[] {
  const seen = new Set<string>();
  const result: RiskFlag[] = [];

  const addIfNew = (flag: RiskFlag) => {
    const key = `${flag.path}:${flag.triggerText}`;
    if (!seen.has(key)) {
      seen.add(key);
      result.push(flag);
    }
  };

  for (const f of mockFlags) addIfNew(f);
  for (const f of dynamicFlags) addIfNew(f);

  return result;
}

/* ===== 替换建议 ===== */

/* ===== 风险路径 → 可读位置描述 ===== */

export function getRiskLocationLabel(
  path: string,
  versionLabels?: string[]
): string {
  if (!path) return "当前内容";
  if (path.includes("rewrittenVersions.0")) {
    return versionLabels?.[0]
      ? `${versionLabels[0]} 改写正文`
      : "方案 1 改写正文";
  }
  if (path.includes("rewrittenVersions.1")) {
    return versionLabels?.[1]
      ? `${versionLabels[1]} 改写正文`
      : "方案 2 改写正文";
  }
  if (path.includes("scriptBlueprint.hook")) return "内容生产卡：开头";
  if (path.includes("scriptBlueprint.ending")) return "内容生产卡：收尾互动";
  if (path.includes("scriptBlueprint.points.")) {
    const match = path.match(/points\.(\d+)/);
    if (match) {
      const idx = parseInt(match[1], 10) + 1;
      const field = path.endsWith("keyword")
        ? "关键词"
        : path.endsWith("explanation")
          ? "正文"
          : "用户感知";
      return `内容生产卡：第 ${idx} 点（${field}）`;
    }
  }
  return "当前内容";
}

function getSuggestion(triggerText: string): string {
  const map: Record<string, string> = {
    "90%": "大多数情况下",
    "100%": "更有机会",
    最好: "更稳妥",
    唯一: "重要",
    保证: "帮助你降低",
    稳赚: "降低风险",
    "一定成功": "更有机会成功",
    "绝对有效": "可能更有效",
    必然: "更可能",
    百分之九十: "大多数情况下",
  };
  return map[triggerText] ?? "建议替换更稳健说法";
}
