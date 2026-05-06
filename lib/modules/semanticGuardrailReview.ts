// ============================================================
// semanticGuardrailReview — Hybrid Guardrail 编排模块
// Phase 12E: keyword 初筛 + LLM 语义复核 → 合并结果
// ============================================================

import type { KOCContext, RiskFlag, SemanticGuardrailReview, HybridGuardrailResult } from "@/types/koc";
import type { RunMode } from "@/types/koc";
import { runSkill } from "@/lib/skills/skillRunner";
import { semanticGuardrailSkill } from "@/lib/skills/semanticGuardrailSkill";
import type { SemanticGuardrailInput } from "@/lib/skills/semanticGuardrailSkill";

/**
 * 从标记文本中提取前后文（约 200 字）
 */
function extractContextSnippet(fullText: string, triggerText: string): string {
  const idx = fullText.indexOf(triggerText);
  if (idx < 0) return fullText.slice(0, 200);

  const contextStart = Math.max(0, idx - 100);
  const contextEnd = Math.min(fullText.length, idx + triggerText.length + 100);
  let snippet = fullText.slice(contextStart, contextEnd);

  if (contextStart > 0) snippet = "…" + snippet;
  if (contextEnd < fullText.length) snippet = snippet + "…";

  return snippet;
}

/**
 * 运行 Hybrid Guardrail：keyword 初筛 → LLM 语义复核 → 合并最终风险
 *
 * 行为：
 * - Demo Mode / keywordFlags 为空：直接返回 keyword 结果
 * - AI Mode + keywordFlags 非空：调用 semanticGuardrailSkill 复核
 * - LLM 成功：根据 reviews 过滤 keywordFlags（移除 isRealRisk=false 的）
 * - LLM 失败：fallback 到 keywordFlags 原始结果
 */
export async function runHybridGuardrailReview(
  context: KOCContext,
  keywordFlags: RiskFlag[],
  runMode: RunMode,
  versionFullText: string
): Promise<HybridGuardrailResult> {
  // 无 keyword flags → 直接返回
  if (keywordFlags.length === 0) {
    return {
      finalRiskFlags: [],
      usedSemanticReview: false,
      fallbackUsed: false,
    };
  }

  // Demo Mode → 纯 keyword，不调 LLM
  if (runMode !== "ai") {
    return {
      finalRiskFlags: keywordFlags,
      usedSemanticReview: false,
      fallbackUsed: false,
    };
  }

  // === AI Mode: 调用 semantic guardrail skill ===
  const input: SemanticGuardrailInput = {
    industry:
      (context.creatorProfile?.role as string)?.includes("房产")
        ? "房地产"
        : "专业服务",
    creatorRole: context.creatorProfile?.role ?? "KOC创作者",
    targetAudience: context.creatorProfile?.targetAudience ?? "普通受众",
    selectedTopic: context.contentTask?.selectedTopic ?? "",
    riskBoundary: context.contentTask?.riskBoundary ?? [],
    textContext: versionFullText,
    candidateFlags: keywordFlags.map((f) => ({
      id: f.id,
      triggerText: f.triggerText,
      reason: f.reason,
      suggestion: f.suggestion,
      path: f.path,
    })),
  };

  try {
    const result = await runSkill({
      mode: runMode,
      skill: semanticGuardrailSkill,
      input,
    });

    const reviews = result.reviews ?? [];

    // 构建 originalRiskId → LLM review 的映射
    const reviewMap = new Map(reviews.map((r) => [r.originalRiskId, r]));

    // 合并：保留 isRealRisk=true 的 flag，或 LLM 未覆盖的 flag（保守保留）
    const finalRiskFlags: RiskFlag[] = [];
    const semanticReviews: SemanticGuardrailReview[] = [];

    for (const flag of keywordFlags) {
      const review = reviewMap.get(flag.id);
      if (review) {
        // LLM 做了复核
        const enrichedReview: SemanticGuardrailReview = {
          id: `semantic-${flag.id}`,
          originalRiskId: flag.id,
          triggerText: flag.triggerText,
          contextSnippet: extractContextSnippet(versionFullText, flag.triggerText),
          isRealRisk: review.isRealRisk,
          riskLevel: review.riskLevel,
          riskType: review.riskType,
          reason: review.reason,
          saferAlternative: review.saferAlternative ?? flag.suggestion,
        };
        semanticReviews.push(enrichedReview);

        if (review.isRealRisk) {
          // 真风险：保留 flag，可选更新 suggestion 为 LLM 的 saferAlternative
          finalRiskFlags.push({
            ...flag,
            suggestion: review.saferAlternative ?? flag.suggestion,
            reason: review.reason || flag.reason,
          });
        }
        // isRealRisk=false → 专业术语可接受，不加入 finalRiskFlags
      } else {
        // LLM 未覆盖此 flag → 保守保留（不回退检测能力）
        finalRiskFlags.push(flag);
      }
    }

    return {
      finalRiskFlags,
      semanticReviews,
      usedSemanticReview: true,
      fallbackUsed: false,
    };
  } catch {
    // LLM 调用失败 → fallback 到纯 keyword guardrail
    console.warn(
      "[HybridGuardrail] semantic review failed, falling back to keyword-only guardrail"
    );
    return {
      finalRiskFlags: keywordFlags,
      usedSemanticReview: false,
      fallbackUsed: true,
    };
  }
}
