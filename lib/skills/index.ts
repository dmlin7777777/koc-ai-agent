// ============================================================
// Skill Pipeline — 汇总导出
// 供 Agent Workflow 和业务模块使用
// ============================================================

// --- 类型 ---
export type {
  SkillName,
  SkillValidationResult,
  SkillDefinition,
  RunSkillArgs,
} from "./types";

// --- Validator 输出类型 ---
export type {
  TopicRecommendationOutput,
  CreativeTransformationOutput,
  ScriptBlueprintOutput,
  ProfileRefinementOutput,
  PositioningStrategyOutput,
  PublishingInteractionOutput,
  GrowthFeedbackOutput,
  SemanticGuardrailOutput,
} from "./validators";

// --- Validator 函数 ---
export {
  validateTopicRecommendationOutput,
  validateCreativeTransformationOutput,
  validateScriptBlueprintOutput,
  validateProfileRefinementOutput,
  validatePositioningStrategyOutput,
  validatePublishingInteractionOutput,
  validateGrowthFeedbackOutput,
  validateSemanticGuardrailOutput,
  containsForbiddenPhrase,
} from "./validators";

// --- Skill Runner ---
export { runSkill } from "./skillRunner";

// --- Skill 定义 ---
export { topicRecommendationSkill } from "./topicRecommendationSkill";
export type { TopicRecommendationInput } from "./topicRecommendationSkill";

export { creativeTransformationSkill } from "./creativeTransformationSkill";
export type { CreativeTransformationInput } from "./creativeTransformationSkill";

export { scriptBlueprintSkill } from "./scriptBlueprintSkill";
export type { ScriptBlueprintInput } from "./scriptBlueprintSkill";

export { profileRefinementSkill } from "./profileRefinementSkill";
export type { ProfileRefinementInput } from "./profileRefinementSkill";

export { positioningStrategySkill } from "./positioningStrategySkill";
export type { PositioningStrategyInput } from "./positioningStrategySkill";

export { publishingInteractionSkill } from "./publishingInteractionSkill";
export type { PublishingInteractionInput } from "./publishingInteractionSkill";

export { growthFeedbackSkill } from "./growthFeedbackSkill";
export type { GrowthFeedbackInput } from "./growthFeedbackSkill";

export { semanticGuardrailSkill } from "./semanticGuardrailSkill";
export type { SemanticGuardrailInput } from "./semanticGuardrailSkill";
