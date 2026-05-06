"use client";

import type { KOCContext } from "@/types/koc";

type StrategyTraceProps = {
    context: KOCContext;
    appliedFeedback?: boolean;
    /** 区块标题，默认"生成依据" */
    title?: string;
    /** 引导文案，显示在标题下方 */
    subtitle?: string;
};

export default function StrategyTrace({
    context,
    appliedFeedback = false,
    title = "生成依据",
    subtitle,
}: StrategyTraceProps) {
    const badges: Array<{ label: string; value: string }> = [];
    const showFeedbackBadge = appliedFeedback || !!context.feedbackMemory?.appliedStrategyHint;

    // 人设
    if (context.positioning?.persona) {
        badges.push({ label: "人设", value: context.positioning.persona });
    }

    // 价值标签 — 优先从当前选中选题读取，fallback 到账号定位级
    const selectedTopic = context.contentTask?.topicSuggestions?.find(
        (t) => t.id === context.contentTask?.selectedTopicId
    );
    const topicSocialCurrency = selectedTopic?.socialCurrency;
    const primarySocialCurrency =
        (topicSocialCurrency && topicSocialCurrency.length > 0
            ? topicSocialCurrency.join(" + ")
            : null) ??
        context.positioning?.primarySocialCurrency ??
        "未设置";
    badges.push({ label: "价值标签", value: primarySocialCurrency });

    // 当前选题
    if (context.contentTask?.selectedTopic) {
        badges.push({ label: "当前选题", value: context.contentTask.selectedTopic });
    }

    if (badges.length === 0 && !showFeedbackBadge) {
        return null;
    }

    return (
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-700 dark:bg-zinc-900">
            <div className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                {title}
            </div>
            {subtitle && (
                <p className="mt-1 text-[11px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                    {subtitle}
                </p>
            )}
            <div className="mt-2 flex flex-wrap gap-2">
                {badges.map((badge) => (
                    <span
                        key={`${badge.label}-${badge.value}`}
                        className="inline-flex max-w-full items-center rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                        {badge.label}：{badge.value}
                    </span>
                ))}
                {showFeedbackBadge && (
                    <span className="inline-flex rounded-full bg-green-100 px-2.5 py-1 text-xs font-medium text-green-700 dark:bg-green-900 dark:text-green-400">
                        基于上期反馈优化
                    </span>
                )}
            </div>
        </div>
    );
}
