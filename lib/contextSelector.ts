// ============================================================
// Context Selector — 模块上下文裁剪
// 全局 KOCContext 完整保留；LLM 调用时只传当前模块需要的字段。
// 这叫 Context Selection，不是 Context Loss。
// ============================================================

import type { KOCContext } from "@/types/koc";

// ------ AgentModuleName ------

/**
 * Agent 模块名称。
 * 每个模块对应一条特定的 LLM 调用链路或处理管线。
 */
export type AgentModuleName =
  | "strategyAlignment"
  | "contentPillarPlanner"
  | "topicRecommender"
  | "creativeTransformation"
  | "actionableScriptBlueprint"
  | "publishingStrategyPlanner"
  | "interactionOptimizer"
  | "loopbackAttribution"
  | "guardrailChecker"
  | "profileRefinement"
  | "positioningStrategy";

// ------ MODULE_CONTEXT_KEYS ------

/**
 * 模块 → KOCContext 键名映射表。
 *
 * 规则：
 * - 硬编码，不做动态推断。
 * - 每个模块只列它实际需要的字段，避免 LLM 收到冗余信息。
 * - guardrailChecker 为空数组，因为 Guardrail 是渲染层 inline 检测，无需 LLM 调用。
 */
export const MODULE_CONTEXT_KEYS: Record<AgentModuleName, (keyof KOCContext)[]> =
  {
    strategyAlignment: ["creatorProfile", "feedbackMemory", "feedbackToStrategy"],

    contentPillarPlanner: ["creatorProfile", "positioning", "feedbackMemory", "feedbackToStrategy"],

    topicRecommender: ["creatorProfile", "positioning", "contentTask", "feedbackMemory", "feedbackToStrategy"],

    creativeTransformation: [
      "creatorProfile",
      "positioning",
      "contentTask",
      "styleConstraints",
      "feedbackMemory",
      "feedbackToStrategy",
    ],

    actionableScriptBlueprint: [
      "creatorProfile",
      "contentTask",
      "styleConstraints",
      "generatedContent",
      "revisionMemory",
      "feedbackMemory",
    ],

    publishingStrategyPlanner: [
      "creatorProfile",
      "positioning",
      "contentTask",
      "generatedContent",
      "revisionMemory",
      "feedbackMemory",
    ],

    interactionOptimizer: ["contentTask", "positioning"],

    loopbackAttribution: [
      "creatorProfile",
      "positioning",
      "contentTask",
      "publishPlan",
      "interactionPlan",
      "feedbackMemory",
      "revisionMemory",
    ],

    guardrailChecker: [],

    profileRefinement: ["creatorProfile", "feedbackMemory", "feedbackToStrategy"],

    positioningStrategy: ["creatorProfile", "feedbackMemory", "feedbackToStrategy"],
  };

// ------ selectContextForModule ------

/**
 * 根据模块名称从完整 KOCContext 中裁剪出该模块需要的字段。
 *
 * @param context  完整 KOCContext（不会被修改）
 * @param moduleName  目标模块名称
 * @returns  只包含该模块所需字段的 Partial<KOCContext>
 *
 * 行为约定：
 * 1. 返回新对象，不修改原始 context。
 * 2. 如果某字段不存在于 context 中，返回的对象中也会缺失该键。
 * 3. guardrailChecker 返回空对象（{}）。
 */
export function selectContextForModule(
  context: KOCContext,
  moduleName: AgentModuleName
): Partial<KOCContext> {
  const keys = MODULE_CONTEXT_KEYS[moduleName];

  if (keys.length === 0) {
    return {};
  }

  // 使用 fromEntries + 类型断言：静态 ensured 每个 key 都在 context 中
  return Object.fromEntries(
    keys
      .filter((k) => k in context)
      .map((k) => [k, context[k]])
  ) as Partial<KOCContext>;
}
