// ============================================================
// Guided Revision Options — 分模块的引导式修改选项
// Phase 12F: 用户无需自己写 prompt，选方向 + 自由补充即可
// ============================================================

import type { GuidedRevisionOption } from "@/types/koc";

export const TOPIC_GUIDED_OPTIONS: GuidedRevisionOption[] = [
  {
    id: "topic-practical",
    title: "更实用",
    description:
      "让选题更像清单、步骤、自查表，适合用户收藏和照着做。",
    effectTag: "收藏+",
    instructionHint:
      "请生成更实用、更可执行的选题，优先使用清单、自查、步骤型表达。",
  },
  {
    id: "topic-bold",
    title: "更敢说",
    description:
      "围绕行业误区、潜规则或用户不敢问的问题，增强评论讨论。",
    effectTag: "互动+",
    instructionHint:
      "请生成更有讨论度的选题，围绕行业误区、用户分歧或常见困惑展开，但避免夸张和恐吓表达。",
  },
  {
    id: "topic-personal",
    title: "更像我",
    description: "减少冷冰冰的知识感，加入个人经验和真实立场。",
    effectTag: "人设+",
    instructionHint:
      "请生成更能体现账号人设和个人经验的选题，增强真实感和信任感。",
  },
  {
    id: "topic-dm",
    title: "更适合私信",
    description:
      "聚焦需要个性化判断的问题，自然引导用户进一步咨询。",
    effectTag: "私信+",
    instructionHint:
      "请生成更适合引导私信咨询的选题，聚焦用户需要具体判断的问题。",
  },
  {
    id: "topic-trust",
    title: "更少销售感",
    description:
      "降低中介感、推销感，更像站在用户这边提醒。",
    effectTag: "信任+",
    instructionHint:
      "请降低销售感，使用更像朋友提醒和站在用户一边的表达。",
  },
  {
    id: "topic-new-angle",
    title: "完全换角度",
    description: "当前方向都不满意，换一组差异明显的新角度。",
    effectTag: "换方向",
    instructionHint:
      "请不要沿用当前选题角度，重新生成一组差异明显的新选题。",
  },
];

export const CREATIVE_GUIDED_OPTIONS: GuidedRevisionOption[] = [
  {
    id: "creative-conversational",
    title: "话家常",
    description: "减少专业腔和中介味，让表达更像朋友聊天。",
    effectTag: "亲近+",
    instructionHint:
      "请把语气改得更像朋友提醒，减少销售感、说教感和专业腔。",
  },
  {
    id: "creative-dense",
    title: "讲干货",
    description: "删掉铺垫，快速给出 3 个关键点。",
    effectTag: "信息密度+",
    instructionHint:
      "请压缩废话，保留最有用的 3 个关键点，让内容更高密度、更可执行。",
  },
  {
    id: "creative-hook",
    title: "设悬念",
    description: "把结果或冲突放到前面，提高前 3 秒吸引力。",
    effectTag: "完播+",
    instructionHint:
      "请强化开头钩子，优先使用结果先说、反常识或具体冲突吸引用户继续看。",
  },
  {
    id: "creative-plain",
    title: "降门槛",
    description: "把复杂术语翻译成普通用户能听懂的话。",
    effectTag: "易懂+",
    instructionHint:
      "请减少专业术语，把复杂概念翻译成普通用户能理解的表达。",
  },
  {
    id: "creative-case",
    title: "加真实案例",
    description: "用具体客户场景增强代入感和信任。",
    effectTag: "信任+",
    instructionHint:
      "请加入真实案例感，用具体人物、预算、场景或决策过程展开。",
  },
  {
    id: "creative-engage",
    title: "互动更强",
    description: "让结尾更容易引发评论、收藏或私信。",
    effectTag: "互动+",
    instructionHint:
      "请增强结尾互动引导，但不要硬推销，不要承诺结果。",
  },
];

export const SCRIPT_GUIDED_OPTIONS: GuidedRevisionOption[] = [
  {
    id: "script-solo",
    title: "一个人也能拍",
    description: "减少复杂镜头和转场，更适合普通 KOC 独自拍摄。",
    effectTag: "低成本",
    instructionHint:
      "请简化拍摄动作和画面建议，减少复杂转场和多人配合，让一个人也能完成拍摄。",
  },
  {
    id: "script-fast",
    title: "节奏快一点",
    description: "缩短停顿，提高短视频完播感。",
    effectTag: "完播+",
    instructionHint:
      "请加快口播节奏，减少冗余解释，控制每段信息更短更紧凑。",
  },
  {
    id: "script-visual",
    title: "画面感更强",
    description: "增加具体场景、道具和镜头提示。",
    effectTag: "视觉+",
    instructionHint:
      "请增加具体拍摄画面、环境、道具和镜头建议，让脚本更有画面感。",
  },
  {
    id: "script-emotion",
    title: "情绪更突出",
    description:
      "提示哪里要更坚定、哪里要更轻松、哪里要制造共鸣。",
    effectTag: "共鸣+",
    instructionHint:
      "请增强情绪表达，标注哪些地方应该更严肃、亲切、惊讶或共情。",
  },
  {
    id: "script-oral",
    title: "更口语化",
    description: "让口播更像自然说话。",
    effectTag: "自然+",
    instructionHint:
      "请把脚本改得更口语、更自然，减少书面表达和长句。",
  },
  {
    id: "script-cta",
    title: "CTA 更自然",
    description: "减少硬推销，让评论或私信引导更顺。",
    effectTag: "转化+",
    instructionHint:
      "请让结尾 CTA 更自然，避免硬推销，用问题或提醒引导评论和私信。",
  },
];

/** 按 targetModule 获取引导选项 */
export function getGuidedOptions(
  targetModule: "topicRecommendation" | "creativeTransformation" | "scriptBlueprint"
): GuidedRevisionOption[] {
  switch (targetModule) {
    case "topicRecommendation":
      return TOPIC_GUIDED_OPTIONS;
    case "creativeTransformation":
      return CREATIVE_GUIDED_OPTIONS;
    case "scriptBlueprint":
      return SCRIPT_GUIDED_OPTIONS;
  }
}
