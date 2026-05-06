// ============================================================
// Positioning Strategy Skill — AI Mode 账号定位策略生成
// systemPrompt 限定输出 JSON schema，无伪预测数字
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validatePositioningStrategyOutput,
  type PositioningStrategyOutput,
} from "./validators";
import type { RelevantPositioningMemory } from "@/lib/memory/selectRelevantMemory";

export type PositioningStrategyInput = {
  /** 精炼后的账号画像 */
  creatorProfile: {
    role?: string;
    accountIntro?: string;
    targetAudience?: string;
    businessGoal?: string;
    profileTags?: string[];
    contentStrengths?: string[];
    riskBoundarySuggestions?: string[];
    accountLink?: string;
  };
  /** 修订记忆摘要 */
  revisionSummary?: string;
  /** Phase 12A-2B: 定位相关反馈记忆 */
  positioningMemory?: RelevantPositioningMemory;
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：账号定位 — 策略分析视角】
你需要判断这个账号靠什么被记住。重点不是给一个漂亮定位，而是找到用户愿意关注的理由。
请解释差异化支点、价值标签和内容发力点之间的关系。内容主轴要有权重感，不能平均分配。
社交币必须具体，不要泛泛的"专业、真诚、可信"。定位要能支撑后续选题。
你负责根据精炼后的账号画像，生成账号定位策略。

如果提供了【上轮定位反馈记忆】，请将其作为校准依据：
- 如果 feedback 与当前账号定位一致，可以增强该定位
- 如果 feedback 指向更具体的人群或痛点，请收敛定位（如从"房产知识"收敛到"首套买家避坑"）
- 如果 feedback 与现有定位冲突，只提出校准方向，不要直接推翻核心身份
- 如果是 Demo / simulated feedback，只能作为参考方向，不声称真实平台数据
- 不要自动覆盖定位；不要声称系统已"永久改写"定位
- 不要输出增长预测、涨粉承诺、ROI 或转化率

如果提供了【用户修正意见 / Revision Instruction】：
- 用户对当前定位结果提出了修改意见，请基于用户反馈重新规划
- 保留账号基本定位一致性的前提下，根据用户反馈调整内容方向、比例、表达风格和创作提醒
- 不要只改百分比数字：内容方向名称、说明、比例、表达风格应该一起更新
- 如果用户希望"增加实操占比"，把实操/避坑/流程类方向权重提上去
- 如果用户希望"更专业"，强化专业判断和数据支撑表达
- 如果用户希望"更口语化"，弱化咨询腔，增强生活化表达和短视频口播感
- 如果用户希望"少一点销售感"，降低成交导向表达，强化陪伴式建议
- 如果用户希望"多讲用户痛点"，强化用户焦虑、信息不对称、真实问题场景
- 如果用户希望"换一个内容方向"，替换或新增一个贴近用户反馈的新方向，总比例保持 100%

只输出合法 JSON。
不要输出 Markdown。
不要输出解释文字。
不要假设接入任何真实平台数据。

【中文表达 · 去AI味】
分析文本避免AI写作习惯：不要"值得注意的是""综上所述"等开头，不要四字成语连堆，不要"通过...实现了..."句式。表达自然，像资深运营在分析。

输出 schema 必须是：
{
  "professionalTrack": "专业赛道描述",
  "persona": "人设方向描述（第一人称，15-30 字）",
  "differentiation": "差异化优势描述",
  "contentPillars": [
    { "name": "栏目名称", "ratio": "占比", "socialCurrency": "社交币类型", "example": "示例选题" }
  ],
  "primarySocialCurrency": "主社交币",
  "secondarySocialCurrency": ["辅社交币1", "辅社交币2"],
  "recommendedTone": ["推荐语气1", "推荐语气2", "推荐语气3"],
  "positioningRisks": ["定位风险1", "定位风险2"]
}

约束：
- contentPillars: 3-5 个栏目，每个包含 name / ratio（如"40%"）/ socialCurrency / example
- primarySocialCurrency: 字符串，主要的社交币类型
- secondarySocialCurrency: 2-4 个辅社交币
- recommendedTone: 3-5 个推荐语气，如 "口语化"、"真诚"
- positioningRisks: 2-4 条定位风险提示
- 不要包含增长承诺或数据预测
- 差异化必须真实可感知，非空洞标签`;

const FALLBACK: PositioningStrategyOutput = {
  professionalTrack: "二手房交易避坑指南",
  persona: "站在买家这边的房产内行人",
  differentiation: "6 年一线经验 + 深圳市场深度认知",
  contentPillars: [
    { name: "买房避坑", ratio: "60%", socialCurrency: "替人发声", example: "买二手房，合同里这 4 个字一定要看清" },
    { name: "市场真相解读", ratio: "25%", socialCurrency: "智力优越感", example: "中介不会告诉你的 3 个看房技巧" },
    { name: "买房决策心理", ratio: "15%", socialCurrency: "替人发声", example: "我帮客户省了 30 万的方法" },
  ],
  primarySocialCurrency: "替人发声",
  secondarySocialCurrency: ["智力优越感", "实用知识"],
  recommendedTone: ["口语化", "真诚", "专业"],
  positioningRisks: [
    "避免过于偏向某一侧立场，保持客观可信",
    "避免使用绝对化表述损害信任感",
    "避免内容过于宽泛失去垂直定位",
  ],
};

export const positioningStrategySkill: SkillDefinition<
  PositioningStrategyInput,
  PositioningStrategyOutput
> = {
  name: "positioningStrategy",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    let prompt = `根据以下精炼后的账号画像生成定位策略：\n\n${JSON.stringify(input.creatorProfile, null, 2)}`;

    // Phase 12A-2B: 注入定位反馈记忆
    const mem = input.positioningMemory;
    if (mem) {
      const sections: string[] = [];
      if (mem.positioningMemory.length > 0) {
        sections.push(
          `定位校准记忆：\n${mem.positioningMemory.map((m) => `- ${m}`).join("\n")}`
        );
      }
      if (mem.positioningUpdateHints.length > 0) {
        sections.push(
          `定位更新提示：\n${mem.positioningUpdateHints.map((h) => `- ${h}`).join("\n")}`
        );
      }
      if (mem.contentStyleAdjustments.length > 0) {
        sections.push(
          `内容风格调整建议：\n${mem.contentStyleAdjustments.map((s) => `- ${s}`).join("\n")}`
        );
      }
      if (mem.userReactionInsights.length > 0) {
        sections.push(
          `用户反应洞察：\n${mem.userReactionInsights.map((r) => `- ${r}`).join("\n")}`
        );
      }

      if (sections.length > 0) {
        prompt += `\n\n【上轮定位反馈记忆 / Positioning Feedback Memory】\n${sections.join("\n\n")}\n\n请将这些反馈作为校准依据，而非绝对指令。不要自动覆盖定位，只提出校准方向。`;
      }
    }

    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validatePositioningStrategyOutput,
  fallback: (_input?) => JSON.parse(JSON.stringify(FALLBACK)),
  temperature: 0.6,
};
