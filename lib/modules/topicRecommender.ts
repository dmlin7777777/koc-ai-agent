// ============================================================
// Topic Recommender — 选题推荐
// 基于反馈记忆 (feedbackMemory) 和定位 (positioning) 推荐选题。
// ============================================================

import type { KOCContext, RunMode, TopicSuggestion } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill, topicRecommendationSkill } from "@/lib/skills";
import type { TopicRecommendationInput } from "@/lib/skills";
import { selectTopicMemoryForPrompt, hasTopicMemory } from "@/lib/memory/selectRelevantMemory";

/**
 * 推荐本期选题。
 *
 * 读取：creatorProfile, positioning, contentTask, feedbackMemory
 * 写入：contentTask.selectedTopic, contentTask.topicType, contentTask.contentGoal
 * Demo / SemiLive Mode：contentTask 已有数据时保持，否则用规则生成
 * AI Mode：调用 Skill Pipeline（topicRecommendationSkill），LLM 失败时 fallback
 */
export async function runTopicRecommender(
  context: KOCContext,
  mode: RunMode = "ai",
  revisionInstruction?: string
): Promise<KOCContext> {
  // ========== AI Mode ==========
  if (mode === "ai") {
    const contextSlice = selectContextForModule(
      context,
      "topicRecommender"
    ) as unknown as TopicRecommendationInput;

    // Phase 12A-2A: 注入 Step 7 写回的 topic memory
    if (hasTopicMemory(context)) {
      const tm = selectTopicMemoryForPrompt(context);
      contextSlice.strategyMemory = {
        topicMemory: tm.topicMemory,
        nextTopicHints: tm.nextTopicHints,
        topicStrategyHints: tm.topicStrategyHints,
        userReactionInsights: tm.userReactionInsights,
        source: tm.memoryMeta?.source ?? "system",
      };
    }

    const output = await runSkill({
      mode,
      skill: topicRecommendationSkill,
      input: contextSlice,
      revisionInstruction,
      fallback: () => {
        const selectedTopic = context.contentTask.selectedTopic || "根据当前账号定位选择一个更容易引发讨论的真实场景选题";
        const topicType = context.contentTask.topicType || context.positioning.primarySocialCurrency || "实用知识";
        const contentGoal = context.contentTask.contentGoal || `帮助受众先理解${context.positioning.professionalTrack || "当前专业领域"}中的真实问题`;

        return {
          topics: [
            {
              id: "topic-1",
              title: selectedTopic,
              type: topicType,
              reason: "优先保留当前案例已经确认过的选题方向，避免 AI 失败时切回无关内容",
              socialCurrency: [context.positioning.primarySocialCurrency || "实用知识"],
              goal: contentGoal,
            },
            {
              id: "topic-2",
              title: "把专业说明转成一个用户能听懂的具体场景",
              type: "场景澄清",
              reason: "用更容易理解的表达降低信息门槛",
              socialCurrency: ["实用知识"],
              goal: "帮助受众建立清晰判断",
            },
            {
              id: "topic-3",
              title: "用一个真实问题开头，再给出 3 个关键判断点",
              type: "问题拆解",
              reason: "先代入再拆解，利于理解和传播",
              socialCurrency: ["信息差"],
              goal: "展示专业判断路径，建立可信度",
            },
          ],
        };
      },
    });

    const firstTopic = output.topics[0];

    return {
      ...context,
      contentTask: {
        ...context.contentTask,
        selectedTopic: firstTopic.title,
        selectedTopicId: firstTopic.id ?? undefined,
        topicType: firstTopic.type,
        contentGoal: firstTopic.goal,
        topicSuggestions: output.topics as TopicSuggestion[],
      },
    };
  }

  // ========== Demo / SemiLive Mode ==========
  selectContextForModule(context, "topicRecommender");

  // Phase 12: revision 场景 — 无 selectedTopic 时使用 Skill fallback 产出 3 个替代选题
  if (!context.contentTask.selectedTopic) {
    const fallbackOutput = topicRecommendationSkill.fallback();
    const first = fallbackOutput.topics[0];
    return {
      ...context,
      contentTask: {
        ...context.contentTask,
        selectedTopic: first.title,
        selectedTopicId: first.id,
        topicType: first.type,
        contentGoal: first.goal,
        topicSuggestions: fallbackOutput.topics as TopicSuggestion[],
      },
    };
  }

  // 已有 selectedTopic → 保持
  return {
    ...context,
    contentTask: { ...context.contentTask },
  };
}
