// ============================================================
// Skill Runner — AI Mode 结构化工件生成管线
// 调用 callLLM → validate → (repair once) → fallback
// demo / semiLive: 直接 fallback，不调用 LLM
// ============================================================

import { callLLM } from "@/lib/llm/llmClient";
import type { SkillDefinition, RunSkillArgs } from "./types";

/**
 * 执行 Skill，返回结构化工件。
 *
 * 行为：
 * - demo / semiLive → 直接 skill.fallback()，不调 LLM
 * - ai → callLLM → validate → 失败则 repair 一次 → 仍失败则 fallback
 * - 绝不 throw，所有失败路径都走 fallback
 */
export async function runSkill<TInput, TOutput>(
  args: RunSkillArgs<TInput, TOutput>
): Promise<TOutput> {
  const { skill, input, revisionInstruction, fallback } = args;
  const fallbackOutput = fallback ?? ((inp?: TInput) => skill.fallback(inp));

  // 始终尝试 LLM，失败时降级到 fallback
  const systemPrompt = skill.systemPrompt;
  const userPrompt = skill.buildUserPrompt(input, revisionInstruction);

  // 第一次调用
  const result = await callLLM<TOutput>({
    moduleName: skill.name,
    systemPrompt,
    userPrompt,
    temperature: skill.temperature,
  });

  if (result.ok && result.data !== undefined) {
    const validation = skill.validate(result.data);
    if (validation.valid && validation.data !== undefined) {
      return validation.data;
    }

    // validate 失败 → repair 一次
    console.warn(
      `[SkillRunner] ${skill.name} validation failed (will repair once):`,
      validation.errors
    );

    const repairResult = await attemptRepair(
      skill,
      userPrompt,
      validation.errors,
      fallbackOutput,
      input
    );
    return repairResult;
  }

  // callLLM 失败
  console.warn(
    `[SkillRunner] ${skill.name} LLM call failed:`,
    result.error
  );
  return fallbackOutput(input);
}

/**
 * 单次 repair：追加校验错误信息，重新调用 LLM。
 * 仍失败则返回 fallback。
 */
async function attemptRepair<TInput, TOutput>(
  skill: SkillDefinition<TInput, TOutput>,
  originalUserPrompt: string,
  validationErrors: string[],
  fallback: (input?: TInput) => TOutput,
  input: TInput
): Promise<TOutput> {
  // 使用第一次 LLM 调用的实际校验错误信息
  const errorMessages = validationErrors.join("; ");

  const repairUserPrompt = `${originalUserPrompt}\n\nThe previous output failed validation with these errors: ${errorMessages}. Please return valid JSON only matching the required schema.`;

  const repairResult = await callLLM<TOutput>({
    moduleName: `${skill.name}-repair`,
    systemPrompt: skill.systemPrompt,
    userPrompt: repairUserPrompt,
    temperature: skill.temperature,
  });

  if (repairResult.ok && repairResult.data !== undefined) {
    const validation = skill.validate(repairResult.data);
    if (validation.valid && validation.data !== undefined) {
      return validation.data;
    }
    console.warn(
      `[SkillRunner] ${skill.name} repair also failed validation:`,
      validation.errors
    );
  } else {
    console.warn(
      `[SkillRunner] ${skill.name} repair LLM call failed:`,
      repairResult.error
    );
  }

  return fallback(input);
}
