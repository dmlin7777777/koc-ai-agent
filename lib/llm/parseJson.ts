// ============================================================
// 安全 JSON 解析工具
// 能处理：纯 JSON、```json ... ``` 包裹、前后多余空白
// 解析失败返回 null，不 throw，不使用 eval
// ============================================================

/**
 * 从 LLM 返回的文本中安全提取并解析 JSON。
 *
 * 处理以下格式：
 * - 纯 JSON 字符串：`{"key": "value"}`
 * - Markdown 代码块：`\`\`\`json\n{"key": "value"}\n\`\`\``
 * - 前后有多余空白/换行的情况
 *
 * @typeParam T 期望的 JSON 结构类型
 * @param rawText LLM 返回的原始文本
 * @returns 解析成功返回 T，失败返回 null
 */
export function safeParseJson<T>(rawText: string): T | null {
  if (!rawText || typeof rawText !== "string") return null;

  let cleaned = rawText.trim();

  // 移除 ```json ... ``` 包裹
  const jsonBlockRegex = /^```(?:json)?\s*\n?([\s\S]*?)\n?```$/;
  const match = cleaned.match(jsonBlockRegex);
  if (match) {
    cleaned = match[1].trim();
  }

  // 如果移除代码块后是空字符串
  if (!cleaned) return null;

  try {
    return JSON.parse(cleaned) as T;
  } catch {
    // 尝试进一步清理：移除 BOM 头、不可见控制字符
    try {
      const sanitized = cleaned.replace(/[\u0000-\u001F]+/g, " ").trim();
      return JSON.parse(sanitized) as T;
    } catch {
      return null;
    }
  }
}
