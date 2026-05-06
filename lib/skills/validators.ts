// ============================================================
// Skill Validators — 校验 LLM 输出是否符合固定 JSON Schema
// 所有 validator 返回 SkillValidationResult，不 throw
// ============================================================

import type { SkillValidationResult } from "./types";

// ------ 工具函数 ------

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isString(v: unknown): v is string {
  return typeof v === "string";
}

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every(isString);
}

// ------ 输出类型 ------

export type TopicRecommendationOutput = {
  topics: {
    id: string;
    title: string;
    type: string;
    reason: string;
    socialCurrency: string[];
    goal: string;
    angle?: string;
  }[];
};

export type CreativeTransformationOutput = {
  beforeDiagnostics: {
    dimension: "hook" | "socialCurrency" | "oralNaturalness" | "actionability";
    status: "red" | "yellow" | "green";
    issue: string;
  }[];
  /** Phase 12A+: 基础内容底稿（构其理，在无 userDraft 时生成） */
  baseDraft?: string;
  rewrittenVersions: {
    id: string;
    label: string;
    socialCurrency: string;
    content: string;
    bestFor: string;
    whyItWorks: {
      hook: string;
      socialCurrency: string;
      oralNaturalness: string;
      actionability: string;
    };
  }[];
  /** Phase 12A+: 结构化改写对比（片段级 diff） */
  rewriteDiffs?: {
    id: string;
    label: string;
    originalSnippet: string;
    rewrittenSnippet: string;
    rationale: string;
    effectTags: string[];
  }[];
};

export type ScriptBlueprintOutput = {
  scriptBlueprint: {
    hook: string;
    points: {
      keyword: string;
      explanation: string;
      userPerception: string;
    }[];
    ending: string;
    suggestedVisual?: string;
    suggestedCaption?: string;
  };
};

// ------ Validator 1: Topic Recommendation ------

const VALID_DIMENSIONS = [
  "hook",
  "socialCurrency",
  "oralNaturalness",
  "actionability",
] as const;

const VALID_STATUSES = ["red", "yellow", "green"] as const;

export function validateTopicRecommendationOutput(
  output: unknown
): SkillValidationResult<TopicRecommendationOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const { topics } = output as Record<string, unknown>;

  if (!Array.isArray(topics)) {
    errors.push("output.topics must be an array");
    return { valid: false, errors };
  }

  if (topics.length !== 3) {
    errors.push(`output.topics.length must be 3, got ${topics.length}`);
  }

  topics.forEach((topic, i) => {
    if (!isPlainObject(topic)) {
      errors.push(`topics[${i}] must be an object`);
      return;
    }
    const t = topic as Record<string, unknown>;
    if (!isString(t.id)) errors.push(`topics[${i}].id must be a string`);
    if (!isString(t.title)) errors.push(`topics[${i}].title must be a string`);
    if (!isString(t.type)) errors.push(`topics[${i}].type must be a string`);
    if (!isString(t.reason)) errors.push(`topics[${i}].reason must be a string`);
    if (!isStringArray(t.socialCurrency))
      errors.push(`topics[${i}].socialCurrency must be a string array`);
    if (!isString(t.goal)) errors.push(`topics[${i}].goal must be a string`);
  });

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as TopicRecommendationOutput, errors: [] };
}

// ------ Validator 2: Creative Transformation ------

export function validateCreativeTransformationOutput(
  output: unknown
): SkillValidationResult<CreativeTransformationOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const { beforeDiagnostics, rewrittenVersions } = output as Record<string, unknown>;

  // 校验 beforeDiagnostics
  if (!Array.isArray(beforeDiagnostics)) {
    errors.push("output.beforeDiagnostics must be an array");
  } else {
    // 检查是否包含全部四类 dimension
    const presentDimensions = new Set<string>();
    beforeDiagnostics.forEach((d, i) => {
      if (!isPlainObject(d)) {
        errors.push(`beforeDiagnostics[${i}] must be an object`);
        return;
      }
      const diag = d as Record<string, unknown>;
      if (!isString(diag.dimension) || !(VALID_DIMENSIONS as readonly string[]).includes(diag.dimension)) {
        errors.push(`beforeDiagnostics[${i}].dimension must be one of: ${VALID_DIMENSIONS.join(", ")}`);
      } else {
        presentDimensions.add(diag.dimension);
      }
      if (!isString(diag.status) || !(VALID_STATUSES as readonly string[]).includes(diag.status)) {
        errors.push(`beforeDiagnostics[${i}].status must be one of: ${VALID_STATUSES.join(", ")}`);
      }
      if (!isString(diag.issue)) {
        errors.push(`beforeDiagnostics[${i}].issue must be a string`);
      }
    });

    // 检查四类 dimension 是否全覆盖
    for (const dim of VALID_DIMENSIONS) {
      if (!presentDimensions.has(dim)) {
        errors.push(`beforeDiagnostics missing dimension: ${dim}`);
      }
    }
  }

  // 校验 rewrittenVersions
  if (!Array.isArray(rewrittenVersions)) {
    errors.push("output.rewrittenVersions must be an array");
  } else {
    if (rewrittenVersions.length < 2) {
      errors.push(`output.rewrittenVersions.length must be >= 2, got ${rewrittenVersions.length}`);
    }
    rewrittenVersions.forEach((v, i) => {
      if (!isPlainObject(v)) {
        errors.push(`rewrittenVersions[${i}] must be an object`);
        return;
      }
      const ver = v as Record<string, unknown>;
      if (!isString(ver.id)) errors.push(`rewrittenVersions[${i}].id must be a string`);
      if (!isString(ver.label)) errors.push(`rewrittenVersions[${i}].label must be a string`);
      if (!isString(ver.socialCurrency)) errors.push(`rewrittenVersions[${i}].socialCurrency must be a string`);
      if (!isString(ver.content)) errors.push(`rewrittenVersions[${i}].content must be a string`);
      if (!isString(ver.bestFor)) errors.push(`rewrittenVersions[${i}].bestFor must be a string`);

      if (isString(ver.content)) {
        const content = ver.content.trim();
        const forbiddenPrefixes = [
          isString(ver.socialCurrency) ? ver.socialCurrency : null,
          isString(ver.label) ? ver.label : null,
          "智力优越感",
          "情感共鸣",
          "信息差揭秘型",
          "痛点共鸣型",
          "替人发声",
          "损失规避",
        ].filter((value): value is string => isString(value));
        if (forbiddenPrefixes.some((prefix) => content.startsWith(prefix))) {
          errors.push(
            `rewrittenVersions[${i}].content starts with socialCurrency or label`
          );
        }

        const forbiddenPhrases = [
          "绝对不会",
          "打死都不会",
          "百分百",
          "稳赚",
          "一定有效",
          "中介都不会告诉你",
        ];
        if (forbiddenPhrases.some((phrase) => content.includes(phrase))) {
          errors.push(
            `rewrittenVersions[${i}].content contains over-claim or sensational phrase`
          );
        }
      }

      if (!isPlainObject(ver.whyItWorks)) {
        errors.push(`rewrittenVersions[${i}].whyItWorks must be an object`);
      } else {
        const w = ver.whyItWorks as Record<string, unknown>;
        if (!isString(w.hook)) errors.push(`rewrittenVersions[${i}].whyItWorks.hook must be a string`);
        if (!isString(w.socialCurrency)) errors.push(`rewrittenVersions[${i}].whyItWorks.socialCurrency must be a string`);
        if (!isString(w.oralNaturalness)) errors.push(`rewrittenVersions[${i}].whyItWorks.oralNaturalness must be a string`);
        if (!isString(w.actionability)) errors.push(`rewrittenVersions[${i}].whyItWorks.actionability must be a string`);
      }
    });
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as CreativeTransformationOutput, errors: [] };
}

// ------ Validator 3: Script Blueprint ------

/** 禁止承诺词列表 — 所有 AI 模式产出都应扫描
 * 注意：使用具体复合词而非裸词（"保证涨粉"而非"保证"）
 * 避免误判安全提醒字段中的风险词引用 */
/** Phase 11.8: 新增发布互动/成长反馈专属禁止词 */
const FORBIDDEN_PROMISE_PHRASES = [
  // 注意：不使用裸词（"涨粉"→具体复合词），避免误伤安全提醒字段
  "ROI",
  "百分百",
  "百分之百",
  "100%",
  "保证涨粉",
  "涨粉保证",
  "快速涨粉",
  "一定涨粉",
  "承诺涨粉",
  "保证成功",
  "保证效果",
  "绝对有效",
  "一定成功",
  "稳赚",
  "必然涨",
  "最快",
  "绝对涨",
  "播放量保证",
  "播放量提升",
  "点赞提升",
  "爆款必成",
  "转化率预测",
  "转化率提升",
  "已连接后台",
  "已读取真实数据",
  "根据真实播放量",
];

/**
 * 扫描字符串及字符串数组中是否包含禁止承诺词
 * @returns 匹配到的禁止词列表（去重）
 */
export function containsForbiddenPhrase(fields: (string | string[] | undefined)[]): string[] {
  const matched = new Set<string>();
  for (const field of fields) {
    if (!field) continue;
    if (typeof field === "string") {
      for (const phrase of FORBIDDEN_PROMISE_PHRASES) {
        if (field.includes(phrase)) matched.add(phrase);
      }
    } else if (Array.isArray(field)) {
      for (const item of field) {
        for (const phrase of FORBIDDEN_PROMISE_PHRASES) {
          if (item.includes(phrase)) matched.add(phrase);
        }
      }
    }
  }
  return Array.from(matched);
}

// ------ Validator 4: Profile Refinement ------

export type ProfileRefinementOutput = {
  role: string;
  accountIntro: string;
  targetAudience: string;
  businessGoal: string;
  profileTags: string[];
  contentStrengths: string[];
  missingInfoQuestions: string[];
  riskBoundarySuggestions: string[];
};

export function validateProfileRefinementOutput(
  output: unknown
): SkillValidationResult<ProfileRefinementOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const o = output as Record<string, unknown>;

  // 必填字符串字段
  const stringFields: (keyof ProfileRefinementOutput)[] = [
    "role", "accountIntro", "targetAudience", "businessGoal",
  ];
  for (const field of stringFields) {
    if (!isString(o[field])) {
      errors.push(`output.${field} must be a string`);
    }
  }

  // accountIntro 长度约束（50-120 字推荐，不强制阻断，只提示）
  if (isString(o.accountIntro)) {
    const len = o.accountIntro.trim().length;
    if (len < 20) errors.push(`output.accountIntro is too short (${len} chars, recommend 50-120)`);
    if (len > 250) errors.push(`output.accountIntro is too long (${len} chars, recommend 50-120)`);
  }

  // 字符串数组字段
  const arrayFields: { name: keyof ProfileRefinementOutput; min: number; max: number }[] = [
    { name: "profileTags", min: 3, max: 6 },
    { name: "contentStrengths", min: 3, max: 5 },
    { name: "missingInfoQuestions", min: 0, max: 3 },
    { name: "riskBoundarySuggestions", min: 2, max: 4 },
  ];

  for (const { name, min, max } of arrayFields) {
    if (!isStringArray(o[name])) {
      errors.push(`output.${name} must be a string array`);
    } else {
      const arr = o[name] as string[];
      if (arr.length < min) errors.push(`output.${name}.length must be >= ${min}, got ${arr.length}`);
      if (arr.length > max) errors.push(`output.${name}.length must be <= ${max}, got ${arr.length}`);
    }
  }

  // 扫描所有展示字段中的禁止承诺词
  // 排除 riskBoundarySuggestions — 安全提醒字段允许引用风险词来提供建议
  const forbiddenMatches = containsForbiddenPhrase([
    o.role as string,
    o.accountIntro as string,
    o.targetAudience as string,
    o.businessGoal as string,
    o.profileTags as string[],
    o.contentStrengths as string[],
    o.missingInfoQuestions as string[],
  ]);
  if (forbiddenMatches.length > 0) {
    errors.push(`output contains forbidden promise phrases: ${forbiddenMatches.join(", ")}`);
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as ProfileRefinementOutput, errors: [] };
}

// ------ Validator 5: Positioning Strategy ------

export type PositioningStrategyOutput = {
  professionalTrack: string;
  persona: string;
  differentiation: string;
  contentPillars: {
    name: string;
    ratio: string;
    socialCurrency: string;
    example: string;
  }[];
  primarySocialCurrency: string;
  secondarySocialCurrency: string[];
  recommendedTone: string[];
  positioningRisks: string[];
};

export function validatePositioningStrategyOutput(
  output: unknown
): SkillValidationResult<PositioningStrategyOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const o = output as Record<string, unknown>;

  // 必填字符串字段
  const stringFields: (keyof PositioningStrategyOutput)[] = [
    "professionalTrack", "persona", "differentiation", "primarySocialCurrency",
  ];
  for (const field of stringFields) {
    if (!isString(o[field])) {
      errors.push(`output.${field} must be a string`);
    }
  }

  // contentPillars
  if (!Array.isArray(o.contentPillars)) {
    errors.push("output.contentPillars must be an array");
  } else {
    const pillars = o.contentPillars;
    if (pillars.length < 3) errors.push(`output.contentPillars.length must be >= 3, got ${pillars.length}`);
    if (pillars.length > 5) errors.push(`output.contentPillars.length must be <= 5, got ${pillars.length}`);
    pillars.forEach((p, i) => {
      if (!isPlainObject(p)) {
        errors.push(`contentPillars[${i}] must be an object`);
        return;
      }
      const pillar = p as Record<string, unknown>;
      if (!isString(pillar.name)) errors.push(`contentPillars[${i}].name must be a string`);
      if (!isString(pillar.ratio)) errors.push(`contentPillars[${i}].ratio must be a string`);
      if (!isString(pillar.socialCurrency)) errors.push(`contentPillars[${i}].socialCurrency must be a string`);
      if (!isString(pillar.example)) errors.push(`contentPillars[${i}].example must be a string`);
    });
  }

  // 字符串数组字段
  const arrayFields: { name: keyof PositioningStrategyOutput; min: number; max: number }[] = [
    { name: "secondarySocialCurrency", min: 2, max: 4 },
    { name: "recommendedTone", min: 3, max: 5 },
    { name: "positioningRisks", min: 2, max: 4 },
  ];

  for (const { name, min, max } of arrayFields) {
    if (!isStringArray(o[name])) {
      errors.push(`output.${name} must be a string array`);
    } else {
      const arr = o[name] as string[];
      if (arr.length < min) errors.push(`output.${name}.length must be >= ${min}, got ${arr.length}`);
      if (arr.length > max) errors.push(`output.${name}.length must be <= ${max}, got ${arr.length}`);
    }
  }

  // 扫描所有展示字段中的禁止承诺词
  // 排除 positioningRisks — 安全提醒字段允许引用风险词来提供建议
  const forbiddenMatches = containsForbiddenPhrase([
    o.professionalTrack as string,
    o.persona as string,
    o.differentiation as string,
    o.primarySocialCurrency as string,
    o.secondarySocialCurrency as string[],
    o.recommendedTone as string[],
    // contentPillars 中的字符串同样需要扫描
    ...((o.contentPillars as {name:string;socialCurrency?:string;example?:string}[])?.flatMap((p) => [p.name, p.socialCurrency, p.example]) ?? []),
  ]);
  if (forbiddenMatches.length > 0) {
    errors.push(`output contains forbidden promise phrases: ${forbiddenMatches.join(", ")}`);
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as PositioningStrategyOutput, errors: [] };
}

export function validateScriptBlueprintOutput(
  output: unknown
): SkillValidationResult<ScriptBlueprintOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const { scriptBlueprint } = output as Record<string, unknown>;

  if (!isPlainObject(scriptBlueprint)) {
    errors.push("output.scriptBlueprint must be an object");
    return { valid: false, errors };
  }

  const sb = scriptBlueprint as Record<string, unknown>;

  if (!isString(sb.hook)) {
    errors.push("scriptBlueprint.hook must be a string");
  }

  if (!Array.isArray(sb.points)) {
    errors.push("scriptBlueprint.points must be an array");
  } else {
    if (sb.points.length < 3) {
      errors.push(`scriptBlueprint.points.length must be >= 3, got ${sb.points.length}`);
    }
    sb.points.forEach((p, i) => {
      if (!isPlainObject(p)) {
        errors.push(`scriptBlueprint.points[${i}] must be an object`);
        return;
      }
      const pt = p as Record<string, unknown>;
      if (!isString(pt.keyword)) errors.push(`scriptBlueprint.points[${i}].keyword must be a string`);
      if (!isString(pt.explanation)) errors.push(`scriptBlueprint.points[${i}].explanation must be a string`);
      if (!isString(pt.userPerception)) errors.push(`scriptBlueprint.points[${i}].userPerception must be a string`);
    });
  }

  if (!isString(sb.ending)) {
    errors.push("scriptBlueprint.ending must be a string");
  }

  // suggestedVisual / suggestedCaption 为 optional，string 时可接受
  if (sb.suggestedVisual !== undefined && !isString(sb.suggestedVisual)) {
    errors.push("scriptBlueprint.suggestedVisual must be a string if provided");
  }
  if (sb.suggestedCaption !== undefined && !isString(sb.suggestedCaption)) {
    errors.push("scriptBlueprint.suggestedCaption must be a string if provided");
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as ScriptBlueprintOutput, errors: [] };
}

// ------ Validator 6: Publishing Interaction ------

export type PublishingInteractionOutput = {
  publishWindow: string;
  titleSuggestion: string[];
  privateDomainSuggestion: string;
  seedComment: string;
  interactionPrompt: string;
  highFrequencyQuestions: { question: string; answer: string }[];
  replyTemplates: string[];
  commentAvoidance: string[];
  riskWarnings: string[];
};

export function validatePublishingInteractionOutput(
  output: unknown
): SkillValidationResult<PublishingInteractionOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const o = output as Record<string, unknown>;

  // 字符串字段
  const stringFields: (keyof PublishingInteractionOutput)[] = [
    "publishWindow", "privateDomainSuggestion", "seedComment", "interactionPrompt",
  ];
  for (const field of stringFields) {
    if (!isString(o[field])) {
      errors.push(`output.${field} must be a string`);
    }
  }

  // titleSuggestion: string[] (2-4)
  if (!isStringArray(o.titleSuggestion)) {
    errors.push("output.titleSuggestion must be a string array");
  } else {
    const arr = o.titleSuggestion as string[];
    if (arr.length < 2) errors.push(`output.titleSuggestion.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.titleSuggestion.length must be <= 4, got ${arr.length}`);
  }

  // riskWarnings: string[] (1-3)
  if (!isStringArray(o.riskWarnings)) {
    errors.push("output.riskWarnings must be a string array");
  } else {
    const arr = o.riskWarnings as string[];
    if (arr.length < 1) errors.push(`output.riskWarnings.length must be >= 1, got ${arr.length}`);
    if (arr.length > 3) errors.push(`output.riskWarnings.length must be <= 3, got ${arr.length}`);
  }

  // highFrequencyQuestions
  if (!Array.isArray(o.highFrequencyQuestions)) {
    errors.push("output.highFrequencyQuestions must be an array");
  } else {
    if (o.highFrequencyQuestions.length < 2) errors.push(`output.highFrequencyQuestions.length must be >= 2, got ${o.highFrequencyQuestions.length}`);
    if (o.highFrequencyQuestions.length > 4) errors.push(`output.highFrequencyQuestions.length must be <= 4, got ${o.highFrequencyQuestions.length}`);
    (o.highFrequencyQuestions as unknown[]).forEach((q, i) => {
      if (!isPlainObject(q)) {
        errors.push(`highFrequencyQuestions[${i}] must be an object`);
        return;
      }
      const item = q as Record<string, unknown>;
      if (!isString(item.question)) errors.push(`highFrequencyQuestions[${i}].question must be a string`);
      if (!isString(item.answer)) errors.push(`highFrequencyQuestions[${i}].answer must be a string`);
    });
  }

  // replyTemplates: string[] (2-4)
  if (!isStringArray(o.replyTemplates)) {
    errors.push("output.replyTemplates must be a string array");
  } else {
    const arr = o.replyTemplates as string[];
    if (arr.length < 2) errors.push(`output.replyTemplates.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.replyTemplates.length must be <= 4, got ${arr.length}`);
  }

  // commentAvoidance: string[] (2-4)
  if (!isStringArray(o.commentAvoidance)) {
    errors.push("output.commentAvoidance must be a string array");
  } else {
    const arr = o.commentAvoidance as string[];
    if (arr.length < 2) errors.push(`output.commentAvoidance.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.commentAvoidance.length must be <= 4, got ${arr.length}`);
  }

  // 禁止承诺词扫描（排除 riskWarnings — 安全提醒字段）
  const forbiddenMatches = containsForbiddenPhrase([
    o.publishWindow as string,
    o.privateDomainSuggestion as string,
    o.seedComment as string,
    o.interactionPrompt as string,
    o.titleSuggestion as string[],
    ...((o.replyTemplates as string[]) ?? []),
    ...((o.commentAvoidance as string[]) ?? []),
  ]);
  if (forbiddenMatches.length > 0) {
    errors.push(`output contains forbidden promise phrases: ${forbiddenMatches.join(", ")}`);
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as PublishingInteractionOutput, errors: [] };
}

// ------ Validator 7: Growth Feedback ------

export type GrowthFeedbackOutput = {
  feedbackSummary: string;
  userReactionInsights: string[];
  nextTopicHints: string[];
  contentStyleAdjustments: string[];
  revisionMemorySuggestion: string;
  riskWarnings: string[];
  /** Phase 12A: 成长数据分析报告（嵌套结构） */
  growthDataAnalysis: {
    performanceSummary: string;
    topSignals: string[];
    weakSignals: string[];
    audienceReactionInsights: string[];
    topicOpportunities: string[];
    contentStyleRecommendations: string[];
    nextExperimentSuggestions: string[];
    riskWarnings: string[];
    profileUpdateHints?: string[];
    positioningUpdateHints?: string[];
    topicStrategyHints?: string[];
    rewriteStyleHints?: string[];
  };
};

export function validateGrowthFeedbackOutput(
  output: unknown
): SkillValidationResult<GrowthFeedbackOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const o = output as Record<string, unknown>;

  // 字符串字段
  if (!isString(o.feedbackSummary)) errors.push("output.feedbackSummary must be a string");
  if (!isString(o.revisionMemorySuggestion)) errors.push("output.revisionMemorySuggestion must be a string");

  // userReactionInsights: string[] (2-4)
  if (!isStringArray(o.userReactionInsights)) {
    errors.push("output.userReactionInsights must be a string array");
  } else {
    const arr = o.userReactionInsights as string[];
    if (arr.length < 2) errors.push(`output.userReactionInsights.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.userReactionInsights.length must be <= 4, got ${arr.length}`);
  }

  // nextTopicHints: string[] (2-4)
  if (!isStringArray(o.nextTopicHints)) {
    errors.push("output.nextTopicHints must be a string array");
  } else {
    const arr = o.nextTopicHints as string[];
    if (arr.length < 2) errors.push(`output.nextTopicHints.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.nextTopicHints.length must be <= 4, got ${arr.length}`);
  }

  // contentStyleAdjustments: string[] (2-4)
  if (!isStringArray(o.contentStyleAdjustments)) {
    errors.push("output.contentStyleAdjustments must be a string array");
  } else {
    const arr = o.contentStyleAdjustments as string[];
    if (arr.length < 2) errors.push(`output.contentStyleAdjustments.length must be >= 2, got ${arr.length}`);
    if (arr.length > 4) errors.push(`output.contentStyleAdjustments.length must be <= 4, got ${arr.length}`);
  }

  // riskWarnings: string[] (1-3)
  if (!isStringArray(o.riskWarnings)) {
    errors.push("output.riskWarnings must be a string array");
  } else {
    const arr = o.riskWarnings as string[];
    if (arr.length < 1) errors.push(`output.riskWarnings.length must be >= 1, got ${arr.length}`);
    if (arr.length > 3) errors.push(`output.riskWarnings.length must be <= 3, got ${arr.length}`);
  }

  // Phase 12A: growthDataAnalysis 为必填，不是可选
  if (!isPlainObject(o.growthDataAnalysis)) {
    errors.push("output.growthDataAnalysis must be an object");
  } else {
    const gda = o.growthDataAnalysis as Record<string, unknown>;
    if (!isString(gda.performanceSummary)) errors.push("growthDataAnalysis.performanceSummary must be a string");
    if (!isStringArray(gda.topSignals)) errors.push("growthDataAnalysis.topSignals must be a string array");
    if (!isStringArray(gda.weakSignals)) errors.push("growthDataAnalysis.weakSignals must be a string array");
    if (!isStringArray(gda.audienceReactionInsights)) errors.push("growthDataAnalysis.audienceReactionInsights must be a string array");
    if (!isStringArray(gda.topicOpportunities)) errors.push("growthDataAnalysis.topicOpportunities must be a string array");
    if (!isStringArray(gda.contentStyleRecommendations)) errors.push("growthDataAnalysis.contentStyleRecommendations must be a string array");
    if (!isStringArray(gda.nextExperimentSuggestions)) errors.push("growthDataAnalysis.nextExperimentSuggestions must be a string array");
    if (!isStringArray(gda.riskWarnings)) errors.push("growthDataAnalysis.riskWarnings must be a string array");

    // 可选策略校准字段
    if (gda.profileUpdateHints !== undefined && !isStringArray(gda.profileUpdateHints)) errors.push("growthDataAnalysis.profileUpdateHints must be a string array if present");
    if (gda.positioningUpdateHints !== undefined && !isStringArray(gda.positioningUpdateHints)) errors.push("growthDataAnalysis.positioningUpdateHints must be a string array if present");
    if (gda.topicStrategyHints !== undefined && !isStringArray(gda.topicStrategyHints)) errors.push("growthDataAnalysis.topicStrategyHints must be a string array if present");
    if (gda.rewriteStyleHints !== undefined && !isStringArray(gda.rewriteStyleHints)) errors.push("growthDataAnalysis.rewriteStyleHints must be a string array if present");
  }

  // 禁止承诺词扫描（排除 riskWarnings）
  const forbiddenMatches = containsForbiddenPhrase([
    o.feedbackSummary as string,
    o.revisionMemorySuggestion as string,
    o.userReactionInsights as string[],
    o.nextTopicHints as string[],
    o.contentStyleAdjustments as string[],
  ]);
  // 也扫描 growthDataAnalysis 中的文本字段
  if (o.growthDataAnalysis) {
    const gda = o.growthDataAnalysis as Record<string, unknown>;
    forbiddenMatches.push(...containsForbiddenPhrase([
      gda.performanceSummary as string,
      gda.topSignals as string[],
      gda.weakSignals as string[],
      gda.audienceReactionInsights as string[],
      gda.topicOpportunities as string[],
      gda.contentStyleRecommendations as string[],
      gda.nextExperimentSuggestions as string[],
      gda.profileUpdateHints as string[],
      gda.positioningUpdateHints as string[],
      gda.topicStrategyHints as string[],
      gda.rewriteStyleHints as string[],
    ]));
  }

  if (forbiddenMatches.length > 0) {
    errors.push(`output contains forbidden promise phrases: ${[...new Set(forbiddenMatches)].join(", ")}`);
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as GrowthFeedbackOutput, errors: [] };
}

// ====== Phase 12E: Semantic Guardrail ======

export type SemanticGuardrailReviewItem = {
  originalRiskId: string;
  triggerText: string;
  isRealRisk: boolean;
  riskLevel: "none" | "low" | "medium" | "high";
  riskType:
    | "absolutePromise"
    | "legalOverclaim"
    | "financialPromise"
    | "medicalFitnessPromise"
    | "employmentPromise"
    | "fearMarketing"
    | "professionalTermAllowed"
    | "other";
  reason: string;
  saferAlternative?: string;
};

export type SemanticGuardrailOutput = {
  reviews: SemanticGuardrailReviewItem[];
};

const VALID_RISK_LEVELS = new Set(["none", "low", "medium", "high"]);
const VALID_RISK_TYPES = new Set([
  "absolutePromise",
  "legalOverclaim",
  "financialPromise",
  "medicalFitnessPromise",
  "employmentPromise",
  "fearMarketing",
  "professionalTermAllowed",
  "other",
]);

export function validateSemanticGuardrailOutput(
  output: unknown
): SkillValidationResult<SemanticGuardrailOutput> {
  const errors: string[] = [];

  if (!isPlainObject(output)) {
    errors.push("output must be an object");
    return { valid: false, errors };
  }

  const o = output as Record<string, unknown>;

  if (!Array.isArray(o.reviews)) {
    errors.push("output.reviews must be an array");
    return { valid: false, errors };
  }

  const reviews = o.reviews as unknown[];
  if (reviews.length > 20) {
    errors.push("output.reviews must contain at most 20 items");
  }

  for (let i = 0; i < reviews.length; i++) {
    const r = reviews[i];
    if (!isPlainObject(r)) {
      errors.push(`reviews[${i}] must be an object`);
      continue;
    }

    const prefix = `reviews[${i}]`;
    if (!isString(r.originalRiskId)) errors.push(`${prefix}.originalRiskId must be a string`);
    if (!isString(r.triggerText)) errors.push(`${prefix}.triggerText must be a string`);
    if (typeof r.isRealRisk !== "boolean") errors.push(`${prefix}.isRealRisk must be a boolean`);
    if (!isString(r.riskLevel) || !VALID_RISK_LEVELS.has(r.riskLevel as string))
      errors.push(`${prefix}.riskLevel must be one of: ${[...VALID_RISK_LEVELS].join(", ")}`);
    if (!isString(r.riskType) || !VALID_RISK_TYPES.has(r.riskType as string))
      errors.push(`${prefix}.riskType must be one of: ${[...VALID_RISK_TYPES].join(", ")}`);
    if (!isString(r.reason)) errors.push(`${prefix}.reason must be a string`);
    if (r.saferAlternative !== undefined && !isString(r.saferAlternative))
      errors.push(`${prefix}.saferAlternative must be a string if provided`);

    // 禁止法律结论
    if (isString(r.reason)) {
      const forbiddenTerms = ["合法", "违法", "法律上一", "一定合规", "必定违规", "肯定起诉", "平台审核通过"];
      for (const term of forbiddenTerms) {
        if ((r.reason as string).includes(term)) {
          errors.push(`${prefix}.reason contains forbidden legal conclusion term: "${term}"`);
        }
      }
    }
  }

  if (errors.length > 0) return { valid: false, errors };

  return { valid: true, data: output as SemanticGuardrailOutput, errors: [] };
}
