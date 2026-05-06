// ============================================================
// Agent Workflow — 模块串联管线
// 8 步流水线：策略对齐 → 栏目规划 → 选题推荐 → 创意改写
//             → 内容生产卡 → 发布策略 → 互动运营 → 归因闭环
// Guardrail 不在 workflow 中（渲染层 inline 检测）。
// ============================================================

import type { KOCContext, RunMode } from "@/types/koc";
import { validateContextIntegrity } from "@/lib/validateContext";
import { runStrategyAlignment } from "@/lib/modules/strategyAlignment";
import { runContentPillarPlanner } from "@/lib/modules/contentPillarPlanner";
import { runTopicRecommender } from "@/lib/modules/topicRecommender";
import { runCreativeTransformation } from "@/lib/modules/creativeTransformation";
import { runActionableScriptBlueprint } from "@/lib/modules/actionableScriptBlueprint";
import { runPublishingStrategyPlanner } from "@/lib/modules/publishingStrategyPlanner";
import { runInteractionOptimizer } from "@/lib/modules/interactionOptimizer";
import { runLoopbackAttribution } from "@/lib/modules/loopbackAttribution";

/**
 * 执行完整 Demo 工作流。
 *
 * - 所有模块 await 串行执行。
 * - 每步后调用 validateContextIntegrity 校验字段完整性。
 * - 输入输出均为 KOCContext，不做字段裁剪（裁减由模块内部控制）。
 * - Guardrail 不在 workflow 中：Guardrail 属于渲染层 inline 红线检测，
 *   仅在用户预览/发布时触发生成 RiskFlag，与 LLM 管线解耦。
 *
 * @param context  完整 KOCContext（初始上下文或 MockCase 上下文）
 * @param mode  运行模式，默认为 "demo"
 * @returns  经过 8 步模块处理后的完整 KOCContext
 */
export async function runFullDemoWorkflow(
  context: KOCContext,
  mode: RunMode = "ai"
): Promise<KOCContext> {
  // Step 1: 策略对齐 — 根据 creatorProfile 生成 positioning
  let next = await runStrategyAlignment(context);
  {
    const result = validateContextIntegrity(next, "strategyAlignment");
    if (!result.valid) console.warn("Workflow validation:", "strategyAlignment", result.errors);
  }

  // Step 2: 内容栏目规划 — 生成 contentPillars
  next = await runContentPillarPlanner(next);
  {
    const result = validateContextIntegrity(next, "contentPillarPlanner");
    if (!result.valid) console.warn("Workflow validation:", "contentPillarPlanner", result.errors);
  }

  // Step 3: 选题推荐 — 选取本期内容选题
  next = await runTopicRecommender(next, mode);
  {
    const result = validateContextIntegrity(next, "topicRecommender");
    if (!result.valid) console.warn("Workflow validation:", "topicRecommender", result.errors);
  }

  // Step 4: 创意改写 — 四维诊断 + 双版本改写
  next = await runCreativeTransformation(next, mode);
  {
    const result = validateContextIntegrity(next, "creativeTransformation");
    if (!result.valid) console.warn("Workflow validation:", "creativeTransformation", result.errors);
  }

  // Step 5: 内容生产卡 — 基于改写版本生成口播蓝图
  next = await runActionableScriptBlueprint(next, mode);
  {
    const result = validateContextIntegrity(next, "actionableScriptBlueprint");
    if (!result.valid) console.warn("Workflow validation:", "actionableScriptBlueprint", result.errors);
  }

  // Step 6: 发布策略 — 生成发布窗口、标题、私域文案等
  next = await runPublishingStrategyPlanner(next, mode);
  {
    const result = validateContextIntegrity(next, "publishingStrategyPlanner");
    if (!result.valid) console.warn("Workflow validation:", "publishingStrategyPlanner", result.errors);
  }

  // Step 7: 互动运营 — 生成高频问答、回复模板、评论规避
  next = await runInteractionOptimizer(next);
  {
    const result = validateContextIntegrity(next, "interactionOptimizer");
    if (!result.valid) console.warn("Workflow validation:", "interactionOptimizer", result.errors);
  }

  // Step 8: 归因闭环 — 生成下一步策略建议 + 投放潜质标记
  next = await runLoopbackAttribution(next, mode);
  {
    const result = validateContextIntegrity(next, "loopbackAttribution");
    if (!result.valid) console.warn("Workflow validation:", "loopbackAttribution", result.errors);
  }

  return next;
}
