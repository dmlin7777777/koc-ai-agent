// ============================================================
// Strategy Alignment — 策略对齐
// 根据 creatorProfile 生成 positioning（账号定位诊断）。
// Demo Mode 下使用已有的 mockCase positioning，Free Mode 下从 profile 推导。
// ============================================================

import type { KOCContext, ContentPillar } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";

/**
 * 根据创作者画像生成账号定位诊断。
 *
 * 读取：creatorProfile
 * 写入：positioning
 * Demo Mode：positioning 已有数据时跳过生成，直接保留
 */
export async function runStrategyAlignment(
  context: KOCContext
): Promise<KOCContext> {
  selectContextForModule(context, "strategyAlignment");

  // Demo Mode：positioning 已由 createContextFromMockCase 填充 → 保持
  if (context.positioning.professionalTrack) {
    return { ...context, positioning: context.positioning };
  }

  // Free Mode：从 creatorProfile 推导
  const positioning = derivePositioning(context.creatorProfile);

  return { ...context, positioning };
}

// ------ 推导逻辑（Free Mode）------

function derivePositioning(
  profile: KOCContext["creatorProfile"]
): KOCContext["positioning"] {
  const track = profile.role || "未指定专业方向";
  const audience = profile.targetAudience || "目标受众";

  return {
    professionalTrack: track,
    persona: `专业的${track}创作者，面向${audience}`,
    differentiation: `深耕${track}领域，结合实战经验提供可落地的实用内容`,
    contentPillars: derivePillars(track),
    primarySocialCurrency: "实用知识",
  };
}

function derivePillars(track: string): ContentPillar[] {
  return [
    { name: `${track}入门指南`, ratio: "40%", socialCurrency: "实用知识" },
    { name: `${track}进阶技巧`, ratio: "35%", socialCurrency: "专业认可" },
    { name: `${track}避坑经验`, ratio: "25%", socialCurrency: "避坑预警" },
  ];
}
