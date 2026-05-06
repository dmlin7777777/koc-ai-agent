"use client";

import { useMemo, useState } from "react";
import type { RewrittenVersion } from "@/types/koc";

/* ===== RewriteComparisonPanel — 关键改写对比（片段级 diff） ===== */

function getVersionFullText(version: RewrittenVersion): string {
  return (
    version.content ??
    (version as Record<string, unknown>).rewrittenText ??
    (version as Record<string, unknown>).fullText ??
    (version as Record<string, unknown>).body ??
    (version as Record<string, unknown>).text ??
    ""
  );
}

function getVersionDisplayName(version: RewrittenVersion | null, index: number): string {
  if (!version) return "当前版本";
  const v = version as Record<string, unknown>;
  return (v.displayName ?? v.title ?? v.type ?? version.label ?? v.name ?? `方案 ${index + 1}`) as string;
}

type RewriteDiff = {
  id: string;
  label: string;
  originalSnippet: string;
  rewrittenSnippet: string;
  rationale: string;
  effectTags: string[];
};

type RewriteComparisonPanelProps = {
  originalDraft?: string | null;
  rewrittenVersions?: RewrittenVersion[];
  selectedVersionId?: string;
  rewriteDiffs?: RewriteDiff[];
};

export default function RewriteComparisonPanel({
  originalDraft,
  rewrittenVersions,
  selectedVersionId,
  rewriteDiffs,
}: RewriteComparisonPanelProps) {
  const [showFull, setShowFull] = useState(false);

  const selectedVersion = useMemo(() => {
    if (!rewrittenVersions || rewrittenVersions.length === 0) return null;
    if (selectedVersionId) {
      return rewrittenVersions.find((v) => v.id === selectedVersionId) ?? rewrittenVersions[0];
    }
    return rewrittenVersions[0];
  }, [rewrittenVersions, selectedVersionId]);

  const versionIndex = useMemo(() => {
    if (!rewrittenVersions || !selectedVersion) return -1;
    return rewrittenVersions.findIndex((v) => v.id === selectedVersion.id);
  }, [rewrittenVersions, selectedVersion]);

  const versionDisplayName = getVersionDisplayName(selectedVersion, versionIndex);
  const afterText = useMemo(() => (selectedVersion ? getVersionFullText(selectedVersion) : null), [selectedVersion]);

  const diffs = rewriteDiffs && rewriteDiffs.length > 0 ? rewriteDiffs : null;

  if (!originalDraft && (!rewrittenVersions || rewrittenVersions.length === 0)) return null;

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-slate-700 dark:bg-slate-900">
      <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">
        关键改写对比 · {versionDisplayName}
      </h2>
      <p className="mt-1 text-xs text-zinc-400 dark:text-zinc-500">
        {diffs
          ? "下方提取关键片段，展示原表达与改写后的差异。"
          : "观复会抓取关键变化点，帮你看清每一处改写为什么更适合传播。"}
      </p>

      {/* 片段级 diff 卡片 */}
      {diffs ? (
        <div className="mt-4 space-y-3">
          {diffs.map((diff) => (
            <div key={diff.id} className="rounded-xl border border-zinc-100 bg-zinc-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
              <div className="mb-2 flex items-center gap-2">
                <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{diff.label}</span>
                <div className="flex gap-1">
                  {diff.effectTags.map((tag) => (
                    <span key={tag} className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] text-blue-600 dark:bg-blue-950/40 dark:text-blue-400">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <p className="text-[11px] font-medium uppercase text-zinc-400 dark:text-zinc-500">原表达</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400 line-through decoration-zinc-300">
                    {diff.originalSnippet}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-medium uppercase text-blue-500 dark:text-blue-400">改写后</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-700 dark:text-zinc-300">
                    {diff.rewrittenSnippet}
                  </p>
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                改写意图：{diff.rationale}
              </p>
            </div>
          ))}
        </div>
      ) : (
        /* fallback: 简单摘要 */
        <div className="mt-4 rounded-lg border border-zinc-100 bg-zinc-50 p-4 dark:border-slate-800 dark:bg-slate-800/50">
          <p className="text-xs text-zinc-400 dark:text-zinc-500">选择改写版本后可查看结构化对比。</p>
        </div>
      )}

      {/* 完整改写稿（折叠） */}
      {afterText && (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => setShowFull(!showFull)}
            className="flex items-center gap-1 text-xs font-medium text-blue-600 transition-colors hover:text-blue-500 dark:text-blue-400"
          >
            {showFull ? "收起完整改写稿" : "查看完整改写稿"}
            <svg className={`h-3 w-3 transition-transform ${showFull ? "rotate-180" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {showFull && (
            <div className="mt-3 grid gap-3 text-sm leading-relaxed">
              {originalDraft && (
                <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3 dark:border-slate-800 dark:bg-slate-800/50">
                  <p className="mb-1 text-[11px] font-semibold uppercase text-zinc-400">原稿</p>
                  <p className="text-zinc-600 dark:text-zinc-400">{originalDraft}</p>
                </div>
              )}
              <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
                <p className="mb-1 text-[11px] font-semibold uppercase text-blue-500">{versionDisplayName} 改写全文</p>
                <p className="text-zinc-600 dark:text-zinc-400">{afterText}</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
