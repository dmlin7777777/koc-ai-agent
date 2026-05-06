// ============================================================
// KOC AI Agent — Mock Topic Suggestion Data
// 选题建议模板，用于 Step 3 的备用选题推荐
// ============================================================

import type { ContentPillar } from "@/types/koc";

export type TopicSuggestion = {
  id: string;
  title: string;
  type: string;
  reason: string;
  socialCurrency: string[];
  goal: string;
};

/**
 * 基于内容方向生成 3 个推荐选题。
 * Demo 模式直接返回预设值；生产模式由 LLM 动态生成。
 */
export function getTopicSuggestionsForCase(
  pillars: ContentPillar[],
  industry: string
): TopicSuggestion[] {
  // Demo 模式：按行业返回预设选题
  const byIndustry: Record<string, TopicSuggestion[]> = {
    "real-estate-agent": [
      {
        id: "re-topic-a",
        title: "买二手房，合同里这四个字一定要看清",
        type: "避坑型",
        reason: "最稳健选题，人人都会遇到合同问题，信息差大，收藏率预期高",
        socialCurrency: ["替人发声"],
        goal: "建立专业信任，引导私信咨询",
      },
      {
        id: "re-topic-b",
        title: "看房时中介不会带你去的 3 个地方",
        type: "揭秘型",
        reason: "信息差大，好奇心驱动完播，容易引发评论互动",
        socialCurrency: ["智力优越感"],
        goal: "提升完播率和互动率",
      },
      {
        id: "re-topic-c",
        title: "我帮一个客户省了 30 万，方法其实很简单",
        type: "故事型",
        reason: "真实案例最能打动人，客户故事有代入感和转发动力",
        socialCurrency: ["替人发声"],
        goal: "引导转发和私域咨询",
      },
    ],
    "fitness-coach": [
      {
        id: "fit-topic-a",
        title: "每天 10 分钟，3 个动作改善圆肩驼背",
        type: "干货型",
        reason: "体态问题是上班族高频痛点，标题直接说时间+效果，完播率高",
        socialCurrency: ["智力优越感"],
        goal: "展示专业能力，吸引同城健身咨询",
      },
      {
        id: "fit-topic-b",
        title: "你练了 3 个月的卷腹可能一直是错的",
        type: "揭秘型",
        reason: "颠覆认知的内容天然有传播力，容易引发评论讨论",
        socialCurrency: ["智力优越感"],
        goal: "提升互动率和收藏率",
      },
      {
        id: "fit-topic-c",
        title: "我的学员从 140 斤到 110 斤，她只改了早餐",
        type: "故事型",
        reason: "真实案例最有说服力，展示教练能力的同时给人希望",
        socialCurrency: ["替人发声"],
        goal: "引导私信咨询课程",
      },
    ],
    "career-planner": [
      {
        id: "cr-topic-a",
        title: "想转行又怕失败？先做这 3 步评估再决定",
        type: "决策框架型",
        reason: "转行焦虑是职场人高频痛点，框架型内容收藏率高",
        socialCurrency: ["智力优越感"],
        goal: "展示专业方法论，吸引咨询转化",
      },
      {
        id: "cr-topic-b",
        title: "你工作 3 年还没晋升，可能不是能力问题",
        type: "认知升级型",
        reason: "颠覆认知的观点容易触发讨论和转发",
        socialCurrency: ["展示品味"],
        goal: "提升互动率和品牌认知度",
      },
      {
        id: "cr-topic-c",
        title: "她 28 岁从会计转行产品经理，只用了 3 个月",
        type: "故事型",
        reason: "真实案例最有说服力，给正在犹豫的人信心",
        socialCurrency: ["替人发声"],
        goal: "引导私信咨询",
      },
    ],
    "insurance-advisor": [
      {
        id: "ins-topic-a",
        title: "保险业务员不会主动告诉你的四件事",
        type: "揭秘型",
        reason: "信息差大，人人都有被保险推销的经历，共鸣度极高",
        socialCurrency: ["替人发声", "智力优越感"],
        goal: "建立信任感，让观众觉得你是'自己人'",
      },
      {
        id: "ins-topic-b",
        title: "一家三口保险这样配，每年省 5000",
        type: "方案型",
        reason: "家庭保险配置是高频搜索需求，实用性决定了收藏率",
        socialCurrency: ["智力优越感"],
        goal: "展示专业方案能力，引导私信咨询",
      },
      {
        id: "ins-topic-c",
        title: "我帮客户理赔了 80 万，但保险公司一开始说拒赔",
        type: "故事型",
        reason: "真实理赔故事最有说服力，展示经纪人的核心价值",
        socialCurrency: ["替人发声"],
        goal: "建立'关键时刻靠得住'的认知",
      },
    ],
  };

  return byIndustry[industry] ?? [];
}
