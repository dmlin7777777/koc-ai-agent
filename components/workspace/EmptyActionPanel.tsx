"use client";

import type { ReactNode } from "react";

type EmptyActionPanelProps = {
  icon: ReactNode;
  title: string;
  description: string;
  primaryAction: { label: string; onClick: () => void };
  secondaryAction?: { label: string; onClick: () => void };
  /** Optional badge text displayed top-right */
  badge?: string;
};

export default function EmptyActionPanel({
  icon, title, description, primaryAction, secondaryAction, badge,
}: EmptyActionPanelProps) {
  return (
    <div className="relative rounded-2xl border border-dashed border-zinc-300 bg-white px-8 py-10 dark:border-zinc-600 dark:bg-zinc-900">
      {/* Badge */}
      {badge && (
        <span className="absolute right-4 top-4 rounded-full border border-zinc-200 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
          {badge}
        </span>
      )}

      <div className="flex flex-col items-center text-center">
        {/* Icon circle */}
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
          {icon}
        </div>

        {/* Title */}
        <h3 className="text-base font-semibold text-zinc-700 dark:text-zinc-200">
          {title}
        </h3>

        {/* Description */}
        <p className="mt-2 max-w-sm text-[13px] text-zinc-400 dark:text-zinc-500">
          {description}
        </p>

        {/* Button group */}
        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={primaryAction.onClick}
            className="rounded-lg bg-[#1677FF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0958D9]"
          >
            {primaryAction.label}
          </button>
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className="rounded-lg border border-zinc-200 bg-white px-4 py-2 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700"
            >
              {secondaryAction.label}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
