// ============================================================
// Topic Recommendation Skill — AI Mode 选题推荐
// systemPrompt 限定输出 JSON schema，无伪预测数字
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateTopicRecommendationOutput,
  type TopicRecommendationOutput,
} from "./validators";

export type TopicRecommendationInput = {
  creatorProfile: unknown;
  positioning: unknown;
  contentTask: unknown;
  feedbackMemory?: unknown;
  /** Phase 12A-2A: 上轮反馈记忆（Step 7 写回） */
  strategyMemory?: {
    topicMemory?: string[];
    nextTopicHints?: string[];
    topicStrategyHints?: string[];
    userReactionInsights?: string[];
    source?: string;
  };
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：内容切入 — 选题拆解视角】
你需要基于定位和灵感原点，拆出 3 个可执行的内容角度。如果用户输入已是完整标题，不要原样复读，必须做增量改写。
三个角度同源但讲法不同：避坑、专业拆解、案例复盘。
每个选题要回答：用户为什么点？看完能得到什么？和账号定位有什么关系？
只输出合法 JSON。不要输出 Markdown。不要输出解释文字。

【核心约束 / No-Literal-Repetition Rule】
如果用户输入已经是完整标题或具体内容想法，必须遵守：
- 不要把原始标题原样作为一个结果输出。
- 必须基于该输入做增量改写，输出 3 个不同切入视角。
- 每个视角紧贴原始主题，但标题应是对原标题的改写、深化或换角度表达。
- 三个结果应是同一内容原点的三种讲法（避坑/专业拆解/案例复盘），而不是三个平级新话题。
- 不要偏离到看房、房价、贷款等完全不同话题。

【输入来源感知规则】
- Demo 预设：使用沙盘示例语气，演示如何拆解内容角度。不把它说成用户主动输入。
- 用户具体想法/标题：围绕该想法拆解 3 个差异化切入视角。
- 用户模糊方向：推荐 3 个适合该账号的更完整选题/角度。
- 定位/记忆来源：作为方向线索，不说成用户刚刚输入。

必须生成 3 个内容切入角度。
每个角度包含：视角名称(angle)、标题建议(title)、类型(type)、理由(reason)、社交币(socialCurrency)、目标(goal)。

不要输出播放量预测、涨粉承诺、ROI、转化率。
不要像课程标题。
type 字段用简短的 2-4 字标签，如"避坑""专业拆解""案例复盘"。

【上轮反馈记忆使用规则】
参考记忆优化方向，不机械照抄。Demo feedback 不代表真实平台数据。

【中文表达 · 去AI味】
标题建议必须像真人写的，避免：不要"值得注意的是""综上所述"等AI开头，不要四字成语连堆，可以有悬念、反问、数字，句子长短混排。

输出 schema：
{
  "topics": [
    {
      "id": "topic-1",
      "title": "改写后的标题建议",
      "type": "避坑",
      "reason": "为什么适合",
      "socialCurrency": ["..."],
      "goal": "...",
      "angle": "切入视角名称"
    }
  ]
}`;

const FALLBACK: TopicRecommendationOutput = {
  topics: [
    {
      id: "topic-1",
      title: "合同里这 4 个字，可能决定你 10 万定金能不能拿回来",
      type: "避坑",
      reason: "从利益损失切入，让用户意识到合同细节会直接影响钱。",
      socialCurrency: ["替人发声"],
      goal: "建立专业信任，引导私信咨询",
      angle: "避坑视角",
    },
    {
      id: "topic-2",
      title: "房产老兵拆解：二手房合同里这 4 个字，到底影响什么？",
      type: "专业拆解",
      reason: "用专业解释建立信任，适合强化账号的判断力。",
      socialCurrency: ["智力优越感"],
      goal: "展示专业判断路径，提升完播率",
      angle: "专业拆解视角",
    },
    {
      id: "topic-3",
      title: "客户差点因为合同里这 4 个字多赔十万，我是怎么帮他看出来的",
      type: "案例复盘",
      reason: "用真实故事降低理解门槛，适合短视频或图文案例复盘。",
      socialCurrency: ["替人发声"],
      goal: "引导转发和私域咨询",
      angle: "案例复盘视角",
    },
  ],
};

export const topicRecommendationSkill: SkillDefinition<
  TopicRecommendationInput,
  TopicRecommendationOutput
> = {
  name: "topicRecommendation",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    let prompt = `根据以下创作者信息生成 3 个短视频选题：\n\n${JSON.stringify(input, null, 2)}`;

    // Phase 12A-2A: 注入上轮反馈记忆
    const sm = input.strategyMemory;
    if (sm) {
      const hasMemory =
        (sm.topicMemory?.length ?? 0) > 0 ||
        (sm.nextTopicHints?.length ?? 0) > 0 ||
        (sm.topicStrategyHints?.length ?? 0) > 0 ||
        (sm.userReactionInsights?.length ?? 0) > 0;
      if (hasMemory) {
        const sourceLabel = sm.source === "demo" ? "Demo feedback / 模拟反馈" : sm.source === "manual" ? "用户手动输入" : sm.source === "system" ? "系统默认" : "AI 总结";
        prompt += `\n\n【上轮反馈记忆 / Feedback Strategy Memory】\n`;
        prompt += `来源：${sourceLabel}（不代表真实平台后台数据）\n`;
        if (sm.topicMemory?.length) prompt += `上期选题策略记忆：\n${sm.topicMemory.map((s) => `- ${s}`).join("\n")}\n`;
        if (sm.nextTopicHints?.length) prompt += `下一轮选题提示：\n${sm.nextTopicHints.map((s) => `- ${s}`).join("\n")}\n`;
        if (sm.topicStrategyHints?.length) prompt += `选题策略建议：\n${sm.topicStrategyHints.map((s) => `- ${s}`).join("\n")}\n`;
        if (sm.userReactionInsights?.length) prompt += `受众反应洞察：\n${sm.userReactionInsights.map((s) => `- ${s}`).join("\n")}\n`;
        prompt += `\n你可以参考以上记忆来优化选题方向，但不要机械照抄。请生成 3 个适合当前账号定位和内容主轴的新选题。\n`;
      }
    }

    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validateTopicRecommendationOutput,
  fallback: (_input?) => JSON.parse(JSON.stringify(FALLBACK)),
  temperature: 0.5,
};
