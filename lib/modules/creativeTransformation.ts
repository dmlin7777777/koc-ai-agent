// ============================================================
// Creative Transformation — 创意改写
// 对原稿进行四维诊断（Before），生成两个改写版本（After A/B）。
// ============================================================

import type {
  KOCContext,
  BeforeDiagnostic,
  RewrittenVersion,
  RunMode,
} from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill, creativeTransformationSkill } from "@/lib/skills";
import type {
  CreativeTransformationInput,
  CreativeTransformationOutput,
} from "@/lib/skills";
import { selectRewriteMemoryForPrompt, selectRelevantMemoryForSkill, SKILL_MEMORY_CONFIGS } from "@/lib/memory/selectRelevantMemory";
import { getScriptCacheFormat } from "@/lib/utils/contentFormat";

/**
 * 执行四维诊断生成改写版本。
 *
 * 读取：creatorProfile, positioning, contentTask, styleConstraints
 * 写入：generatedContent.beforeDiagnostics, generatedContent.rewrittenVersions
 * Demo / SemiLive Mode：已有诊断数据时保持，否则用规则生成
 * AI Mode：调用 Skill Pipeline（creativeTransformationSkill），LLM 失败时 fallback
 */
export async function runCreativeTransformation(
  context: KOCContext,
  mode: RunMode = "ai",
  revisionInstruction?: string
): Promise<KOCContext> {
  // ========== AI Mode ==========
  if (mode === "ai") {
    const contextSlice = selectContextForModule(
      context,
      "creativeTransformation"
    ) as unknown as CreativeTransformationInput;

    // Phase 12A-2C + D2: 注入表达风格反馈记忆 (v1 + v2 enrichment)
    const rewriteMemory = selectRewriteMemoryForPrompt(context);
    // D2: v2 content-filtered memory enrichment
    const v2Enrichment = selectRelevantMemoryForSkill(context, {
      ...SKILL_MEMORY_CONFIGS.contentDraft,
      contentId: context.activeContentId ?? undefined,
    }).map(i => i.content);
    if (v2Enrichment.length > 0) {
      rewriteMemory.rewriteStyleHints = [...new Set([...rewriteMemory.rewriteStyleHints, ...v2Enrichment])].slice(0, 5);
    }
    const contentFormat = getScriptCacheFormat(context.moduleInputCache);
    const input: CreativeTransformationInput = { ...contextSlice, rewriteMemory, contentFormat };

    const output = await runSkill({
      mode,
      skill: creativeTransformationSkill,
      input,
      revisionInstruction,
      fallback: (_input?: CreativeTransformationInput): CreativeTransformationOutput => {
        const preservedVersions: CreativeTransformationOutput["rewrittenVersions"] =
          context.generatedContent.rewrittenVersions?.length
            ? context.generatedContent.rewrittenVersions.map((version) => ({
              id: version.id,
              label: version.label,
              socialCurrency: version.socialCurrency,
              content: version.content,
              bestFor: version.bestFor,
              whyItWorks: version.whyItWorks ?? {
                hook: "从一个常见误区切入，立刻建立讨论空间",
                socialCurrency: "信息足够具体，便于受众转发给需要的人",
                oralNaturalness: "短句表达，像在做现场讲解",
                actionability: "观众能直接套用到自己的情况里",
              },
            }))
            : [
              {
                id: "version-a",
                label: "场景拆解型",
                socialCurrency: context.positioning.primarySocialCurrency || "实用知识",
                content:
                  "很多人一开始都会把问题问偏了。\n\n真正该先想清楚的，不是怎么把话说得更满，而是你遇到的到底是哪一种真实场景。\n\n先把场景说清楚，再给出判断点，内容会更容易被听懂，也更容易被转发。",
                bestFor: "适合需要建立清晰认知的内容场景",
                whyItWorks: {
                  hook: "从一个常见误区切入，立刻建立讨论空间",
                  socialCurrency: "信息足够具体，便于受众转发给需要的人",
                  oralNaturalness: "短句表达，像在做现场讲解",
                  actionability: "观众能直接套用到自己的情况里",
                },
              },
              {
                id: "version-b",
                label: "问题拆解型",
                socialCurrency: "避坑预警",
                content:
                  "你是不是也遇到过这种情况：事情看起来很简单，但真正动手时才发现关键点很多。\n\n这时候最有效的做法，不是直接下结论，而是先拆成几个能判断的小问题。\n\n一旦判断点清楚了，后面的表达就会更稳，也更不容易跑偏。",
                bestFor: "适合需要把复杂问题讲清楚的内容",
                whyItWorks: {
                  hook: "从受众常见困惑出发，降低理解门槛",
                  socialCurrency: "让用户觉得这条内容有用且可以转给别人",
                  oralNaturalness: "口语化表达更像真实讲解",
                  actionability: "给出拆解思路，方便继续展开",
                },
              },
            ];

        return {
          beforeDiagnostics:
            context.generatedContent.beforeDiagnostics?.length
              ? context.generatedContent.beforeDiagnostics
              : [
                {
                  dimension: "hook",
                  status: "yellow",
                  issue: "前 3 秒缺少足够具体的场景钩子",
                },
                {
                  dimension: "socialCurrency",
                  status: "yellow",
                  issue: "社交货币表达还可以更具体，便于受众转发讨论",
                },
                {
                  dimension: "oralNaturalness",
                  status: "green",
                  issue: "口语化程度尚可，可进一步减少抽象表达",
                },
                {
                  dimension: "actionability",
                  status: "yellow",
                  issue: "建议补充更明确的行动召唤或实操步骤",
                },
              ],
          rewrittenVersions: preservedVersions,
        };
      },
    });

    // Revision 后校验 selectedVersionId 是否仍存在于新版本中
    // AI Mode 不自动选中第一个版本——用户必须先选方案，Step 4 才展示对比/风险/CTA
    const newVersionIds = new Set(output.rewrittenVersions.map(v => v.id));
    const oldId = context.generatedContent.selectedVersionId;
    const validSelectedId = oldId && newVersionIds.has(oldId)
      ? oldId
      : undefined;

    return {
      ...context,
      generatedContent: {
        ...context.generatedContent,
        beforeDiagnostics: output.beforeDiagnostics,
        rewrittenVersions: output.rewrittenVersions,
        baseDraft: output.baseDraft,
        rewriteDiffs: output.rewriteDiffs,
        selectedVersionId: validSelectedId,
        scriptBlueprint: context.generatedContent.scriptBlueprint,
      },
    };
  }

  // ========== Demo / SemiLive Mode ==========
  selectContextForModule(context, "creativeTransformation");

  const demoMode = mode === "demo" || mode === "semiLive";

  // Demo Mode：已有 beforeDiagnostics → 保持
  if (
    context.generatedContent.beforeDiagnostics &&
    context.generatedContent.beforeDiagnostics.length > 0
  ) {
    return {
      ...context,
      generatedContent: { ...context.generatedContent },
    };
  }

  // ========== Phase 11.10: Demo Mode Topic 联动 ==========
  // 无数据但存在 selectedTopicId → 从 per-topic mapping 中查找
  // Free Mode：生成诊断
  const diagnostics = generateDiagnostics(context);
  const rewrites = generateRewrites(context);

  return {
    ...context,
    generatedContent: {
      ...context.generatedContent,
      beforeDiagnostics: diagnostics,
      rewrittenVersions: rewrites,
    },
  };
}

// ------ 诊断生成（Free Mode）------

function generateDiagnostics(context: KOCContext): BeforeDiagnostic[] {
  const draft = context.contentTask.originalDraft;
  const hasDraft = !!draft;

  return [
    {
      dimension: "hook",
      status: hasDraft ? "yellow" : "green",
      issue: hasDraft
        ? "前 3 秒缺少反直觉结论或身份认同钩子"
        : "当前无原稿，建议先写初稿再诊断",
    },
    {
      dimension: "socialCurrency",
      status: "yellow",
      issue: "未匹配到已验证的社交币模式，传播力可能受限",
    },
    {
      dimension: "oralNaturalness",
      status: hasDraft ? "green" : "yellow",
      issue: hasDraft
        ? "口语化程度尚可，可进一步减少书面语"
        : "无原稿可评估",
    },
    {
      dimension: "actionability",
      status: "yellow",
      issue: "建议增加明确的行动召唤或实操步骤",
    },
  ];
}

function generateRewrites(context: KOCContext): RewrittenVersion[] {
  const labelA =
    context.contentTask.preferredAngle === "infoGap"
      ? "信息差揭秘型"
      : context.contentTask.preferredAngle === "empathy"
        ? "共情共鸣型"
        : context.contentTask.preferredAngle === "story"
          ? "故事叙事型"
          : "实用指南型";

  const labelB = labelA === "信息差揭秘型" ? "实操步骤型" : "信息差揭秘型";

  return [
    {
      id: "rewrite-a",
      label: labelA,
      socialCurrency:
        context.positioning.primarySocialCurrency || "实用知识",
      content: generateDraftContent(context),
      bestFor: `适合${context.contentTask.contentGoal || "日常内容"}场景`,
    },
    {
      id: "rewrite-b",
      label: labelB,
      socialCurrency: "避坑预警",
      content: generateDraftContent(context),
      bestFor: "适合需要快速建立信任的场景",
    },
  ];
}

function generateDraftContent(
  context: KOCContext
): string {
  const topic = context.contentTask.selectedTopic || "专业话题";
  const role = context.creatorProfile.role || "创作者";

  return `作为${role}，我想和你聊聊${topic}。很多人以为这个事情很简单，但其实有几点特别容易被忽略。

第一，不要只关注表面问题。真正决定结果的因素往往在你看不到的地方。

第二，选择比努力更重要。在开始之前，先想清楚你的具体目标是什么。

第三，坚持做对的事，而不是容易的事。短期内看起来绕远路的方案，长期来看可能是最优解。

如果你觉得有收获，点赞关注，我们下期见。`;
}
