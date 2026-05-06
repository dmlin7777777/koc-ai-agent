// ============================================================
// Content Pillar Planner — 内容栏目规划
// 基于 positioning 生成或确认内容栏目矩阵。
// ============================================================

import type { KOCContext, ContentPillar } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";

/**
 * 生成内容栏目矩阵。
 *
 * 读取：creatorProfile, positioning
 * 写入：positioning.contentPillars
 * Demo Mode：contentPillars 已有数据时保持，否则生成
 */
export async function runContentPillarPlanner(
  context: KOCContext
): Promise<KOCContext> {
  selectContextForModule(context, "contentPillarPlanner");

  // Demo Mode：contentPillars 已有数据 → 保持
  if (context.positioning.contentPillars.length > 0) {
    return {
      ...context,
      positioning: {
        ...context.positioning,
        contentPillars: context.positioning.contentPillars,
      },
    };
  }

  // Free Mode：从 professionalTrack 生成
  const track = context.positioning.professionalTrack || context.creatorProfile.role || "创作者";
  const pillars = generatePillars(track);

  return {
    ...context,
    positioning: {
      ...context.positioning,
      contentPillars: pillars,
    },
  };
}

function generatePillars(track: string): ContentPillar[] {
  return [
    { name: `认识${track}`, ratio: "30%", socialCurrency: "身份认同" },
    { name: `做对${track}决策`, ratio: "40%", socialCurrency: "避坑预警" },
    { name: `${track}实战经验`, ratio: "30%", socialCurrency: "实用知识" },
  ];
}
