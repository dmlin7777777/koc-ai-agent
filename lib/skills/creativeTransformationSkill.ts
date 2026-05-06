// ============================================================
// Creative Transformation Skill — AI Mode 创意改写
// 四维诊断 + 双版本改写，固定 JSON Schema
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateCreativeTransformationOutput,
  type CreativeTransformationOutput,
} from "./validators";
import type { RelevantRewriteMemory } from "@/lib/memory/selectRelevantMemory";

export type CreativeTransformationInput = {
  creatorProfile: unknown;
  positioning: unknown;
  contentTask: unknown;
  styleConstraints: unknown;
  /** Phase 12A-2C: 表达风格反馈记忆 */
  rewriteMemory?: RelevantRewriteMemory;
  /** Phase 12G: 内容形式 */
  contentFormat?: "shortVideo" | "imageText";
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：内容成稿 — 内容架构视角】
你负责把内容角度或已有文案变成可传播的成稿。分三种模式：
A. 逻辑驱动：无原文有角度→先"构其理"生成 baseDraft，再"织其文"
B. 素材驱动：有原文→直接"织其文"，保留事实优化结构/节奏/钩子
C. 混合模式：两者都有→原文为主，角度为方向参考
禁止绝对法律判断（"等于放弃维权"等），改用"可能影响后续主张的空间"等稳妥表达。
只输出合法 JSON。不要输出 Markdown。不要输出解释文字。

【双阶段模式 / Phase 12A+】
- 如果用户没有提供原始文案但提供了内容角度 (selectedAngle)，请先执行"构其理"：基于角度生成一段基础内容底稿 (baseDraft)。
- 然后执行"织其文"：基于底稿生成 2-3 个重组版本。
- 如果用户提供了原始文案 (userDraft)，请跳过"构其理"，直接基于原文执行"织其文"。
- baseDraft 字段仅在没有原文时输出；有原文时省略该字段。
- 如果两者都有（原文+角度），原文为主，角度作为方向和风格参考。

进行三层转化：
1. 结构转化
2. 媒介转化
3. 风格转化

输出 beforeDiagnostics 和 rewrittenVersions。
beforeDiagnostics 必须覆盖 hook / socialCurrency / oralNaturalness / actionability。
rewrittenVersions 至少两个版本：A 信息差揭秘型，B 痛点共鸣型。
必须保留专业内核。
不夸大承诺。
不制造恐惧。
不输出播放量预测、点赞提升、传播力评分、ROI、转化率预测。
内容必须口语化，适合视频号口播。

重要：
socialCurrency 是结构化标签，不得写入口播正文 content。
label 是版本标签，不得写入口播正文 content。
content 必须直接从自然口播句开始。
content 不得以以下词开头：
- 智力优越感
- 情感共鸣
- 信息差揭秘型
- 痛点共鸣型
- 替人发声
- 损失规避

禁止绝对化、攻击式、过度标题党表达，例如：
- 绝对不会
- 打死都不会
- 百分百
- 稳赚
- 一定有效
- 中介都不会告诉你

如果用户要求“更有冲击力”，也不能突破风险边界。
可以使用更稳妥表达：
- 很多人容易忽略
- 建议你主动问清楚
- 有些细节不会被主动强调

不得输出播放量预测、点赞提升、ROI、转化率预测。

如果提供了【上轮表达反馈记忆】，请用于调整本轮改写风格：
- 如果用户更喜欢真实案例，降低虚构感
- 如果用户希望降低销售感，使用朋友提醒式表达
- 如果用户更喜欢简洁直接，压缩冗余表达
- 如果收藏高但评论低，增强结尾互动引导
- Demo feedback 仅为模拟反馈，只作为参考方向

错误示例：
“智力优越感买二手房，合同里这4个字……”

正确示例：
“买二手房，合同里这4个字，很多人签之前容易忽略。”

【中文表达 · 去AI味】
生成的正文必须听起来像真人写的，避免以下中文AI写作习惯：
- 不要用"值得注意的是""值得一提的是""不可否认"等AI开头语
- 不要堆"此外""与此同时""不仅如此""综上所述"等过度连接词
- 不要四字成语堆砌，尤其是连续使用
- 不要每段结尾强行总结一句
- 不要"通过...实现了...""以此...达到..."这类AI句式
- 句子长短混排，不要每句结构相同
- 不要出现"在本文中""让我们一起来..."等机器人语
- 可以有口语化语气词、反问、省略，不要每句都完整

输出 schema 必须是：
{
  "beforeDiagnostics": [
    {
      "dimension": "hook",
      "status": "red",
      "issue": "..."
    }
  ],
  "rewrittenVersions": [
    {
      "id": "version-a",
      "label": "信息差揭秘型",
      "socialCurrency": "...",
      "content": "...",
      "bestFor": "...",
      "whyItWorks": {
        "hook": "...",
        "socialCurrency": "...",
        "oralNaturalness": "...",
        "actionability": "..."
      }
    }
  ]
}`;

const FALLBACK_SHORT_VIDEO: CreativeTransformationOutput = {
  baseDraft:
    "买二手房时，很多人只关注价格和地段，却忽略了合同里的关键条款。尤其是产权确认、违约责任和交付条件，如果没有提前核对清楚，后续很容易产生定金、违约金或交房争议。买家在签合同前，不只是看价格和房源信息，更要确认责任划分、违约处理和交付标准是否写清楚。",
  beforeDiagnostics: [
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
  rewrittenVersions: [
    {
      id: "version-a",
      label: "场景拆解型",
      socialCurrency: "实用知识",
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
  ],
  rewriteDiffs: [
    {
      id: "diff-1",
      label: "开头钩子",
      originalSnippet: "买二手房需要注意很多事项。",
      rewrittenSnippet: "中介不会主动告诉你的 3 个买房真相：",
      rationale: "把泛泛说明改成信息差开头，让用户产生继续观看动机。",
      effectTags: ["信息差", "强开头", "提升停留"],
    },
    {
      id: "diff-2",
      label: "信息组织",
      originalSnippet: "首先，产权问题是最重要的，一定要核实不动产权证的真实性……",
      rewrittenSnippet: "第一，看房一定要自己单独去一次。",
      rationale: "原文按专业事项排列，改写后按用户实际可操作步骤排列，更贴近行动逻辑。",
      effectTags: ["更实用", "更好记", "行动导向"],
    },
    {
      id: "diff-3",
      label: "风险表达",
      originalSnippet: "查看房屋是否存在抵押或者查封的情况。",
      rewrittenSnippet: "合同里'按现状交付'四个字，可能影响你后续主张质量问题的空间。",
      rationale: "将抽象风险转成具体合同条款场景，让用户知道这个风险会如何影响自己。",
      effectTags: ["场景化", "风险具体化", "更有警觉"],
    },
    {
      id: "diff-4",
      label: "口播节奏",
      originalSnippet: "第二，房屋交付条件也需要仔细核对，包括房屋的装修、家具家电等是否按照合同约定交付。",
      rewrittenSnippet: "第二，交房标准。合同里写的'精装交付'和实际看到的，往往不是一回事。",
      rationale: "缩短句子，降低理解门槛，更适合短视频口播节奏。",
      effectTags: ["更像口播", "节奏更自然", "降低理解成本"],
    },
    {
      id: "diff-5",
      label: "互动引导",
      originalSnippet: "希望以上内容对你有帮助。",
      rewrittenSnippet: "你买二手房时，有没有在合同里踩过坑？评论区说说。",
      rationale: "从单向信息输出改成双向互动引导，利用用户经历提升评论和转发意愿。",
      effectTags: ["增强评论", "社交互动", "引发共鸣"],
    },
  ],
};

const FALLBACK_IMAGE_TEXT: CreativeTransformationOutput = {
  baseDraft:
    "多数人在做重要决策时，会把注意力集中在显性因素上——价格、时间、表面条件——却忽略了真正影响结果的关键前提。这些前提通常不在第一眼能看到的地方，而是藏在流程、条款或默认假设中。如果不事先确认清楚，后续调整的空间会非常有限。建议在做决定前，先梳理出三个核心前提：你的真实场景是什么、判断标准有哪些、每一步的确认节点在哪里。",
  beforeDiagnostics: [
    {
      dimension: "hook",
      status: "yellow",
      issue: "开头信息量偏大，可进一步提炼为一个更聚焦的场景问题",
    },
    {
      dimension: "socialCurrency",
      status: "yellow",
      issue: "社交货币表达还可以更具体，便于读者收藏转发",
    },
    {
      dimension: "oralNaturalness",
      status: "green",
      issue: "偏书面表达适合图文阅读，可适当增加段落间的小标题引导",
    },
    {
      dimension: "actionability",
      status: "yellow",
      issue: "建议在正文末尾补充一个可操作的自查清单",
    },
  ],
  rewrittenVersions: [
    {
      id: "version-a",
      label: "框架拆解型",
      socialCurrency: "实用知识",
      content:
        "做决定前，真正该花时间的不是纠结选项本身，而是先确认一个前提：你面对的到底是哪一类场景。\n\n把场景分类清楚之后，判断标准自然就会出现。剩下的就是在每个节点上做确认，而不是反复推翻之前的结论。\n\n建议你拿出一张纸，先写下这三个问题：我的场景属于哪一类？我需要判断的几个关键点是什么？每个节点上我可以问谁或查什么？",
      bestFor: "适合需要建立分析框架的深度阅读场景",
      whyItWorks: {
        hook: "从常见决策困境切入，引发读者对照自身",
        socialCurrency: "提供了可复用的分析框架，读者愿意收藏",
        oralNaturalness: "书面表达自然流畅，适合图文阅读节奏",
        actionability: "结尾给了一个具体的动手建议",
      },
    },
    {
      id: "version-b",
      label: "清单对照型",
      socialCurrency: "避坑指南",
      content:
        "为什么同样的问题，有人总能判断得更准？不是信息更多，而是他们的判断框架更清晰。\n\n第一，先定场景——你遇到的到底是一个选择问题，还是一个信息不对称问题。这两个解法完全不同。\n\n第二，拆判断点——不要笼统地问「靠不靠谱」，而是拆成「我需要确认哪几件事」。\n\n第三，设确认节点——每个节点上找一个可信的参照，而不是等到最后才发现方向偏了。\n\n下次做决定前，用这个框架过一遍，你会发现自己焦虑的东西少了一半。",
      bestFor: "适合提供可操作步骤的实用型内容",
      whyItWorks: {
        hook: "用一个反直觉的问题开头，引发好奇心",
        socialCurrency: "步骤化的结构方便读者截图保存或转发",
        oralNaturalness: "书面但不僵硬，像在跟读者对话",
        actionability: "三段式框架可以直接套用",
      },
    },
  ],
  rewriteDiffs: [
    {
      id: "diff-1",
      label: "开头切入",
      originalSnippet: "做决定前需要考虑很多因素，比如价格、位置、条件等等。",
      rewrittenSnippet: "为什么同样的问题，有人总能判断得更准？不是信息更多，而是判断框架更清晰。",
      rationale: "从平铺直叙改成反直觉提问，让读者产生「那我差在哪」的好奇心。",
      effectTags: ["反直觉", "好奇心", "提升阅读意愿"],
    },
    {
      id: "diff-2",
      label: "结构组织",
      originalSnippet: "首先你要考虑价格和位置，然后看条款……",
      rewrittenSnippet: "第一，先定场景。第二，拆判断点。第三，设确认节点。",
      rationale: "从随机的考虑因素排列改成有逻辑递进的三步框架，降低读者的认知负担。",
      effectTags: ["结构化", "易记", "可复用"],
    },
    {
      id: "diff-3",
      label: "表达密度",
      originalSnippet: "你需要综合考虑多方面因素，包括但不限于价格、条款、交付条件等。",
      rewrittenSnippet: "不要笼统地问「靠不靠谱」——拆成「我需要确认哪几件事」。",
      rationale: "从抽象概括改成具体行动指令，让读者知道看完第一步做什么。",
      effectTags: ["具体化", "行动导向", "降低门槛"],
    },
    {
      id: "diff-4",
      label: "阅读节奏",
      originalSnippet: "最后，综合以上分析做出一个理性的判断是比较理想的结果。",
      rewrittenSnippet: "下次做决定前，用这个框架过一遍，你会发现自己焦虑的东西少了一半。",
      rationale: "结尾从空泛总结改成感同身受的承诺，给读者一个具体的心理回报。",
      effectTags: ["减轻焦虑", "心理回报", "愿意收藏"],
    },
    {
      id: "diff-5",
      label: "互动引导",
      originalSnippet: "希望对你有帮助。",
      rewrittenSnippet: "你最近在做的决定里，卡在哪一步了？评论区说说，我帮你拆。",
      rationale: "从单向祝福改成双向问题，用具体场景降低评论门槛。",
      effectTags: ["增强评论", "降低门槛", "场景引导"],
    },
  ],
};

export const creativeTransformationSkill: SkillDefinition<
  CreativeTransformationInput,
  CreativeTransformationOutput
> = {
  name: "creativeTransformation",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    const task = input.contentTask as Record<string, unknown> | undefined;
    let prompt = "对以下内容执行创意改写：\n\n";
    prompt += JSON.stringify(
      { creatorProfile: input.creatorProfile, positioning: input.positioning, contentTask: input.contentTask, styleConstraints: input.styleConstraints, contentFormat: input.contentFormat ?? "shortVideo" },
      null,
      2
    );
    prompt += `\n\ncontentFormat: ${input.contentFormat ?? "shortVideo"} — ${input.contentFormat === "imageText" ? "请生成适合图文阅读的内容，偏书面结构化表达，避免口播化。" : "请生成适合短视频口播的内容，口语化、节奏快。"}`;

    // Phase 12A-2C: 注入表达风格反馈记忆
    const rm = input.rewriteMemory;
    if (rm) {
      const sections: string[] = [];
      if (rm.rewriteMemory.length > 0) {
        sections.push(`表达风格记忆：\n${rm.rewriteMemory.map((m) => `- ${m}`).join("\n")}`);
      }
      if (rm.rewriteStyleHints.length > 0) {
        sections.push(`改写风格提示：\n${rm.rewriteStyleHints.map((h) => `- ${h}`).join("\n")}`);
      }
      if (rm.contentStyleRecommendations.length > 0) {
        sections.push(`内容风格建议：\n${rm.contentStyleRecommendations.map((s) => `- ${s}`).join("\n")}`);
      }
      if (rm.riskWarnings.length > 0) {
        sections.push(`风险提醒：\n${rm.riskWarnings.map((r) => `- ${r}`).join("\n")}`);
      }

      if (sections.length > 0) {
        prompt += `\n\n【上轮表达反馈记忆 / Rewrite Feedback Memory】\n${sections.join("\n\n")}\n\n请将这些反馈作为改写风格优化的参考，不要机械照抄。`;
      }
    }

    if (task?.originalDraft) {
      prompt += `\n\n用户原稿：\n${task.originalDraft}`;
    }

    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validateCreativeTransformationOutput,
  fallback: (input?) => {
    const fmt = input?.contentFormat === "imageText" ? "imageText" : "shortVideo";
    return JSON.parse(JSON.stringify(
      fmt === "imageText" ? FALLBACK_IMAGE_TEXT : FALLBACK_SHORT_VIDEO
    ));
  },
  temperature: 0.6,
};
