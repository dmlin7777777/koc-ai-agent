// ============================================================
// Actionable Script Blueprint — 关键词卡（口播蓝图）
// 基于选中改写版本或默认版本生成 L1 关键词卡。
// ============================================================

import type { KOCContext, ScriptBlueprint, RunMode } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill, scriptBlueprintSkill } from "@/lib/skills";
import type { ScriptBlueprintInput } from "@/lib/skills";
import { demoRewritePackagesByTopicId } from "@/data/demoRewritePackages";
import { selectScriptMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";
import { getScriptCacheFormat } from "@/lib/utils/contentFormat";

/** Demo Mode 图文内容卡 stable fallback */
const IMAGE_TEXT_DEMO_BLUEPRINT: ScriptBlueprint = {
  hook: "别急着看房，先查这 5 个坑",
  points: [
    {
      keyword: "先确认贷款资格",
      explanation: "不是先看房，是先问银行你能贷多少。收入证明、征信报告、流水，这三样先准备好。",
      userPerception: "原来第一步不是看房",
    },
    {
      keyword: "再看首付预算",
      explanation: "首付不只是房价的 30%。契税、中介费、评估费、装修预留，都要算进去。",
      userPerception: "差点少算了十几万",
    },
    {
      keyword: "看房时确认产权和用途",
      explanation: "不动产权证上'用途'两个字最关键。住宅才能落户上学，商业/办公不行。",
      userPerception: "这个一定要确认",
    },
    {
      keyword: "不要轻信口头承诺",
      explanation: "所有承诺都要写进合同。'按现状交付'四个字会让后续维权变得更困难，一定要改。",
      userPerception: "签合同前必须改掉",
    },
    {
      keyword: "留好问题再咨询专业人士",
      explanation: "把疑问列成清单，带着问题去咨询。不要被带节奏。",
      userPerception: "以后就按这个方法",
    },
  ],
  ending: "你现在最担心的是贷款、首付还是合同？可以评论区说一下。",
  suggestedVisual: "首图：买房避坑清单 | 中间图：贷款资格/首付预算/合同注意事项分卡展示 | 末图：评论区问题引导",
  suggestedCaption: "首套房看房前，先确认这 5 件事 🏠 #买房避坑 #首套房攻略",
};

/**
 * 生成 L1 关键词卡。
 *
 * 读取：creatorProfile, contentTask, styleConstraints, generatedContent
 * 写入：generatedContent.scriptBlueprint
 * Demo / SemiLive Mode：已有 scriptBlueprint 时保持，否则用规则生成
 * AI Mode：调用 Skill Pipeline（scriptBlueprintSkill），LLM 失败时 fallback
 */
export async function runActionableScriptBlueprint(
  context: KOCContext,
  mode: RunMode = "ai",
  revisionInstruction?: string
): Promise<KOCContext> {
  // ========== AI Mode ==========
  if (mode === "ai") {
    // 不自动写入 selectedVersionId——用户未选方案时不展示假来源
    // Step 5 根据 selectedVersionId 是否有效决定来源显示：
    //   - 有值且有效 → 用当前方案全文
    //   - 无值 → 不显示改写来源
    const contextSlice = selectContextForModule(
      context,
      "actionableScriptBlueprint"
    ) as unknown as ScriptBlueprintInput;

    // Phase 12A-2D: 注入脚本执行反馈记忆
    const scriptMemory = selectScriptMemoryForPrompt(context);
    const input: ScriptBlueprintInput = { ...contextSlice, scriptMemory };

    const output = await runSkill({
      mode,
      skill: scriptBlueprintSkill,
      input,
      revisionInstruction,
      fallback: () => {
        if (context.generatedContent.scriptBlueprint) {
          return {
            scriptBlueprint: context.generatedContent.scriptBlueprint,
          };
        }

        const selectedVersion =
          context.generatedContent.rewrittenVersions?.find(
            (version) => version.id === context.generatedContent.selectedVersionId
          ) ?? context.generatedContent.rewrittenVersions?.[0];

        return {
          scriptBlueprint: generateBlueprint(context, selectedVersion?.content),
        };
      },
    });

    return {
      ...context,
      generatedContent: {
        ...context.generatedContent,
        scriptBlueprint: output.scriptBlueprint,
        // 不覆盖 beforeDiagnostics / rewrittenVersions
        beforeDiagnostics: context.generatedContent.beforeDiagnostics,
        rewrittenVersions: context.generatedContent.rewrittenVersions,
      },
    };
  }

  // ========== Demo / SemiLive Mode ==========
  selectContextForModule(context, "actionableScriptBlueprint");

  // Phase B: 从 moduleInputCache 检测 contentFormat
  const isImageText = getScriptCacheFormat(context.moduleInputCache) === "imageText";

  // 图文 Demo：直接返回稳定图文示例，不调用 LLM
  if (isImageText) {
    return {
      ...context,
      generatedContent: {
        ...context.generatedContent,
        scriptBlueprint: JSON.parse(JSON.stringify(IMAGE_TEXT_DEMO_BLUEPRINT)),
      },
    };
  }

  // 优先从 topic-aware Demo package 读取 scriptBlueprint
  // 确保选题切换后正确级联到 Step 5 生产卡
  const topicId = context.contentTask?.selectedTopicId;
  if (topicId) {
    const pkg = demoRewritePackagesByTopicId[topicId];
    if (pkg?.scriptBlueprint) {
      return {
        ...context,
        generatedContent: { ...context.generatedContent, scriptBlueprint: pkg.scriptBlueprint },
      };
    }
  }

  // 已有 scriptBlueprint（无 topic package 覆盖时保留，通常不会发生因为选题切换时已清空）
  if (context.generatedContent.scriptBlueprint) {
    return {
      ...context,
      generatedContent: { ...context.generatedContent },
    };
  }

  // 从选中版本生成（没有 rewrittenVersions[0] 的 silent fallback）
  // 当无 selectedVersionId 时，generateBlueprint 接收 undefined → 输出通用 Demo 内容
  const selectedVersion = context.generatedContent.rewrittenVersions?.find(
    (v) => v.id === context.generatedContent.selectedVersionId
  );

  const script = generateBlueprint(context, selectedVersion?.content);

  return {
    ...context,
    generatedContent: {
      ...context.generatedContent,
      scriptBlueprint: script,
    },
  };
}

function generateBlueprint(
  context: KOCContext,
  sourceContent?: string
): ScriptBlueprint {
  const topic = context.contentTask.selectedTopic || "专业话题";
  const role = context.creatorProfile.role || "创作者";

  return {
    hook: `作为${role}，我发现大部分人都忽略了${topic}中最关键的一点`,
    points: [
      {
        keyword: "核心问题",
        explanation: sourceContent
          ? sourceContent.slice(0, 80) + "…"
          : `指出${topic}常见的认知误区`,
        userPerception: "原来我之前想错了",
      },
      {
        keyword: "解决思路",
        explanation: `从${role}的专业视角，提供可操作的方法论`,
        userPerception: "学到了，下次试试",
      },
      {
        keyword: "避坑提醒",
        explanation: `实操中最容易踩的${context.contentTask.riskBoundary[0] || "坑"}，以及如何避免`,
        userPerception: "还好提前看到了",
      },
      {
        keyword: "行动清单",
        explanation: "三个今天就能做的具体步骤",
        userPerception: "马上去做",
      },
    ],
    ending: `如果觉得有用，点赞让更多人看到。有什么问题评论区告诉我，我来解答。`,
  };
}
