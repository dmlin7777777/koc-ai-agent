"use client";

type StartPageProps = {
  onEnter: () => void;
  isLoading: boolean;
};

/** 四大工坊 — 腾讯系 Icon Badge 配色 */
const WORKSHOPS = [
  { char: "观", title: "观其势", desc: "看清账号画像与定位方向。", bg: "bg-blue-50 dark:bg-blue-950/40", text: "text-blue-600 dark:text-blue-400" },
  { char: "织", title: "织其文", desc: "生成内容底稿，并打磨成更好传播的成稿。", bg: "bg-purple-50 dark:bg-purple-950/40", text: "text-purple-600 dark:text-purple-400" },
  { char: "行", title: "行其策", desc: "规划发布、互动与私域承接。", bg: "bg-emerald-50 dark:bg-emerald-950/40", text: "text-emerald-600 dark:text-emerald-400" },
  { char: "复", title: "复其效", desc: "复盘表现，沉淀下一轮策略记忆。", bg: "bg-amber-50 dark:bg-amber-950/40", text: "text-amber-600 dark:text-amber-400" },
];

export default function StartPage({ onEnter, isLoading }: StartPageProps) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-white px-6 py-20 dark:bg-slate-950">
      <div className="w-full max-w-lg space-y-12">
        {/* 1. Hero */}
        <div className="text-center space-y-3">
          <p className="text-[11px] font-medium uppercase tracking-[0.3em] text-zinc-400 dark:text-zinc-500">
            观复 Guan Fu
          </p>
          <h1 className="text-5xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
            观复
          </h1>
          <p className="text-lg font-medium text-zinc-500 dark:text-zinc-400">
            即时的创作助推，长效的增长复盘。
          </p>
          <p className="mx-auto max-w-md text-sm leading-relaxed text-zinc-400 dark:text-zinc-500">
            观，是看清账号底色、内容表现与受众反馈；
            <br />
            复，是复盘创作结果，并把经验回流到下一轮策略。
          </p>
        </div>

        {/* 2. 四大工坊：2×2 Icon Badge 卡片 */}
        <div className="grid grid-cols-2 gap-4">
          {WORKSHOPS.map((ws) => (
            <div
              key={ws.title}
              className="group rounded-2xl border border-zinc-100 bg-white p-5 shadow-[0_8px_24px_rgba(0,0,0,0.04)] transition-all hover:-translate-y-0.5 hover:shadow-[0_12px_32px_rgba(0,0,0,0.08)] dark:border-slate-800 dark:bg-slate-900 dark:shadow-none dark:hover:border-slate-700"
            >
              {/* Icon Badge */}
              <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-lg font-bold ${ws.bg} ${ws.text}`}>
                {ws.char}
              </div>
              <p className="text-[15px] font-semibold text-zinc-800 dark:text-zinc-200">
                {ws.title}
              </p>
              <p className="mt-1 text-[13px] leading-relaxed text-zinc-400 dark:text-zinc-500">
                {ws.desc}
              </p>
            </div>
          ))}
        </div>

        {/* 3. 核心 CTA */}
        <div className="text-center">
          <button
            type="button"
            onClick={onEnter}
            disabled={isLoading}
            className="w-full rounded-2xl bg-[#0052D9] px-6 py-4 text-base font-semibold text-white shadow-[0_8px_20px_rgba(0,82,217,0.18)] transition-all hover:bg-[#0047C3] hover:shadow-[0_12px_28px_rgba(0,82,217,0.24)] disabled:cursor-wait disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
          >
            {isLoading ? "初始化工作台…" : "开始使用观复"}
          </button>
        </div>

        {/* 4. 底部说明 */}
        <div className="space-y-1.5 text-center">
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            AI 协作 · 基于你的输入，推演定位与内容视角。
          </p>
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            原子化模块 · 支持灵活调用，也能串联完整进化闭环。
          </p>
          <p className="text-xs text-zinc-400 dark:text-zinc-500">
            示例数据 · 每个模块可手动加载示例输入辅助测试。
          </p>
        </div>
      </div>
    </div>
  );
}
