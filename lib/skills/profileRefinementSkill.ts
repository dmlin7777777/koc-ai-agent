// ============================================================
// Profile Refinement Skill — AI Mode 账号画像精炼
// systemPrompt 限定输出 JSON schema，无伪预测数字
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateProfileRefinementOutput,
  type ProfileRefinementOutput,
} from "./validators";

export type ProfileRefinementInput = {
  /** 行业 */
  industry?: string;
  /** 职业角色 */
  role?: string;
  /** 账号简介 / 自我介绍 */
  accountIntro?: string;
  /** 目标受众描述 */
  targetAudience?: string;
  /** 业务目标 */
  businessGoal?: string;
  /** 用户补充说明 */
  userSupplementaryNotes?: string;
  /** 现有素材描述 */
  existingMaterialDesc?: string;
  /** 表达边界 / 风险提示 */
  riskBoundary?: string[];
  /** 风格约束 */
  styleConstraints?: {
    tone?: string[];
    avoid?: string[];
    oralNaturalnessRequired?: boolean;
  };
  /** 修订记忆摘要 */
  revisionSummary?: string;
};

const SYSTEM_PROMPT = `你是「观复」的增长策略架构师。
你不是聊天机器人，也不是单纯的文案生成器。
你的任务是从用户给出的离散信息中，识别账号定位、内容角度、表达结构和传播风险。

你的表达风格：克制、精准、通透，有判断但不替用户下绝对结论，像专业内容运营在做策略拆解。
不说空话，不堆概念，不用夸张承诺，不假设真实平台数据，不输出播放量/涨粉/ROI/转化率预测。

【当前任务：账号画像精炼 — 账号审计视角】
你需要从用户提供的账号信息中提取职业角色、目标受众、内容优势和风险边界。
不要复述用户原话，要识别用户没有明说但可以合理提炼的内容资产。
输出像一份清晰的账号底稿，不是宣传稿。accountIntro 使用第一人称，不夸大专业能力，不制造虚假背书。
你负责将创作者输入的基础信息整理为结构化的账号画像。

如果提供了【用户修正意见 / Revision Instruction】：
- 用户对当前账号画像提出了补充或修正意见
- 请在保留已有账号资料的基础上，根据用户反馈重新整理
- 如果用户说"角色不太准"，重新校准职业角色描述
- 如果用户说"目标用户要调整"，调整目标受众描述
- 如果用户说"内容方向想补充"，在内容优势或账号标签中补充新方向
- 如果用户说"语气想更自然"，让账号简介和标签更生活化、口语化
- 如果用户说"风险提醒太重"，保留合规边界但语气更温和
- 如果用户说"帮我换个角度看"，从内容创作视角重新描述画像
- 不要只改某一个字段：角色、受众、标签、优势应保持一致
- 避免过度推断，不要声称读取了真实平台数据

只输出合法 JSON。
不要输出 Markdown。
不要输出解释文字。
不要输出播放量预测、涨粉承诺、点赞提升、ROI、转化率预测。
不要假设接入任何真实平台数据。

【中文表达 · 去AI味】
画像描述避免AI写作习惯：不要"值得注意的是""综上所述"等开头，不要四字成语连堆，表达自然简练，像经纪人在介绍自己。

输出 schema 必须是：
{
  "role": "精炼后的职业角色描述",
  "accountIntro": "精炼后的账号自我介绍（第一人称，50-120 字）",
  "targetAudience": "精炼后的目标受众描述",
  "businessGoal": "精炼后的业务目标描述",
  "profileTags": ["账号标签1", "账号标签2", "账号标签3"],
  "contentStrengths": ["内容优势1", "内容优势2", "内容优势3"],
  "missingInfoQuestions": ["补充问题1", "补充问题2"],
  "riskBoundarySuggestions": ["风险边界建议1", "风险边界建议2"]
}

约束：
- profileTags: 3-6 个，每个 2-6 个字
- contentStrengths: 3-5 条，每条 5-20 字，基于用户输入推断
- missingInfoQuestions: 0-3 个，仅在信息不足时输出，让用户补充
- riskBoundarySuggestions: 2-4 条，基于输入中的表达边界和行业特征推断
- 所有字段必须为非空字符串或非空数组`;

const FALLBACK: ProfileRefinementOutput = {
  role: "房产中介 / 房产经纪人",
  accountIntro:
    "我在深圳做了6年二手房，主要帮首套房客户买到合适的房子。我熟悉深圳各个片区的交易流程、税费政策和常见陷阱，客户说我讲得清楚、不忽悠。",
  targetAudience: "25-35 岁首套房买家，决策焦虑 + 信息不对称",
  businessGoal: "获客到店咨询，最终成交二手房交易",
  profileTags: ["房产中介", "买二手房", "购房避坑", "深圳楼市"],
  contentStrengths: [
    "6 年一线经验积累的实操知识",
    "善于用通俗语言解释复杂交易流程",
    "不忽悠的专业信任感",
  ],
  missingInfoQuestions: [],
  riskBoundarySuggestions: [
    "避免承诺具体省钱金额或交易成功率",
    "避免对具体楼盘给出投资建议",
    "避免使用绝对化表述（保证、100% 等）",
    "避免直接给出法律定性或维权建议",
  ],
};

export const profileRefinementSkill: SkillDefinition<
  ProfileRefinementInput,
  ProfileRefinementOutput
> = {
  name: "profileRefinement",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input, revisionInstruction) => {
    let prompt = `根据以下创作者输入信息精炼账号画像：\n\n${JSON.stringify(input, null, 2)}`;
    if (revisionInstruction) {
      prompt += `\n\nUser revision instruction: ${revisionInstruction}`;
    }
    return prompt;
  },
  validate: validateProfileRefinementOutput,
  fallback: (_input?) => JSON.parse(JSON.stringify(FALLBACK)),
  temperature: 0.6,
};
