"use client";

type AgentTaskHintProps = {
    step: number;
};

const TASK_HINTS: Record<number, string> = {
    0: "正在读懂你的账号资料，梳理专业画像…",
    1: "正在帮你梳理人设定位，规划内容重点…",
    2: "正在对齐账号画像、主打栏目和价值标签，匹配适合你的选题…",
    3: "正在对专业内容进行传播化重组，生成更适合传播的内容结构…",
    4: "正在把改写版本转化为内容生产卡，包含拍摄方式、字幕要点和收尾互动…",
    5: "正在规划发布窗口、私域启动和评论互动策略…",
    6: "正在展示未来数据接入后的模拟归因和下一期策略建议…",
};

export default function AgentTaskHint({ step }: AgentTaskHintProps) {
    const hint = TASK_HINTS[step] || "";

    return (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 dark:border-blue-900 dark:bg-blue-950">
            <div className="flex items-start gap-2">
                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-blue-500/80 motion-safe:animate-pulse dark:bg-blue-400/80" />
                <div>
                    <p className="text-xs font-medium text-blue-900 dark:text-blue-200">
                        当前 Agent 任务
                    </p>
                    <p className="mt-1 text-sm text-blue-800 dark:text-blue-300">
                        {hint}
                    </p>
                </div>
            </div>
        </div>
    );
}
