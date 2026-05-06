/** 归一化内容形式：统一转成 "shortVideo" | "imageText" */
export function normalizeContentFormat(value: unknown): "shortVideo" | "imageText" {
  if (value === "imageText" || value === "article" || value === "textImage") return "imageText";
  if (value === "shortVideo" || value === "video") return "shortVideo";
  if (value === "图文") return "imageText";
  if (value === "短视频") return "shortVideo";
  return "shortVideo";
}

/** 从 moduleInputCache 中解析 script 缓存并提取内容形式 */
export function getScriptCacheFormat(
  cache: Record<string, string> | undefined
): "shortVideo" | "imageText" {
  if (!cache?.script) return "shortVideo";
  try {
    const parsed = JSON.parse(cache.script);
    return normalizeContentFormat(
      parsed?.contentFormat ?? parsed?.["内容形式"]
    );
  } catch {
    return "shortVideo";
  }
}
