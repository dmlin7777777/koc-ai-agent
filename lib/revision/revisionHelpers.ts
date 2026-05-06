// ============================================================
// Revision Helpers — User Feedback Revision Loop 工具函数
// 纯函数，不调用 LLM，不 mutate 原 context
// ============================================================

import type { KOCContext, RevisionMemoryItem } from "@/types/koc";

/** 支持修订的三个模块 */
export type RevisionTargetModule =
  | "topicRecommendation"
  | "creativeTransformation"
  | "scriptBlueprint";

/**
 * 将用户原始反馈包装为 revisionInstruction。
 * 只包含当前反馈，不包含 summary。
 */
export function buildRevisionInstruction(userFeedback: string): string {
  if (!userFeedback || userFeedback.trim() === "") {
    return "";
  }
  return `User feedback: ${userFeedback}. Please revise the output according to this feedback while keeping the required JSON schema.`;
}

/**
 * 将用户反馈和压缩后的修订偏好 summary 一起包装为 revisionInstruction。
 * 不调用 LLM，纯规则化组装。
 * summary 为空时行为与 buildRevisionInstruction 一致。
 */
export function buildRevisionInstructionWithSummary(params: {
  userFeedback: string;
  revisionSummary?: string;
}): string {
  const { userFeedback, revisionSummary } = params;
  if (!userFeedback || userFeedback.trim() === "") {
    return "";
  }

  const summaryBlock =
    revisionSummary
      ? `Previous effective user preferences:\n${revisionSummary}\n\n`
      : "";

  return `${summaryBlock}Current user feedback:\n${userFeedback}\n\nPlease revise the output according to the current feedback while respecting previous effective preferences. Return valid JSON only matching the required schema.`;
}

// ------ 规则匹配规则定义 ------

type SummaryRule = {
  /** 触发关键词（任意匹配即触发） */
  triggers: string[];
  /** 对应的压缩偏好文本 */
  preference: string;
};

const SUMMARY_RULES: SummaryRule[] = [
  {
    triggers: ["太像营销号", "更专业", "太营销", "不够专业", "太像广告"],
    preference: "降低营销感，保持专业可信",
  },
  {
    triggers: [
      "不要邻居老王",
      "不要老王",
      "换成真实客户咨询",
      "虚构感",
      "太假",
      "太虚构",
    ],
    preference: "避免虚构感强的角色，优先真实客户咨询场景",
  },
  {
    triggers: ["关键词太硬", "说不出来", "更口语", "太书面", "太硬核", "拗口"],
    preference: "关键词更短，更适合自然口播",
  },
  {
    triggers: ["更短", "精简", "太长", "太啰嗦", "废话太多"],
    preference: "内容更精简，去掉冗余表达",
  },
  {
    triggers: ["更活泼", "幽默", "有趣", "不严肃", "轻松"],
    preference: "基调更活泼轻松，避免过于严肃",
  },
  {
    triggers: ["更干货", "更实用", "更具体", "实操", "步骤"],
    preference: "增加实操细节和可执行步骤",
  },
  {
    triggers: ["不要结尾", "换结尾", "结尾太弱", "加强结尾"],
    preference: "加强结尾力度，引导互动或转化",
  },
  {
    triggers: ["太像教程", "不要教程", "不要讲课", "更自然"],
    preference: "降低教程感，保持自然交流语气",
  },
];

/**
 * 用规则将用户反馈压缩为偏好 bullet，追加到当前 summary。
 *
 * 规则：
 * - 匹配关键词则用对应偏好文本（非用户原话）
 * - 不匹配则用 "- 用户偏好：{userFeedback}"
 * - 去重：不添加已有的偏好
 * - 容量：最多 5 条 bullet
 * - 不调用 LLM
 */
export function updateRevisionSummary(
  currentSummary: string | undefined,
  userFeedback: string
): string {
  // 1. 解析已有 bullet 列表
  const existingBullets: string[] = [];
  if (currentSummary) {
    for (const line of currentSummary.split("\n")) {
      const trimmed = line.replace(/^-\s*/, "").trim();
      if (trimmed) {
        existingBullets.push(trimmed);
      }
    }
  }

  // 2. 匹配规则，生成新的偏好文本
  let newPreference: string | null = null;
  for (const rule of SUMMARY_RULES) {
    if (rule.triggers.some((t) => userFeedback.includes(t))) {
      newPreference = rule.preference;
      break;
    }
  }
  if (!newPreference) {
    newPreference = `用户偏好：${userFeedback}`;
  }

  // 3. 去重
  if (existingBullets.includes(newPreference)) {
    return currentSummary ?? ""; // 已存在，不重复添加
  }

  // 4. 追加，不超过 5 条
  const updated = [...existingBullets, newPreference].slice(0, 5);
  return updated.map((b) => `- ${b}`).join("\n");
}

/**
 * 构建特定模块的完整修订历史链，供 LLM 上下文理解。
 * 排除最后一条（即当前反馈，由 revisionInstruction 单独传递）。
 * 如果无历史记录，返回空字符串。
 *
 * @deprecated 推荐使用 revisionMemory.summary 代替全量历史注入。
 */
export function buildRevisionHistoryChain(
  history: RevisionMemoryItem[],
  targetModule: RevisionTargetModule
): string {
  const entries = history.filter((e) => e.targetModule === targetModule);
  const previousEntries = entries.slice(0, -1); // 排除当前反馈

  if (previousEntries.length === 0) return "";

  return previousEntries
    .map(
      (entry, i) =>
        `## Previous Revision #${i + 1} (${entry.createdAt})\n` +
        `User said: ${entry.userFeedback}\n` +
        `Result: ${entry.overwrittenOutput ? "Applied" : "Failed (kept previous output)"}`
    )
    .join("\n\n");
}

/**
 * 向 context.revisionMemory 追加一条修订历史，并同步更新 revisionSummary。
 * 不 mutate 原 context。
 */
export function appendRevisionHistory(
  context: KOCContext,
  params: {
    targetModule: RevisionTargetModule;
    targetId?: string;
    userFeedback: string;
    revisionInstruction: string;
    overwrittenOutput: boolean;
  }
): KOCContext {
  const { targetModule, targetId, userFeedback, revisionInstruction, overwrittenOutput } = params;

  const now = new Date().toISOString();

  const newItem: RevisionMemoryItem = {
    id: `revision-${Date.now()}`,
    targetModule,
    targetId,
    userFeedback,
    revisionInstruction,
    createdAt: now,
    overwrittenOutput,
  };

  return {
    ...context,
    revisionMemory: {
      ...context.revisionMemory,
      history: [...context.revisionMemory.history, newItem],
      lastUserFeedback: userFeedback,
      lastTargetModule: targetModule,
      summary: updateRevisionSummary(
        context.revisionMemory.summary,
        userFeedback
      ),
    },
  };
}

/**
 * 更新 revisionMemory 中最后一条 history 的 overwrittenOutput。
 * 如果没有 history，直接返回原 context。
 * 不 mutate 原 context。
 */
export function markLatestRevisionOverwritten(
  context: KOCContext,
  overwrittenOutput: boolean
): KOCContext {
  const { history } = context.revisionMemory;

  if (history.length === 0) {
    return context;
  }

  const updatedHistory = history.map((item, index) => {
    if (index === history.length - 1) {
      return { ...item, overwrittenOutput };
    }
    return item;
  });

  return {
    ...context,
    revisionMemory: {
      ...context.revisionMemory,
      history: updatedHistory,
    },
  };
}
