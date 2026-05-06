/**
 * 模块编辑输入缓存 — Phase 11.6
 *
 * 使用 KOCContext.moduleInputCache（独立字段）存储各模块
 * UserInputPanel 编辑数据，不再污染 revisionMemory.summary。
 *
 * 格式：moduleInputCache 是一个 Record<ModulePrefix, string>，
 * 每个 key 存储对应模块的 JSON 序列化数据。
 */

export type ModulePrefix = "script" | "publish" | "feedback";

/** 从 moduleInputCache 中解析指定前缀的模块输入数据 */
export function parseModuleInput<T>(
  cache: Record<string, string> | undefined,
  prefix: string
): T | null {
  if (!cache) return null;
  try {
    const raw = cache[prefix];
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

/** 从旧的 revisionMemory.summary 中迁移数据到 moduleInputCache，删除旧格式 */
export function stripModuleInput(
  summary: string,
  _prefix: string
): string {
  // 不再编码到 summary 中，直接返回原 summary 即可
  // 旧格式 __prefix__::JSON 如果存在，会被后续策略记忆替换自然覆盖
  return summary.replace(/__\w+__::\{[^}]*\}/g, "").trim();
}
