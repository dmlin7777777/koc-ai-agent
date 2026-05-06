// ============================================================
// KOC AI Agent — Mock Growth Feedback Data
// 成长反馈模板和归因逻辑示例数据
// ============================================================

import type { AdConversionPotential } from "@/types/koc";

export type GrowthFeedbackCard = {
  demoNotice: string;
  futureMetrics: string[];
  attributionExamples: { pattern: string; diagnosis: string }[];
  nextSuggestion: string;
  adConversionPotential?: AdConversionPotential;
};

/**
 * 按案例 ID 获取成长反馈卡数据。
 * Demo 模式直接返回预设值。
 */
export function getGrowthFeedback(caseId: string): GrowthFeedbackCard {
  return feedbackByCase[caseId] ?? defaultFeedback;
}

/**
 * 通用归因逻辑映射表（按观测指标 → 诊断结论）
 */
export const attributionLogicMap: Record<string, string> = {
  "3秒留存低": "开头钩子不够强烈，前 3 秒未能锁定注意力",
  "3秒留存高": "开头钩子有效，继续保持此类开头模式",
  "完播率低": "中段信息密度过高或节奏偏慢，建议精简到 2-3 个核心要点",
  "完播率高": "内容节奏得当，信息密度合理",
  "点赞率高": "情绪或观点引发认同，可适当强化类似表达",
  "点赞率低": "内容缺乏情绪触发点，建议加入个人观点或真实经历",
  "评论率高": "互动引导做得好，继续在结尾保持具体提问",
  "评论率低": "互动入口太弱或问法太泛，建议改成具体、低门槛的问题",
  "收藏率高": "干货型内容价值感知强，适合建立账号标签沉淀",
  "收藏率低": "内容缺乏可保存的实用信息，建议增加方法论或清单",
  "转发率高": "内容具备社交货币，受众觉得值得分享",
  "转发率低": "缺少让观众想转发的理由，建议注入社交币（替人发声/智力优越感）",
  "收藏高、评论低": "内容有用但互动入口太弱，建议结尾加具体提问",
  "转发高、点赞低": "内容有社交货币但情绪认同不够，建议加入个人真实经历",
};

const defaultFeedback: GrowthFeedbackCard = {
  demoNotice:
    "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
  futureMetrics: [
    "播放量", "3 秒留存", "完播率", "点赞率", "评论率", "收藏率", "转发率",
  ],
  attributionExamples: [
    { pattern: "3 秒留存低", diagnosis: "开头钩子不够强烈" },
    { pattern: "完播率低", diagnosis: "中段信息密度过高" },
    { pattern: "收藏高、评论低", diagnosis: "互动入口太弱" },
    { pattern: "转发高、点赞低", diagnosis: "情绪认同不足" },
  ],
  nextSuggestion:
    "继续使用当前选题方向，尝试在视频开头加入真实客户案例提高代入感。",
};

const feedbackByCase: Record<string, GrowthFeedbackCard> = {
  "real-estate-agent": {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "点赞率", "评论率", "收藏率", "转发率",
    ],
    attributionExamples: [
      { pattern: "3 秒留存低", diagnosis: "开头钩子不够强烈" },
      { pattern: "完播率低", diagnosis: "中段信息密度过高，建议精简到 3 个核心要点" },
      { pattern: "收藏高、评论低", diagnosis: "内容有用但互动入口太弱，建议结尾加具体提问" },
      { pattern: "转发高、点赞低", diagnosis: "内容有社交货币但情绪认同不够，建议加入个人真实经历" },
    ],
    nextSuggestion:
      "继续使用'避坑清单型'选题，但尝试用'真实客户案例'作为开头，提高代入感。下次选题建议：用老客户的真实经历做一期故事型内容。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "信息差内容天然适合引流到私域咨询",
        "房产交易决策周期长，单条视频难以直接转化",
        "建立信任后私信咨询率高",
      ],
      nextAction: "建议连续发布 3-5 条避坑型内容建立信任基础后，再尝试投放",
    },
  },
  "fitness-coach": {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "点赞率", "评论率", "收藏率",
    ],
    attributionExamples: [
      { pattern: "完播率低", diagnosis: "知识点太多，建议每期只讲 1-2 个核心要点" },
      { pattern: "评论率高", diagnosis: "互动引导做得好，继续在结尾保持具体提问" },
      { pattern: "收藏率高", diagnosis: "干货型内容适合建立账号标签沉淀，建议持续输出" },
    ],
    nextSuggestion:
      "你的减脂干货内容收藏率不错，建议下一期做'互动型内容'，在视频中直接带练一个动作，引导跟练打卡。",
    adConversionPotential: {
      label: "high",
      reason: [
        "健身内容天然适合本地同城获客",
        "减脂需求有明确商业转化路径（私教课/训练营）",
        "内容本身展示教练专业度，降低信任门槛",
      ],
      nextAction: "建议优先通过本地同城投放获取初始精准用户",
    },
  },
  "career-planner": {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "收藏率", "评论率", "转化率",
    ],
    attributionExamples: [
      { pattern: "完播率高", diagnosis: "内容节奏好，建议保持'问题→方法→案例'结构" },
      { pattern: "收藏率高", diagnosis: "框架型内容价值高，建议持续产出方法论类内容" },
      { pattern: "评论多但转化低", diagnosis: "需要在内容中更自然地展示服务价值" },
    ],
    nextSuggestion:
      "你的方法论型内容收藏率不错，建议下一期做一个'案例诊断'系列——让用户在评论区描述自己的情况，你选一个有代表性的做深度分析。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "职业咨询服务客单价高但决策周期长",
        "内容能建立信任，但需要多篇内容积累后才易转化",
        "职场赛道私信咨询转化路径清晰",
      ],
      nextAction: "建议持续输出 8-10 条方法论内容后再尝试投放引流",
    },
  },
  "insurance-advisor": {
    demoNotice:
      "当前 Demo 不接入真实视频号数据。所有示例数据为模拟，仅展示成长复盘功能，不代表真实内容表现预测。",
    futureMetrics: [
      "播放量", "3 秒留存", "完播率", "评论率", "收藏率", "私信转化率",
    ],
    attributionExamples: [
      { pattern: "完播率高", diagnosis: "揭秘型内容信息密度设计合理，建议保持" },
      { pattern: "收藏率高", diagnosis: "干货型内容实用价值高，建议持续输出避坑系列" },
      { pattern: "评论多但私信少", diagnosis: "需要在评论互动中更自然地展示服务能力" },
    ],
    nextSuggestion:
      "你的揭秘型内容互动和收藏都不错，建议下一期做'三种预算下的家庭保险方案'——让不同预算的人都能看到适合自己的方案。",
    adConversionPotential: {
      label: "medium",
      reason: [
        "保险决策周期长，单条内容难以直接转化",
        "揭秘型内容能快速建立信任，但信任到咨询需要积累",
        "家庭保险客单价高，转化路径为内容→信任→私信咨询",
      ],
      nextAction: "建议持续输出 5-8 条避坑型内容建立专业信任后再开始转化",
    },
  },
};
