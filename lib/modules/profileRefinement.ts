// ============================================================
// Profile Refinement — 账号画像精炼
// 基于创作者输入的基础信息，精炼为结构化账号画像。
// ============================================================

import type { KOCContext, RunMode } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill, profileRefinementSkill } from "@/lib/skills";
import type { ProfileRefinementInput } from "@/lib/skills";

/**
 * 精炼账号画像。
 *
 * 读取：creatorProfile
 * 写入：creatorProfile.profileTags / contentStrengths / missingInfoQuestions / riskBoundarySuggestions
 * Demo / SemiLive Mode：数据已在 context 中预填充
 * AI Mode：调用 Skill Pipeline（profileRefinementSkill），LLM 失败时 fallback
 */
export async function runProfileRefinement(
  context: KOCContext,
  mode: RunMode = "ai",
  revisionInstruction?: string
): Promise<KOCContext> {
  const contextSlice = selectContextForModule(
      context,
      "profileRefinement"
    ) as unknown as ProfileRefinementInput;

    const output = await runSkill({
      mode,
      skill: profileRefinementSkill,
      input: contextSlice,
      revisionInstruction,
      fallback: () => {
        // 优先保留已有的 profileTags 等数据
        const hasExistingTags = context.creatorProfile.profileTags?.length;
        if (hasExistingTags) {
          return {
            role: context.creatorProfile.role,
            accountIntro: context.creatorProfile.accountIntro,
            targetAudience: context.creatorProfile.targetAudience,
            businessGoal: context.creatorProfile.businessGoal,
            profileTags: context.creatorProfile.profileTags!,
            contentStrengths: context.creatorProfile.contentStrengths ?? [
              "6 年一线经验积累的实操知识",
              "善于用通俗语言解释复杂交易流程",
              "不忽悠的专业信任感",
            ],
            missingInfoQuestions: [],
            riskBoundarySuggestions: context.creatorProfile.riskBoundarySuggestions ?? [
              "避免承诺具体省钱金额或交易成功率",
              "避免使用绝对化表述",
            ],
          };
        }
        // fallback 使用预设数据
        return {
          role: context.creatorProfile.role || "创作者",
          accountIntro: context.creatorProfile.accountIntro || "有经验的专业人士",
          targetAudience: context.creatorProfile.targetAudience || "目标用户",
          businessGoal: context.creatorProfile.businessGoal || "建立专业信任",
          profileTags: ["专业内容", "实战经验"],
          contentStrengths: [
            "丰富的行业实战经验",
            "善于用通俗语言表达专业内容",
          ],
          missingInfoQuestions: [
            "你的主要服务区域或客户类型是什么？",
          ],
          riskBoundarySuggestions: [
            "避免承诺具体金额或成功率",
            "避免使用绝对化表述",
          ],
        };
      },
    });

    return {
      ...context,
      creatorProfile: {
        ...context.creatorProfile,
        role: output.role,
        accountIntro: output.accountIntro,
        targetAudience: output.targetAudience,
        businessGoal: output.businessGoal,
        profileTags: output.profileTags,
        contentStrengths: output.contentStrengths,
        missingInfoQuestions: output.missingInfoQuestions,
        riskBoundarySuggestions: output.riskBoundarySuggestions,
      },
    };
}
