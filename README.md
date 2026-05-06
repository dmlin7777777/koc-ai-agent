# KOC Growth Agent

视频号 KOC 增长助手 — 面向职业型创作者的 AI Agent Demo。

> 📋 开发排期与 Phase 规划：详见 [`../doc/KOC develop plan.md`](../doc/KOC%20develop%20plan.md)

## 运行模式

### Demo Mode（默认）
Demo Mode 是默认兜底模式。所有模块使用预设 Mock Data 生成内容，无需配置 API。
端到端 7 步流水线（定位 → 栏目 → 选题 → 改写 → 脚本 → 发布 → 归因）均可
完整走通。

### AI Mode（可选）
AI Mode 需要在 Header 的 **LLM Settings Panel** 中配置 OpenAI-compatible Provider。

**配置方式：**
1. 点击 Header 右侧的 **Configure** 按钮
2. 填写 Provider Name、Base URL、API Key、Model Name、Temperature
3. 点击 **Test Connection** 验证 API 是否可用
4. 点击 **Save Config** 保存到浏览器

**注意：**
- API Key 仅保存在浏览器 localStorage，仅用于本地 Demo
- 正式生产版本应使用后端代理或服务端密钥托管
- 未配置或调用失败时，后续 Skill Pipeline 会 fallback 到 Mock Data
- Phase 6.6 完成了 Skill Pipeline（types / validators / skillRunner / 三个 Skill 定义）
- Phase 6.7 已将 Skill Pipeline 接入 Topic Recommender / Creative Transformation /
  Actionable Script Blueprint 三个核心模块
- Demo Mode / Semi-Live Mode 不调用 LLM，走现有 Mock / 规则逻辑
- AI Mode 下三模块调用 Skill Pipeline，LLM 失败时自动 fallback 到 Mock 输出
- 发布策略、互动优化、成长反馈仍为 rule-based / Mock Data，未接 LLM
- 录屏只需展示 Step 4 一次修订；Step 3 和 Step 5 支持能力即可

### Revision Loop（Phase 6.8 / 6.9）

Step 3（选题建议）/ Step 4（结构化重组）/ Step 5（拍摄提示卡）下方增加了 **RevisionBox** 组件，用户可在 AI Mode 下对输出提出修改意见：

**工作流程：**
1. 用户在 RevisionBox 中输入反馈（如"版本 B 太像营销号，帮我更专业一点"）
2. 系统读取当前已积累的 `revisionMemory.summary`（压缩用户偏好），与本次反馈一起包装为 `revisionInstruction`
3. 写入 `context.revisionMemory.history`，同时用规则引擎将反馈压缩更新到 `revisionMemory.summary`
4. 调用对应模块函数并传入 `revisionInstruction`，模块在 AI Mode 下调用对应 Skill 重新生成
5. AI 修订成功时更新 context，失败时保留原结果，`overwrittenOutput` 标记为 `false`
6. Demo / SemiLive Mode 下 RevisionBox 禁用，提示仅在 AI Mode 下有效

**记忆设计：** Revision Loop 不会把完整修订历史全量注入 Prompt。完整 `history` 用于审计；LLM 调用只注入压缩后的 `revisionSummary` 和本次用户反馈，以减少上下文噪声并保持用户偏好连续性。

**三个模块对应：**
- Step 3（选题建议）→ `topicRecommendationSkill`
- Step 4（结构化重组）→ `creativeTransformationSkill`
- Step 5（关键词卡）→ `scriptBlueprintSkill`

**偏好压缩规则引擎（`updateRevisionSummary`）：**
- 匹配关键词（如"太像营销号"→"降低营销感"）生成标准化偏好文本
- 不匹配时保留用户原话
- 去重 + 最多 5 条 bullet
- 纯规则化，不调用 LLM

**安全保证：**
- RevisionBox 仅在 AI Mode 下可交互
- AI 调用失败不会导致页面崩溃，保留原结果
- 所有反馈记录存储在 `context.revisionMemory`

Topic revision 会使下游 Creative / Script 结果失效。
系统不会自动级联调用 LLM，而是在 Step 4 / Step 5 提供手动生成入口。
这样可以让用户确认每一步输出后再继续，避免自动生成带来的不可控结果。

Creative Transformation 中，socialCurrency / label 是结构化标签，不应拼入口播正文 content。

## 技术栈

- **框架**: Next.js (App Router)
- **语言**: TypeScript
- **样式**: Tailwind CSS
- **LLM**: OpenAI-compatible API（通过前端 localStorage 配置）

## 本地运行

```bash
npm run dev
```

打开 [http://localhost:3000](http://localhost:3000) 查看结果。

## Skill Pipeline

Skill Pipeline 是 AI Mode 的内容生成管线，确保 LLM 输出符合固定 JSON Schema，不可用时降级到 Mock Data。

### 架构

```
SkillPipeline:
  SkillDefinition<TInput, TOutput>
    ├── name: SkillName            # unique identifier
    ├── systemPrompt               # 角色和能力边界
    ├── buildUserPrompt            # 动态构造 user prompt
    ├── validate(TOutput → )       # Schema 校验
    ├── fallback() → TOutput       # 降级保底输出
    └── temperature?               # LLM temperature 覆盖

runSkill(args) → TOutput
  demo / semiLive ──→ skill.fallback()
  ai ──→ callLLM → validate → (repair once) → fallback
```

### 三个 Skill

| Skill | 输入 | 输出 | Temperature |
|-------|------|------|-------------|
| `topicRecommendationSkill` | TopicRecommendationInput | TopicRecommendationOutput (3 个选题) | 0.5 |
| `creativeTransformationSkill` | CreativeTransformationInput | CreativeTransformationOutput (四维诊断 + A/B 改写) | 0.6 |
| `scriptBlueprintSkill` | ScriptBlueprintInput | ScriptBlueprintOutput (关键词卡, 非逐字稿) | 0.4 |

### 安全保证

- **Schema 校验**：每个 Skill 的 validate 函数检查输出 JSON 的结构和字段类型
- **Repair 机制**：校验失败时最多重试一次，追加错误信息重调 LLM
- **Fallback 兜底**：所有失败路径（调用失败 / 校验失败 / repair 失败）都降级到 Mock Data
- **不 throw**：runSkill 绝不抛异常

## 项目结构

```
app/
  page.tsx                # 首页 — 管理 RunMode 全局状态
  layout.tsx              # 根布局
  globals.css             # 全局样式
components/
  layout/
    Header.tsx            # 顶部导航 — 模式切换 + 配置入口
    AppShell.tsx          # 应用壳 — 布局框架
    StepSidebar.tsx       # 步骤侧边栏
  settings/
    LLMSettingsPanel.tsx  # LLM 配置面板 — Provider / API Key / Test
  steps/                  # 各步骤组件
    TopicStep.tsx         #   Step 3 — 选题建议（含 RevisionBox）
    CreativeTransformStep.tsx  #   Step 4 — 结构化重组（含 RevisionBox）
    ScriptBlueprintStep.tsx    #   Step 5 — 拍摄提示卡（含 RevisionBox）
  revision/               # Revision Loop 组件
    RevisionBox.tsx       #   用户反馈输入组件
lib/
  llm/
    llmConfig.ts          # LocalStorage 配置管理
    parseJson.ts          # 安全 JSON 解析器
    llmClient.ts          # OpenAI-compatible LLM Client
  modules/                # 8 个 Agent 模块
  skills/                 # Skill Pipeline（AI Mode 内容生成管线）
    types.ts              #   核心类型定义
    validators.ts         #   Schema 校验器
    skillRunner.ts        #   Skill 执行引擎
    topicRecommendationSkill.ts  #   选题推荐 Skill
    creativeTransformationSkill.ts # 创意改写 Skill
    scriptBlueprintSkill.ts      #   脚本蓝图 Skill
    index.ts             #   汇总导出
  agentWorkflow.ts        # 8 步管线串联
  kocContext.ts           # KOC Context 状态管理
  contextSelector.ts      # 模块上下文裁剪
  validateContext.ts      # 字段完整性校验
  revision/
    revisionHelpers.ts    #   Revision Loop 工具函数（纯函数，不调 LLM）
types/
  koc.ts                  # 核心类型定义（含 RunMode / RevisionMemory）
```

## 安全说明

- 不硬编码 API Key
- 不提交真实密钥到仓库
- API Key 仅保存在 localStorage
- 未配置时自动 fallback 到 Demo Mode
