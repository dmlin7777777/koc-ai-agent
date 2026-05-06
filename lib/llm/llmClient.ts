// ============================================================
// LLM Client — OpenAI-compatible API 调用封装
// 从 localStorage 读取配置，不支持 VITE_LLM_* 环境变量
// 不硬编码 API Key，捕获所有异常不 throw
// ============================================================

import { getStoredLLMConfig, type LLMProviderConfig } from "./llmConfig";
import { safeParseJson } from "./parseJson";

/** LLM 请求参数 */
export type LLMRequest = {
  moduleName: string;
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  /** 覆盖存储在 localStorage 的配置，用于 Test Connection 等场景 */
  configOverride?: LLMProviderConfig;
};

/** LLM 响应结果 */
export type LLMResponse<T = unknown> = {
  ok: boolean;
  data?: T;
  rawText?: string;
  error?: string;
};

/**
 * 调用 OpenAI-compatible LLM API。
 *
 * 从 localStorage 读取配置，无配置时返回 LLM not configured 错误。
 * 使用 safeParseJson 解析响应 JSON，失败时返回 rawText + 错误说明。
 * 不 throw，由 ok: false 覆盖所有异常情况。
 *
 * @typeParam T 期望的 JSON 结构类型
 * @param request LLM 调用请求
 * @returns LLMResponse 含 data/rawText/error
 */
export async function callLLM<T = unknown>(
  request: LLMRequest
): Promise<LLMResponse<T>> {
  // 1. 读取配置（支持外部覆盖，用于 Test Connection）
  const config = request.configOverride ?? getStoredLLMConfig();
  if (!config) {
    return { ok: false, error: "LLM provider is not configured." };
  }

  // 2. 构造请求
  const baseUrl = config.baseUrl.replace(/\/$/, "");
  const url = `${baseUrl}/chat/completions`;

  const body = JSON.stringify({
    model: config.modelName,
    temperature: request.temperature ?? config.temperature ?? 0.6,
    messages: [
      { role: "system", content: request.systemPrompt },
      { role: "user", content: request.userPrompt },
    ],
  });

  // 3. 发送请求
  let response: Response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${config.apiKey}`,
      },
      body,
    });
  } catch (err) {
    return {
      ok: false,
      error: `Network error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  // 4. 检查 HTTP 状态
  if (!response.ok) {
    let errorBody = "";
    try {
      errorBody = await response.text();
    } catch {
      errorBody = "(unable to read error body)";
    }
    return {
      ok: false,
      error: `LLM API returned ${response.status}: ${errorBody.slice(0, 500)}`,
    };
  }

  // 5. 读取响应正文
  let responseBody: unknown;
  try {
    responseBody = await response.json();
  } catch (err) {
    return {
      ok: false,
      error: `Failed to parse LLM response JSON: ${err instanceof Error ? err.message : String(err)}`,
    };
  }

  // 6. 提取 message content
  const choice = (responseBody as Record<string, unknown>)?.choices as
    | Array<Record<string, unknown>>
    | undefined;
  const rawText = (choice?.[0]?.message as Record<string, unknown> | undefined)
    ?.content as string | undefined;

  if (!rawText) {
    return {
      ok: false,
      rawText: undefined,
      error: "LLM response is missing choices[0].message.content.",
    };
  }

  // 7. 安全解析 JSON
  const data = safeParseJson<T>(rawText);
  if (data === null) {
    return {
      ok: false,
      rawText,
      error: "Failed to parse LLM JSON response.",
    };
  }

  return { ok: true, data, rawText };
}
