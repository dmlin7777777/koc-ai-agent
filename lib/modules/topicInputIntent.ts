// ============================================================
// Step 3 输入密度检测 — detectTopicInputIntent
// 根据 inputSource 和文本内容判断选题推荐模式
// ============================================================

/** 输入来源 */
export type TopicInputSource =
  | "userInput"
  | "revision"
  | "positioning"
  | "memory"
  | "empty";

/** 输入密度 */
export type TopicInputDensity = "vague" | "concrete";

/** 推荐模式 */
export type TopicRecommendMode =
  | "recommendTopics"
  | "decomposeAngles";

export type TopicInputIntent = {
  source: TopicInputSource;
  density: TopicInputDensity;
  mode: TopicRecommendMode;
  label: string;
};

/**
 * 判断输入是否为具体内容（标题/完整想法）。
 */
function isConcreteInput(text: string): boolean {
  const t = text.trim();
  if (!t) return false;

  // 长度阈值：超过 12 个中文字符视为具体
  const chineseChars = (t.match(/[\u4e00-\u9fff]/g) ?? []).length;
  if (chineseChars > 12) return true;

  // 包含明确动词 + 对象
  if (/(看清|别踩|不要|一定要|必须|肯定|绝对|最好|建议|推荐|注意|避免|防止)/.test(t)) return true;

  // 包含因果/条件
  if (/(因为|所以|如果|就|才|否则|不然)/.test(t)) return true;

  // 包含完整标题式表达（有主语+谓语）
  if (chineseChars >= 8 && /[，。！？、]/.test(t)) return true;

  return false;
}

/**
 * 检测 Step 3 输入意图。
 *
 * @param inputText 用户可见的输入文本
 * @param userEdited 用户是否已编辑过输入（覆盖 Demo 预设）
 * @param isRevision 是否来自 Revision Box 提交
 * @param revisionInstruction 如果是 revision，传入合成指令
 */
export function detectTopicInputIntent(
  inputText: string,
  userEdited: boolean,
  isRevision: boolean = false,
  revisionInstruction?: string
): TopicInputIntent {
  // A. Revision 来源
  if (isRevision) {
    const concrete = revisionInstruction
      ? isConcreteInput(revisionInstruction)
      : false;
    return {
      source: "revision",
      density: concrete ? "concrete" : "vague",
      mode: concrete ? "decomposeAngles" : "recommendTopics",
      label: "当前调整",
    };
  }

  // B. Demo 预设（未被编辑）
  if (!userEdited && !inputText) {
    return {
      source: "empty",
      density: "vague",
      mode: "recommendTopics",
      label: "当前方向",
    };
  }

  if (!userEdited) {
    return {
      source: "positioning",
      density: "concrete",
      mode: "recommendTopics",
      label: "当前示例",
    };
  }

  // C. 用户主动输入
  const concrete = isConcreteInput(inputText);
  return {
    source: "userInput",
    density: concrete ? "concrete" : "vague",
    mode: concrete ? "decomposeAngles" : "recommendTopics",
    label: concrete ? "当前想法" : "当前方向",
  };
}
