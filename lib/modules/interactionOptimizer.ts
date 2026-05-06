// ============================================================
// Interaction Optimizer — 互动运营方案
// 基于选题和定位生成互动运营策略。
// ============================================================

import type { KOCContext, InteractionPlan } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";

/**
 * 生成互动运营方案。
 *
 * 读取：contentTask, positioning
 * 写入：interactionPlan
 * Demo Mode：已有 interactionPlan 数据时保持，否则生成
 */
export async function runInteractionOptimizer(
  context: KOCContext
): Promise<KOCContext> {
  selectContextForModule(context, "interactionOptimizer");

  // Demo Mode：interactionPlan 已有高频问题 → 保持
  if (context.interactionPlan.highFrequencyQuestions.length > 0) {
    return {
      ...context,
      interactionPlan: context.interactionPlan,
    };
  }

  // Free Mode：生成
  const plan = generateInteractionPlan(context);

  return { ...context, interactionPlan: plan };
}

function generateInteractionPlan(
  context: KOCContext
): InteractionPlan {
  const topic = context.contentTask.selectedTopic || "你的专业领域";
  const audience = context.positioning.differentiation
    ? "关注你的受众"
    : "潜在客户";

  return {
    highFrequencyQuestions: [
      {
        question: `做${topic}需要什么条件？`,
        answer: `具体取决于你的目标和现状。如果你是${audience}，建议先从基础开始了解，再逐步深入。`,
      },
      {
        question: `${topic}和竞品相比有什么优势？`,
        answer: `这个问题没有标准答案，关键在于你关注什么维度。我建议你先明确自己的核心需求，再对比选择。`,
      },
    ],
    replyTemplates: [
      `感谢提问！这个问题比较有代表性，我后续会专门做一期视频详细讲讲。`,
      `好问题！简单回答是：取决于你的具体情况。如果方便私信我，我给你针对性建议。`,
    ],
    commentAvoidance: [
      "避免在评论区直接透露客户隐私信息",
      "避免回答未经验证的医疗或法律建议",
      "避免与其他创作者进行直接比较或贬低",
      `避免承诺100%的效果，使用"通常"、"大多数情况下"等限定词`,
    ],
  };
}
