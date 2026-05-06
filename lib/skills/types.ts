// ============================================================
// Skill Pipeline — 核心类型定义
// SkillDefinition 泛型约束：输入 → AI Prompt → 校验 → Fallback
// ============================================================

import type { RunMode } from "@/types/koc";

/** Phase 11.8: 扩展为 7 个 AI Mode Skill */
export type SkillName =
  | "topicRecommendation"
  | "creativeTransformation"
  | "scriptBlueprint"
  | "profileRefinement"
  | "positioningStrategy"
  | "publishingInteraction"
  | "growthFeedback"
  | "semanticGuardrail";

/** Schema 校验结果 */
export type SkillValidationResult<T> = {
  valid: boolean;
  data?: T;
  errors: string[];
};

/** Skill 定义 — 描述一个 AI 生成管线的全部要素 */
export type SkillDefinition<TInput, TOutput> = {
  name: SkillName;
  /** 固定 system prompt，描述角色和能力边界 */
  systemPrompt: string;
  /** 根据输入动态构造 user prompt，可选 revisionInstruction */
  buildUserPrompt: (input: TInput, revisionInstruction?: string) => string;
  /** 输出校验函数，确保符合固定 JSON Schema */
  validate: (output: unknown) => SkillValidationResult<TOutput>;
  /** 降级保底输出（LLM 调用失败时使用）。可选接收 input，用于根据 contentFormat 分流。 */
  fallback: (input?: TInput) => TOutput;
  /** 可选：LLM temperature 覆盖 */
  temperature?: number;
};

/** runSkill 参数 */
export type RunSkillArgs<TInput, TOutput> = {
  mode: RunMode;
  skill: SkillDefinition<TInput, TOutput>;
  input: TInput;
  revisionInstruction?: string;
  fallback?: (input?: TInput) => TOutput;
};
