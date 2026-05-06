// ============================================================
// KOC AI Agent — Mock Industry Data
// 行业元数据，用于 Step 1 的行业选择下拉
// ============================================================

export type IndustryConfig = {
  id: string;
  name: string;
  description: string;
  /** 该行业默认的社交币倾向 */
  defaultSocialCurrencies: string[];
  /** 账号简介 placeholder */
  profilePlaceholder: string;
  /** 内容合规红线 */
  complianceRules: string[];
};

export const mockIndustries: IndustryConfig[] = [
  {
    id: "real-estate",
    name: "房产中介",
    description: "二手房交易、租房市场分析、买房避坑指南",
    defaultSocialCurrencies: ["替人发声", "智力优越感"],
    profilePlaceholder:
      "例：我在深圳做了 6 年二手房，主要帮首套房客户买到合适的房子……",
    complianceRules: [
      "不能承诺房价走势",
      "不能虚假宣传房屋信息",
      "不能制造购房焦虑",
      "涉及交易案例需脱敏处理",
    ],
  },
  {
    id: "fitness",
    name: "健身教练",
    description: "减脂塑形、体态矫正、健身科普",
    defaultSocialCurrencies: ["智力优越感", "替人发声"],
    profilePlaceholder:
      "例：我在上海做了 5 年私教，带过 300+ 学员，专注减脂塑形和体态调整……",
    complianceRules: [
      "不能使用'100%''绝对'等绝对化承诺",
      "不能提供医疗诊断建议",
      "不能贬低其他训练方式",
      "涉及效果展示需说明'个体差异'",
    ],
  },
  {
    id: "insurance",
    name: "保险顾问",
    description: "保险知识科普、家庭保障规划、理赔协助",
    defaultSocialCurrencies: ["替人发声", "智力优越感"],
    profilePlaceholder:
      "例：我在广州做了 7 年保险经纪人，不代表任何一家保险公司……",
    complianceRules: [
      "不能承诺具体收益或回报率",
      "不能制造恐惧营销",
      "不能直接对比贬低其他保险公司",
      "健康告知内容必须准确完整",
    ],
  },
  {
    id: "career-planning",
    name: "职业规划师",
    description: "职场转型、晋升策略、职业发展指导",
    defaultSocialCurrencies: ["智力优越感", "展示品味"],
    profilePlaceholder:
      "例：我是国家认证职业规划师，在深圳做职业咨询 4 年……",
    complianceRules: [
      "不能承诺具体薪资涨幅",
      "不能贩卖职场焦虑",
      "案例展示需脱敏处理",
      "涉及具体行业建议需标注'仅供参考'",
    ],
  },
];

export function getIndustryConfig(id: string): IndustryConfig | undefined {
  return mockIndustries.find((i) => i.id === id);
}
