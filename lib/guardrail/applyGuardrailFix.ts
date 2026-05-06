import type { KOCContext, RiskFlag } from "@/types/koc";

/* ===== applyGuardrailFix — 深拷贝 + 路径导航 + replaceAll + flag 移除 ===== */

/**
 * 根据 RiskFlag.path 导航到目标字段，执行 triggerText → suggestion 替换，
 * 并从 context.guardrail.riskFlags 中移除已应用的 flag。
 *
 * - 深拷贝：JSON.parse(JSON.stringify(...))
 * - 路径导航：支持点号 `.` 和方括号 `[N]` 表示法
 * - 不抛异常：返回 `{success, context}` 或 `{success: false, error}`
 */
export function applyGuardrailFix(
  context: KOCContext,
  flag: RiskFlag
): { success: true; context: KOCContext } | { success: false; error: string } {
  try {
    // 1. 深拷贝
    const cloned: KOCContext = JSON.parse(JSON.stringify(context));

    // 2. 解析 path — 例如 "generatedContent.rewrittenVersions.0.content"
    const segments = parsePath(flag.path);
    if (segments.length === 0) {
      return { success: false, error: `empty path: "${flag.path}"` };
    }

    // 3. 导航到目标字符串
    let current: unknown = cloned;
    for (let i = 0; i < segments.length - 1; i++) {
      const seg = segments[i];
      if (current == null || typeof current !== "object") {
        return {
          success: false,
          error: `cannot navigate past "${seg}" at segment ${i} of "${flag.path}"`,
        };
      }
      current = (current as Record<string, unknown>)[seg];
    }
    const lastKey = segments[segments.length - 1];
    if (current == null || typeof current !== "object") {
      return {
        success: false,
        error: `target parent is null/not-object at "${flag.path}"`,
      };
    }
    const targetObj = current as Record<string, unknown>;
    const originalValue = targetObj[lastKey];
    if (typeof originalValue !== "string") {
      return {
        success: false,
        error: `field "${flag.path}" is not a string (got ${typeof originalValue})`,
      };
    }

    // 4. 执行 replaceAll
    targetObj[lastKey] = originalValue.replaceAll(flag.triggerText, flag.suggestion);

    // 5. 从 guardrail.riskFlags 中移除已应用的 flag
    if (cloned.guardrail?.riskFlags) {
      cloned.guardrail.riskFlags = cloned.guardrail.riskFlags.filter(
        (f) => f.id !== flag.id
      );
    }

    return { success: true, context: cloned };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, error: `applyGuardrailFix exception: ${message}` };
  }
}

/**
 * 解析点号 + 方括号路径。
 * "generatedContent.rewrittenVersions.0.content" → ["generatedContent","rewrittenVersions","0","content"]
 * "data.items[0].name" → ["data","items","0","name"]
 */
function parsePath(path: string): string[] {
  // 先按方括号拆分：将 "data.items[0].name" 转换为 "data.items.0.name"
  const normalized = path.replace(/\[(\d+)\]/g, ".$1");
  return normalized.split(".").filter(Boolean);
}
