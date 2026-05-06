// ============================================================
// Script Blueprint Skill — AI Mode L1 关键词卡
// 关键词 + 展开方向，非逐字稿，固定 JSON Schema
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateScriptBlueprintOutput,
  type ScriptBlueprintOutput,
} from "./validators";
import type { RelevantScriptMemory } from "@/lib/memory/selectRelevantMemory";

export type ScriptBlueprintInput = {
  creatorProfile: unknown;
  contentTask: unknown;
  styleConstraints: unknown;
  generatedContent: unknown;
  /** Phase 12A-2D: 脚本执行层反馈记忆 */
  scriptMemory?: RelevantScriptMemory;
  /** Phase 12G: 内容形式 */
  contentFormat?: "shortVideo" | "imageText";
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：内容生产卡 — 内容执行视角】
你需要把已选成稿转成可执行的内容生产结构。必须根据 contentFormat 分支：
- shortVideo：输出短视频结构，可用口播/镜头/节奏/封面标题
- imageText：输出图文结构，禁止口播/镜头/分镜/拍摄动作
图文不是短视频脚本的文字版，生产逻辑必须不同。
根据 contentFormat 生成对应内容卡：
- shortVideo → 短视频生产卡：开头口播、正片关键词、分镜建议、CTA
- imageText → 图文内容卡：标题、封面文案、正文结构、配图建议、评论引导

只输出合法 JSON。不要输出 Markdown。
避免绝对化、攻击式、过度标题党表达。
保持专业可信，不制造恐惧。
不要输出播放量预测、点赞提升、ROI、转化率预测。

如果提供了【上轮执行反馈记忆】：
- shortVideo: 调整脚本长度、口播节奏、拍摄难度、CTA
- imageText: 调整标题吸引力、正文结构、信息密度
- Demo feedback 仅为模拟参考

【中文表达 · 去AI味】
生成的 hook / ending / explanation 必须像真人口播，避免AI写作习惯：
- 不要"值得注意的是""综上所述""不可否认"等
- 不要四字成语连堆
- 句子长短交替，可以有半截句、反问
- 可以有口语词（"说真的""你想想""这事儿就是"）
- 不要"通过...实现了..."句式

输出 schema：
{
  "scriptBlueprint": {
    "hook": "开头（短视频）或 封面/首图文案（图文）",
    "points": [{ "keyword": "...", "explanation": "...", "userPerception": "..." }],
    "ending": "结尾 CTA / 评论引导",
    "suggestedVisual": "拍摄/配图建议",
    "suggestedCaption": "字幕/封面文案建议"
  }
}

图文模式不出现"口播""镜头""分镜""拍摄动作"等视频专用词。`;

const FALLBACK_SHORT_VIDEO: ScriptBlueprintOutput = {
  scriptBlueprint: {
    hook: "很多人一开始都会忽略一个最关键的判断点",
    points: [
      {
        keyword: "真实场景",
        explanation: "先把用户正在面对的情况讲清楚，再进入分析",
        userPerception: "原来这条内容说的是我的问题",
      },
      {
        keyword: "关键判断",
        explanation: "给出 2 到 3 个最重要的判断点，帮助用户快速做决定",
        userPerception: "这个我能直接拿来参考",
      },
      {
        keyword: "下一步动作",
        explanation: "告诉用户接下来该怎么做，避免听完没有方向",
        userPerception: "看完就知道下一步该问什么",
      },
    ],
    ending: "如果这条内容对你有帮助，评论区告诉我你的具体情况，我再帮你拆开看。",
    suggestedVisual: "中景半身出镜 + 关键词卡片叠加",
    suggestedCaption: "封面标题：多数人忽略的关键判断点｜3 步拆解",
  },
};

const FALLBACK_IMAGE_TEXT: ScriptBlueprintOutput = {
  scriptBlueprint: {
    hook: "多数人在做决定前，会漏掉一个最关键的前提。",
    points: [
      {
        keyword: "先定场景",
        explanation: "把你要解决的具体情况说清楚，读者才能判断这条内容跟自己有没有关系",
        userPerception: "这篇文章讲的就是我的情况",
      },
      {
        keyword: "拆成判断点",
        explanation: "给 2-3 个可操作的判断维度，而不是笼统建议",
        userPerception: "有 checklist 可以直接对照",
      },
      {
        keyword: "给一个行动入口",
        explanation: "告诉读者看完后第一步该做什么，降低行动门槛",
        userPerception: "读完知道下一步该问什么、查什么",
      },
    ],
    ending: "觉得有用可以收藏备用，评论区说说你遇到的具体情况，我帮你拆。",
    suggestedVisual: "首图：问题场景插图 + 标题大字；正文配 3 张信息图对应 3 个判断点",
    suggestedCaption: "封面标题：多数人忽略的关键前提｜3 步自查清单",
  },
};

export const scriptBlueprintSkill: SkillDefinition<
  ScriptBlueprintInput,
  ScriptBlueprintOutput
> = {
  name: "scriptBlueprint",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    const generated = input.generatedContent as
      | Record<string, unknown>
      | undefined;
    let prompt = "根据以下内容生成内容生产卡：\n\n";
    prompt += JSON.stringify(
      { creatorProfile: input.creatorProfile, contentTask: input.contentTask, styleConstraints: input.styleConstraints, generatedContent: input.generatedContent, contentFormat: input.contentFormat ?? "shortVideo" },
      null,
      2
    );
    prompt += `\n\ncontentFormat: ${input.contentFormat ?? "shortVideo"} — ${input.contentFormat === "imageText" ? "请生成图文内容卡，不要使用口播/镜头/分镜等视频专用词。" : "请生成短视频生产卡。"}`;

    // Phase 12A-2D: 注入脚本执行反馈记忆
    const sm = input.scriptMemory;
    if (sm) {

      const sections: string[] = [];
      if (sm.contentStyleRecommendations.length > 0) {
        sections.push(`内容风格建议：\n${sm.contentStyleRecommendations.map((s) => `- ${s}`).join("\n")}`);
      }
      if (sm.nextExperimentSuggestions.length > 0) {
        sections.push(`下轮实验建议：\n${sm.nextExperimentSuggestions.map((s) => `- ${s}`).join("\n")}`);
      }
      if (sm.audienceReactionInsights.length > 0) {
        sections.push(`受众反应洞察：\n${sm.audienceReactionInsights.map((s) => `- ${s}`).join("\n")}`);
      }
      if (sm.riskWarnings.length > 0) {
        sections.push(`风险提醒：\n${sm.riskWarnings.map((s) => `- ${s}`).join("\n")}`);
      }

      if (sections.length > 0) {
        prompt += `\n\n【上轮执行反馈记忆 / Script Execution Feedback Memory】\n${sections.join("\n\n")}\n\n请将这些反馈作为脚本结构和拍摄执行优化的参考，不要机械照抄。`;
      }
    }

    // 如果存在 selected rewritten version，加入提示
    const rewrittenVersions = generated?.rewrittenVersions as Array<Record<string, unknown>> | undefined;
    if (rewrittenVersions && Array.isArray(rewrittenVersions)) {
      const selectedId = generated?.selectedVersionId as string | undefined;
      const selected = rewrittenVersions.find(
        (v) => v.id === (selectedId || rewrittenVersions[0]?.id)
      );
      if (selected) {
        prompt += `\n\n选中的改写版本：\n${JSON.stringify(selected, null, 2)}`;
      }
    }

    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validateScriptBlueprintOutput,
  fallback: (input?) => {
    const fmt = input?.contentFormat === "imageText" ? "imageText" : "shortVideo";
    return JSON.parse(JSON.stringify(
      fmt === "imageText" ? FALLBACK_IMAGE_TEXT : FALLBACK_SHORT_VIDEO
    ));
  },
  temperature: 0.4,
};
