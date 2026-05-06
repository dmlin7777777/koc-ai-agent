"use client";

/* ===== AssetRoleCard — 素材如何参与本次改写 ===== */

export default function AssetRoleCard() {
  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-6 dark:border-zinc-700 dark:bg-zinc-900">
      <h2 className="mb-3 text-lg font-semibold text-zinc-800 dark:text-zinc-100">
        素材如何参与本次改写
      </h2>
      <ul className="space-y-2 text-sm text-zinc-600 dark:text-zinc-400">
        <li className="flex items-start gap-2">
          <span className="mt-0.5 shrink-0 text-zinc-400">📝</span>
          <span>
            <strong className="font-medium text-zinc-700 dark:text-zinc-300">
              原始文案：
            </strong>
            提供专业观点和核心信息
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 shrink-0 text-zinc-400">🖼️</span>
          <span>
            <strong className="font-medium text-zinc-700 dark:text-zinc-300">
              图片素材：
            </strong>
            可作为案例证据、字幕背景或细节特写
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 shrink-0 text-zinc-400">🎬</span>
          <span>
            <strong className="font-medium text-zinc-700 dark:text-zinc-300">
              视频素材：
            </strong>
            可作为开头画面、补充镜头或口播背景
          </span>
        </li>
        <li className="flex items-start gap-2">
          <span className="mt-0.5 shrink-0 text-zinc-400">🎯</span>
          <span>
            <strong className="font-medium text-zinc-700 dark:text-zinc-300">
              本次改写策略：
            </strong>
            优先保留专业判断，同时改成更适合视频号口播的表达
          </span>
        </li>
      </ul>
      <p className="mt-4 rounded-lg border border-dashed border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-400 dark:border-zinc-700 dark:bg-zinc-900/50">
        当前使用示例素材描述进行演示，不上传或解析真实图片 / 视频。
        <br />
        未来接入素材解析 API 后可自动提取画面信息。
      </p>
    </div>
  );
}
