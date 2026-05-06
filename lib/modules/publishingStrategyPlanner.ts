// ============================================================
// Publishing Strategy Planner — 发布策略
// 基于角色、定位、选题生成发布计划。
// AI Mode: 调用 publishingInteractionSkill — 互动运营方案一并产出
// ============================================================

import type { KOCContext, RunMode } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill } from "@/lib/skills";
import {
  publishingInteractionSkill,
  type PublishingInteractionInput,
} from "@/lib/skills/publishingInteractionSkill";
import { selectPublishMemoryForPrompt, selectRelevantMemoryForSkill, SKILL_MEMORY_CONFIGS } from "@/lib/memory/selectRelevantMemory";
import { getScriptCacheFormat } from "@/lib/utils/contentFormat";

/**
 * 生成内容发布策略。
 *
 * 读取：creatorProfile, positioning, contentTask, generatedContent
 * 写入：publishPlan（含 riskWarnings）+ interactionPlan（含 riskWarnings）
 * Demo Mode：publishWindow 已有数据时保持，否则生成
 * AI Mode：调用 publishingInteractionSkill，将 IoT 拆分为 publishPlan + interactionPlan
 */
export async function runPublishingStrategyPlanner(
  context: KOCContext,
  mode: RunMode = "ai"
): Promise<KOCContext> {
  selectContextForModule(context, "publishingStrategyPlanner");

  if (mode === "ai") {
    return runAiModePublishingStrategy(context);
  }

  // Demo / semiLive Mode：publishWindow 已有数据 → 保持
  if (context.publishPlan.publishWindow) {
    return { ...context, publishPlan: context.publishPlan };
  }

  // Free Mode：生成
  const plan = generatePublishPlan(context);

  return { ...context, publishPlan: plan };
}

/** AI Mode：调用 Publishing Interaction Skill */
async function runAiModePublishingStrategy(
  context: KOCContext
): Promise<KOCContext> {
  const selectedVersion = context.generatedContent.selectedVersionId
    ? context.generatedContent.rewrittenVersions?.find(
        (v) => v.id === context.generatedContent.selectedVersionId
      )
    : undefined;

  const input: PublishingInteractionInput = {
    creatorProfile: {
      role: context.creatorProfile.role,
      accountIntro: context.creatorProfile.accountIntro,
      targetAudience: context.creatorProfile.targetAudience,
      businessGoal: context.creatorProfile.businessGoal,
    },
    positioning: {
      professionalTrack: context.positioning.professionalTrack,
      persona: context.positioning.persona,
      primarySocialCurrency: context.positioning.primarySocialCurrency,
      recommendedTone: context.positioning.recommendedTone,
      positioningRisks: context.positioning.positioningRisks,
    },
    contentTask: {
      selectedTopic: context.contentTask.selectedTopic,
      contentGoal: context.contentTask.contentGoal,
      preferredAngle: context.contentTask.preferredAngle,
      riskBoundary: context.contentTask.riskBoundary,
    },
    selectedRewrittenVersion: selectedVersion,
    scriptBlueprint: context.generatedContent.scriptBlueprint
      ? {
          hook: context.generatedContent.scriptBlueprint.hook,
          points: context.generatedContent.scriptBlueprint.points,
          ending: context.generatedContent.scriptBlueprint.ending,
          suggestedVisual:
            context.generatedContent.scriptBlueprint.suggestedVisual,
          suggestedCaption:
            context.generatedContent.scriptBlueprint.suggestedCaption,
        }
      : undefined,
    tonePreference: context.styleConstraints?.tone,
    commentAvoidance: context.styleConstraints?.avoid,
  };

  // Phase 12A-2D + D2: 注入发布互动反馈记忆 (v1 + v2 enrichment)
  input.publishMemory = selectPublishMemoryForPrompt(context);
  const v2Enrich = selectRelevantMemoryForSkill(context, {
    ...SKILL_MEMORY_CONFIGS.publishingInteraction,
    contentId: context.activeContentId ?? undefined,
  }).map(i => i.content);
  if (v2Enrich.length > 0 && input.publishMemory) {
    input.publishMemory.commentKeywords = [...new Set([...(input.publishMemory.commentKeywords ?? []), ...v2Enrich])].slice(0, 5);
  }

  // Phase B: 继承 Step 5 的内容形式
  const contentFormat = getScriptCacheFormat(context.moduleInputCache);
  input.contentFormat = contentFormat;
  input.inputSource = context.generatedContent.scriptBlueprint ? "contentBlueprint" : "manual";

  const result = await runSkill({
    mode: "ai",
    skill: publishingInteractionSkill,
    input,
  });

  if (!result) {
    // skillRunner fallback 或异常 → 用 Demo fallback 保底
    return {
      ...context,
      publishPlan: {
        ...context.publishPlan,
        ...publishingInteractionSkill.fallback(),
      },
      interactionPlan: {
        ...context.interactionPlan,
        highFrequencyQuestions:
          publishingInteractionSkill.fallback().highFrequencyQuestions,
        replyTemplates: publishingInteractionSkill.fallback().replyTemplates,
        commentAvoidance:
          publishingInteractionSkill.fallback().commentAvoidance,
        riskWarnings: publishingInteractionSkill.fallback().riskWarnings,
      },
    };
  }

  return {
    ...context,
    publishPlan: {
      ...context.publishPlan,
      publishWindow: result.publishWindow,
      titleSuggestion: result.titleSuggestion,
      privateDomainSuggestion: result.privateDomainSuggestion,
      seedComment: result.seedComment,
      interactionPrompt: result.interactionPrompt,
      riskWarnings: result.riskWarnings,
    },
    interactionPlan: {
      ...context.interactionPlan,
      highFrequencyQuestions: result.highFrequencyQuestions,
      replyTemplates: result.replyTemplates,
      commentAvoidance: result.commentAvoidance,
      riskWarnings: result.riskWarnings,
    },
  };
}

function generatePublishPlan(
  context: KOCContext
): KOCContext["publishPlan"] {
  const topic = context.contentTask.selectedTopic || "最新话题";
  const role = context.creatorProfile.role || "创作者";

  return {
    publishWindow: "工作日 18:00-20:00（受众活跃高峰）",
    titleSuggestion: `做${topic}前必须知道的几件事 | ${role}`,
    privateDomainSuggestion: `终于把${topic}讲清楚了，我整理了最核心的要点，分享给有需要的人 👇`,
    seedComment: `关于${topic}，大家还有什么想了解的？评论区告诉我，下期安排上。`,
    interactionPrompt: `如果你觉得这个视频有用，点赞收藏方便以后查找。有其他问题随时留言。`,
  };
}
