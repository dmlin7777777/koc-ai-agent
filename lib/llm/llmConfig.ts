// ============================================================
// LLM Provider Config — localStorage 配置管理
// SSR 安全：所有访问 window 前判断 typeof window !== "undefined"
// 不硬编码 API Key，不提交真实密钥
// ============================================================

/** LLM Provider 配置 */
export type LLMProviderConfig = {
  providerName: string;
  baseUrl: string;
  apiKey: string;
  modelName: string;
  temperature: number;
};

const LLM_CONFIG_STORAGE_KEY = "koc-agent-llm-config";

/**
 * 从 localStorage 读取 LLM 配置。
 * SSR 环境下返回 null。
 * JSON parse 失败时返回 null 而非 throw。
 */
export function getStoredLLMConfig(): LLMProviderConfig | null {
  if (typeof window === "undefined") return null;

  try {
    const raw = localStorage.getItem(LLM_CONFIG_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<LLMProviderConfig>;

    // 验证必要字段
    if (!parsed.baseUrl || !parsed.apiKey || !parsed.modelName) {
      return null;
    }

    return {
      providerName: parsed.providerName || "OpenAI Compatible",
      baseUrl: parsed.baseUrl,
      apiKey: parsed.apiKey,
      modelName: parsed.modelName,
      temperature:
        typeof parsed.temperature === "number" ? parsed.temperature : 0.6,
    };
  } catch {
    // JSON parse error → 返回 null
    return null;
  }
}

/**
 * 保存 LLM 配置到 localStorage。
 * 空 apiKey 不保存。
 */
export function saveLLMConfig(config: LLMProviderConfig): void {
  if (typeof window === "undefined") return;
  if (!config.apiKey || config.apiKey.trim() === "") return;

  try {
    localStorage.setItem(LLM_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // localStorage 满或不可写 → 静默失败
  }
}

/**
 * 清除 localStorage 中的 LLM 配置。
 */
export function clearLLMConfig(): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem(LLM_CONFIG_STORAGE_KEY);
  } catch {
    // 静默失败
  }
}

/**
 * 检查 localStorage 中是否存在有效的 LLM 配置。
 * 至少检查 baseUrl、apiKey、modelName 是否存在。
 */
export function hasLLMConfig(): boolean {
  const config = getStoredLLMConfig();
  return config !== null;
}
