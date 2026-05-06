// ============================================================
// Semantic Guardrail Skill — LLM 语义风险复核
// Phase 12E: Hybrid Guardrail = keyword 初筛 + LLM 语义复核
// ============================================================

import type { SkillDefinition } from "./types";
import {
  validateSemanticGuardrailOutput,
  type SemanticGuardrailOutput,
} from "./validators";

export type SemanticGuardrailInput = {
  industry: string;
  creatorRole: string;
  targetAudience: string;
  selectedTopic: string;
  riskBoundary: string[];
  /** 被检文本的上下文（前后约 200 字） */
  textContext: string;
  /** keyword guardrail 初筛出的候选 flags */
  candidateFlags: {
    id: string;
    triggerText: string;
    reason: string;
    suggestion: string;
    path: string;
  }[];
};

const SYSTEM_PROMPT = `你是一个 KOC 内容表达风险复核器，不是法律顾问。

你的任务不是判断内容是否违法，而是判断表达中是否存在以下问题：
- 绝对化承诺（如 "保证""一定""100%"）
- 结果保证（如 "保证贷下来""保证瘦 X 斤"）
- 过度营销（如 "错过就完了""不看一定亏"）
- 法律/金融/健康/职业领域过度确定性表达
- 可能误导用户的专业表述

请区分三类表达：

1. 正常专业术语 — 不是风险
   示例："建议先核实贷款资格"、"定金条款需要看清"、"合同里这几项要注意"
2. 可接受的风险提醒 — 不是风险
   示例："建议咨询专业人士"、"具体以合同为准"
3. 过度承诺或绝对化表达 — 是风险
   示例："保证帮你退回定金"、"贷款一定能批下来"、"100%有效"

输出 JSON：
{
  "reviews": [
    {
      "originalRiskId": "guardrail-xxx",
      "triggerText": "保证",
      "isRealRisk": true,
      "riskLevel": "medium",
      "riskType": "absolutePromise",
      "reason": "表达了结果保证",
      "saferAlternative": "帮助你争取"
    }
  ]
}

字段说明：
- originalRiskId: 必须对应输入中 candidateFlags 的 id
- triggerText: 触发的原文片段
- isRealRisk: true=确实是风险, false=专业术语可接受（不展示给用户）
- riskLevel: none/low/medium/high
- riskType: absolutePromise/legalOverclaim/financialPromise/medicalFitnessPromise/employmentPromise/fearMarketing/professionalTermAllowed/other
- reason: 一句话原因（不要展开法律分析）
- saferAlternative: 更稳健的替代表达（仅 isRealRisk=true 时提供）

重要约束：
- 不要说"合法/违法"
- 不要说"法律上一定"
- 不要给法律建议
- 不要承诺平台审核通过
- reason 不超过 30 字
- saferAlternative 不超过 40 字
- reviews 数量 ≤ candidateFlags 数量
- 每条 review 必须引用有效的 originalRiskId`;

export function buildSemanticGuardrailPrompt(
  input: SemanticGuardrailInput
): string {
  const { industry, creatorRole, selectedTopic, textContext, candidateFlags } =
    input;

  const flagsJson = JSON.stringify(
    candidateFlags.map((f) => ({
      id: f.id,
      triggerText: f.triggerText,
      keywordReason: f.reason,
    })),
    null,
    2
  );

  return `请对以下 KOC 内容片段进行表达风险语义复核。

创作者信息：
- 行业：${industry}
- 角色：${creatorRole}
- 当前选题：${selectedTopic}

被检文本上下文：
"""
${textContext.slice(0, 800)}
"""

关键词初筛出的疑似风险（共 ${candidateFlags.length} 条）：
${flagsJson}

请逐条判断这些疑似风险是真风险（isRealRisk=true）还是专业术语可接受（isRealRisk=false）。
返回 reviews 数组，每条包含 originalRiskId、isRealRisk、riskLevel、riskType、reason 以及可选的 saferAlternative。
只返回合法 JSON，不要包含其他文字。`;
}

function fallback(): SemanticGuardrailOutput {
  return { reviews: [] };
}

export const semanticGuardrailSkill: SkillDefinition<
  SemanticGuardrailInput,
  SemanticGuardrailOutput
> = {
  name: "semanticGuardrail",
  systemPrompt: SYSTEM_PROMPT,
  buildUserPrompt: (input) => buildSemanticGuardrailPrompt(input),
  validate: (output) => validateSemanticGuardrailOutput(output),
  fallback,
  temperature: 0.2,
};
