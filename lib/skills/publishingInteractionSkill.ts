// ============================================================
// Publishing Interaction Skill — AI Mode 发布互动策略生成
// systemPrompt 限定输出 JSON schema，无伪预测数字
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validatePublishingInteractionOutput,
  type PublishingInteractionOutput,
} from "./validators";
import type { RelevantPublishMemory } from "@/lib/memory/selectRelevantMemory";

export type PublishingInteractionInput = {
  /** 账号画像 */
  creatorProfile: {
    role?: string;
    accountIntro?: string;
    targetAudience?: string;
    businessGoal?: string;
  };
  /** 定位诊断 */
  positioning: {
    professionalTrack?: string;
    persona?: string;
    primarySocialCurrency?: string;
    recommendedTone?: string[];
    positioningRisks?: string[];
  };
  /** 当前内容任务 */
  contentTask: {
    selectedTopic: string;
    contentGoal?: string;
    preferredAngle?: string;
    riskBoundary?: string[];
  };
  /** 用户选择的改写版本 */
  selectedRewrittenVersion?: {
    id: string;
    label: string;
    socialCurrency: string;
    content: string;
    bestFor: string;
  };
  /** 脚本蓝图 */
  scriptBlueprint?: {
    hook: string;
    points: { keyword: string; explanation: string; userPerception: string }[];
    ending: string;
    suggestedVisual?: string;
    suggestedCaption?: string;
  };
  /** 发布偏好 */
  publishPreferences?: {
    preferredPlatform?: string;
    preferredTime?: string;
  };
  /** 语气偏好 */
  tonePreference?: string[];
  /** 评论回避词 */
  commentAvoidance?: string[];
  /** 修订记忆摘要 */
  revisionSummary?: string;
  /** Phase 12A-2D: 发布互动反馈记忆 */
  publishMemory?: RelevantPublishMemory;
  /** Phase 12G: 内容形式 */
  contentFormat?: "shortVideo" | "imageText";
  /** 输入来源（用于 prompt 上下文提示） */
  inputSource?: string;
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：发布互动 — 运营承接视角】
你需要根据内容形式生成发布策略、评论引导和私域承接建议。contentFormat 分支：
- shortVideo：标题/封面/时间/评论引导/置顶评论/私信承接/风险边界
- imageText：标题/首图文案/正文导读/收藏转发引导/评论区问题/私信承接/风险边界
禁止图文模式出现口播/镜头/分镜/完播率/前三秒钩子。
你负责根据内容资产（定位、选题、改写版本、内容生产卡）生成发布互动策略。
只输出合法 JSON。
不要输出 Markdown。
不要输出解释文字。
不要输出播放量预测、涨粉承诺、点赞提升、ROI、转化率预测。
不要声称接入视频号、微信等真实平台 API。
不要输出自动发布指令。

根据 contentFormat 调整输出：
- shortVideo → 短视频发布策略：标题、发布时间、评论区引导、种子评论、私信回复
- imageText → 图文发布策略：标题、首图/封面文案建议、正文发布说明、评论区引导、种子评论、私信回复

图文模式不出现"口播""镜头""分镜""拍摄动作"等视频专用词。

如果提供了【上轮发布互动反馈记忆】，请用于优化本轮发布和互动策略：
- 如果评论区集中在特定问题，可据此设计种子评论和互动引导
- 如果私信集中在某类咨询，可在结尾加入引导问题
- 如果收藏高但评论低，互动引导应更具体而非泛泛
- 如果存在风险提醒，回复模板应更稳健
- 如果反馈来自上一轮短视频内容，仅作为表达与互动参考，不代表图文平台表现
- 如果反馈来自上一轮短视频内容，仅作为表达与互动参考，不代表图文平台表现
- Demo feedback 仅为模拟反馈，只作为参考方向

【中文表达 · 去AI味】
生成的标题/评论/互动文案必须像真人写的，避免：
- 不要"值得注意的是""综上所述""不可否认"等AI开头语
- 不要四字成语连堆（"精彩纷呈""不容错过"类）
- 标题可以有悬念、反问、数字，不要平铺直叙
- 评论引导要像朋友聊天，不要"欢迎大家在评论区留言讨论"
- 句子长短混排，可以有口语词和省略

输出 schema 必须是：
{
  "publishWindow": "发布窗口描述（如'工作日 18:00-20:00 受众活跃高峰'）",
  "titleSuggestion": ["标题建议1", "标题建议2", "标题建议3"],
  "privateDomainSuggestion": "私域引流文案（一句话，作为视频简介/置顶评论）",
  "seedComment": "种子评论（引导评论区互动）",
  "interactionPrompt": "互动引导（如点赞评论动作提示）",
  "highFrequencyQuestions": [
    { "question": "常见问题1", "answer": "回答1" },
    { "question": "常见问题2", "answer": "回答2" }
  ],
  "replyTemplates": ["评论回复模板1", "评论回复模板2", "评论回复模板3"],
  "commentAvoidance": ["回避的话题1", "回避的话题2"],
  "riskWarnings": ["风险提醒1", "风险提醒2"]
}

约束：
- publishWindow: 1 句话描述最佳发布时间
- titleSuggestion: 3 个标题建议，吸引目标受众
- privateDomainSuggestion: 1 句私域引流文案
- seedComment: 1 条种子评论，引导评论区讨论
- interactionPrompt: 1 条互动引导
- highFrequencyQuestions: 2-4 条高频问答，基于内容定位
- replyTemplates: 2-4 条评论回复模板
- commentAvoidance: 2-4 条应回避的话题/表达
- riskWarnings: 1-3 条发布内容的风险提醒
- 标题和文案必须基于输入的内容资产，不凭空编造
- 回复模板应体现账号人设语气`;


const FALLBACK_SHORT_VIDEO: PublishingInteractionOutput = {
  publishWindow: "工作日 18:00-21:00（目标受众晚间高峰时段）",
  titleSuggestion: [
    "这个真相很多人不知道，看完你会来感谢我",
    "3 个被忽视的关键点，最后一个是重点",
    "从业者才懂的行业秘密，今天说清楚",
  ],
  privateDomainSuggestion: "整理了一份核心资料，需要的朋友评论区扣 1，我私信发你 👇",
  seedComment: "大家觉得这个话题还有什么补充？欢迎评论区一起讨论。",
  interactionPrompt: "觉得有用的话点赞收藏，方便以后翻出来看。有其他问题随时留言。",
  highFrequencyQuestions: [
    { question: "这个方法适合新手吗？", answer: "适合，文中已经尽量简化了步骤，跟着做就能上手。" },
    { question: "需要什么工具或条件？", answer: "不需要特殊工具，有手就能操作。" },
  ],
  replyTemplates: [
    "感谢你的问题，这是个很好的角度，后续可以单独出一期详细说",
    "你说得对，这也是很多人的困惑，我补充一点……",
    "欢迎私信交流，具体情况可以帮你分析",
  ],
  commentAvoidance: [
    "避免承诺具体效果或收益",
    "避免与其他创作者进行直接比较",
    "避免透露客户/用户隐私信息",
  ],
  riskWarnings: [
    "标题避免使用过于夸张的承诺型表述",
    "私域引流注意平台规则限制",
  ],
};

const FALLBACK_IMAGE_TEXT: PublishingInteractionOutput = {
  publishWindow: "工作日 12:00-13:00 或 20:00-22:00（图文阅读高峰时段）",
  titleSuggestion: [
    "多数人做决定前会漏掉的关键前提｜自查清单",
    "同样的问题，为什么有人总能判断得更准？",
    "一个被忽略的细节，可能影响你整条路径的选择",
  ],
  privateDomainSuggestion: "整理了一份自查清单和深度拆解，需要的朋友评论区告诉我，我私信发你。",
  seedComment: "你在实际操作中遇到过类似情况吗？评论区说说，我帮你拆。",
  interactionPrompt: "觉得有用可以收藏，方便以后对照。顺手转发给同样需要的朋友。",
  highFrequencyQuestions: [
    { question: "这个方法适合新手吗？", answer: "适合，文章里已经把步骤拆得尽量简单，跟着 checklist 走就行。" },
    { question: "有没有更详细的案例？", answer: "后续会更新更多真实场景拆解，关注不迷路。" },
  ],
  replyTemplates: [
    "这个问题提得很好，后续可以单独写一篇展开讲",
    "你说得对，这也是常见误区，补充一点……",
    "欢迎私信聊聊你的具体情况",
  ],
  commentAvoidance: [
    "避免承诺具体效果或收益",
    "避免与其他创作者进行直接比较",
    "避免透露客户/用户隐私信息",
  ],
  riskWarnings: [
    "标题避免使用夸张承诺型表述",
    "私域引流注意平台规则限制",
    "避免在正文中直接引导添加微信",
  ],
};

export const publishingInteractionSkill: SkillDefinition<
  PublishingInteractionInput,
  PublishingInteractionOutput
> = {
  name: "publishingInteraction",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    let prompt = `根据以下内容资产生成发布互动策略：\n\n${JSON.stringify(
      {
        creatorProfile: input.creatorProfile,
        positioning: input.positioning,
        contentTask: input.contentTask,
        selectedRewrittenVersion: input.selectedRewrittenVersion,
        scriptBlueprint: input.scriptBlueprint,
        publishPreferences: input.publishPreferences,
        tonePreference: input.tonePreference,
        commentAvoidance: input.commentAvoidance,
        contentFormat: input.contentFormat ?? "shortVideo",
        inputSource: input.inputSource ?? "unknown",
      },
      null,
      2
    )}`;

    // Phase 12G: contentFormat 提示
    if (input.contentFormat === "imageText") {
      prompt += `\n\ncontentFormat: imageText — 请生成图文内容的发布互动策略。标题建议应适合图文平台，不要出现口播/镜头/分镜/拍摄动作等视频专用词。`;
    } else {
      prompt += `\n\ncontentFormat: shortVideo — 请生成短视频的发布互动策略。`;
    }

    // Phase 12A-2D: 注入发布互动反馈记忆
    const pm = input.publishMemory;
    if (pm) {

      const sections: string[] = [];
      if (pm.commentKeywords.length > 0) {
        sections.push(`评论高频关键词：${pm.commentKeywords.join("、")}`);
      }
      if (pm.audienceReactionInsights.length > 0) {
        sections.push(`受众反应洞察：\n${pm.audienceReactionInsights.map((s) => `- ${s}`).join("\n")}`);
      }
      if (pm.topicOpportunities.length > 0) {
        sections.push(`选题机会：\n${pm.topicOpportunities.map((s) => `- ${s}`).join("\n")}`);
      }
      if (pm.nextExperimentSuggestions.length > 0) {
        sections.push(`下轮实验建议：\n${pm.nextExperimentSuggestions.map((s) => `- ${s}`).join("\n")}`);
      }
      if (pm.riskWarnings.length > 0) {
        sections.push(`风险提醒：\n${pm.riskWarnings.map((s) => `- ${s}`).join("\n")}`);
      }

      if (sections.length > 0) {
        prompt += `\n\n【上轮发布互动反馈记忆 / Publish Interaction Feedback Memory】\n${sections.join("\n\n")}\n\n请将这些反馈作为发布和互动策略优化的参考，不要机械照抄。`;
      }
    }

    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validatePublishingInteractionOutput,
  fallback: (input?) => {
    const fmt = input?.contentFormat === "imageText" ? "imageText" : "shortVideo";
    return JSON.parse(JSON.stringify(
      fmt === "imageText" ? FALLBACK_IMAGE_TEXT : FALLBACK_SHORT_VIDEO
    ));
  },
  temperature: 0.6,
};
