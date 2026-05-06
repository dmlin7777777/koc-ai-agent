// ============================================================
// Positioning Strategy — 账号定位策略生成
// 基于精炼后的账号画像，生成定位策略。
// ============================================================

import type { KOCContext, RunMode } from "@/types/koc";
import { selectContextForModule } from "@/lib/contextSelector";
import { runSkill, positioningStrategySkill } from "@/lib/skills";
import type { PositioningStrategyInput } from "@/lib/skills";
import { selectPositioningMemoryForPrompt } from "@/lib/memory/selectRelevantMemory";

/**
 * 生成账号定位策略。
 *
 * 读取：creatorProfile
 * 写入：positioning.*
 * Phase 12A-2B: AI Mode 注入 positioningMemory 作为校准依据
 * Demo / SemiLive Mode：数据已在 context 中预填充
 * AI Mode：调用 Skill Pipeline（positioningStrategySkill），LLM 失败时 fallback
 */
export async function runPositioningStrategy(
  context: KOCContext,
  mode: RunMode = "ai",
  revisionInstruction?: string
): Promise<KOCContext> {
  // ========== AI Mode ==========
  if (mode === "ai") {
    const contextSlice = selectContextForModule(
      context,
      "positioningStrategy"
    ) as unknown as PositioningStrategyInput;

    // Phase 12A-2B: 注入定位反馈记忆
    const positioningMemory = selectPositioningMemoryForPrompt(context);
    const input: PositioningStrategyInput = {
      ...contextSlice,
      positioningMemory,
    };

    const output = await runSkill({
      mode,
      skill: positioningStrategySkill,
      input,
      revisionInstruction,
      fallback: () => {
        // 优先保留已有的 positioning 数据
        const hasExisting = context.positioning.professionalTrack;
        if (hasExisting) {
          return {
            professionalTrack: context.positioning.professionalTrack,
            persona: context.positioning.persona,
            differentiation: context.positioning.differentiation,
            contentPillars: context.positioning.contentPillars,
            primarySocialCurrency: context.positioning.primarySocialCurrency,
            secondarySocialCurrency: Array.isArray(context.positioning.secondarySocialCurrency)
              ? context.positioning.secondarySocialCurrency
              : context.positioning.secondarySocialCurrency
                ? [context.positioning.secondarySocialCurrency]
                : ["实用知识"],
            recommendedTone: context.positioning.recommendedTone ?? ["口语化", "真诚"],
            positioningRisks: context.positioning.positioningRisks ?? [
              "避免过于偏向某一侧立场",
              "避免使用绝对化表述",
            ],
          };
        }
        // fallback 使用预设数据
        return {
          professionalTrack: "专业领域",
          persona: "你身边可靠的专业人士",
          differentiation: "多年一线经验 + 行业深度认知",
          contentPillars: [
            { name: "干货分享", ratio: "50%", socialCurrency: "实用知识", example: "常见问题解答" },
            { name: "避坑指南", ratio: "30%", socialCurrency: "替人发声", example: "行业常见陷阱" },
            { name: "案例分享", ratio: "20%", socialCurrency: "展示品味", example: "一个真实客户故事" },
          ],
          primarySocialCurrency: "实用知识",
          secondarySocialCurrency: ["替人发声", "展示品味"],
          recommendedTone: ["口语化", "专业", "真诚"],
          positioningRisks: [
            "避免内容过于宽泛失去垂直定位",
            "避免使用绝对化表述损害信任感",
          ],
        };
      },
    });

    // 将 secondarySocialCurrency 从 string[] 转为合适格式
    const secondarySc = Array.isArray(output.secondarySocialCurrency)
      ? output.secondarySocialCurrency
      : [output.secondarySocialCurrency];

    return {
      ...context,
      positioning: {
        professionalTrack: output.professionalTrack,
        persona: output.persona,
        differentiation: output.differentiation,
        contentPillars: output.contentPillars,
        primarySocialCurrency: output.primarySocialCurrency,
        secondarySocialCurrency: secondarySc,
        recommendedTone: output.recommendedTone,
        positioningRisks: output.positioningRisks,
      },
    };
  }

  // ========== Demo / SemiLive Mode ==========
  selectContextForModule(context, "positioningStrategy");

  // 已有数据 → 有 revisionInstruction 时应用规则化调整
  if (context.positioning.professionalTrack) {
    if (revisionInstruction) {
      return applyDemoRevision(context, revisionInstruction);
    }
    return { ...context };
  }

  // Free Mode
  return { ...context };
}

/**
 * Demo Mode 规则化调整：根据用户选择的 chips + free text 调整内容发力点。
 * 不调用 LLM，纯规则驱动，但确保页面内容有变化。
 */
function applyDemoRevision(
  context: KOCContext,
  revisionInstruction: string
): KOCContext {
  const instr = revisionInstruction.toLowerCase();
  const pillars = [...context.positioning.contentPillars].map((p) => ({
    ...p,
    ratio: p.ratio,
  }));

  // 解析占比数值
  const parsePct = (r: string) => {
    const n = parseFloat(r);
    return Number.isNaN(n) ? 0 : n;
  };

  // ===== 规则引擎 =====

  // 增加实操占比
  if (instr.includes("增加实操") || instr.includes("实操占比")) {
    // 找实操/避坑/流程类 pillar，提高权重
    const practicalIdx = pillars.findIndex((p) =>
      /实操|避坑|流程|干货|拆解/.test(p.name + (p.socialCurrency ?? ""))
    );
    if (practicalIdx >= 0) {
      const current = parsePct(pillars[practicalIdx].ratio);
      const boost = Math.min(20, 100 - current);
      pillars[practicalIdx].ratio = `${current + boost}%`;
      // 按比例降低其他
      const rest = pillars.filter((_, i) => i !== practicalIdx);
      const restTotal = rest.reduce((s, p) => s + parsePct(p.ratio), 0);
      if (restTotal > 0) {
        rest.forEach((p) => {
          const pct = parsePct(p.ratio);
          p.ratio = `${Math.max(5, Math.round(pct - (boost * pct) / restTotal))}%`;
        });
      }
    }
    // 更新说明文案
    pillars.forEach((p) => {
      if (/实操|避坑|流程|干货|拆解/.test(p.name + (p.socialCurrency ?? ""))) {
        p.example = p.example || "实操流程 + 避坑要点 + 可立即上手的建议";
      }
    });
  }

  // 更专业
  if (instr.includes("更专业")) {
    const tone = context.positioning.recommendedTone ?? [];
    if (!tone.includes("专业")) tone.push("专业");
    // 替换偏口语风格示例
    pillars.forEach((p) => {
      if (p.example && p.example.length < 40) {
        p.example = `深度解读：${p.example}`;
      }
    });
  }

  // 更口语化
  if (instr.includes("更口语化")) {
    const tone = context.positioning.recommendedTone ?? [];
    const filtered = tone.filter((t) => t !== "专业" && t !== "权威");
    if (!filtered.includes("口语化")) filtered.unshift("口语化");
    context.positioning.recommendedTone = filtered.length > 0 ? filtered : ["口语化", "真诚"];
    // 调整人设方向更接地气
    if (context.positioning.persona && context.positioning.persona.length > 10) {
      context.positioning.persona = context.positioning.persona.replace(
        /专业|权威|资深/g,
        "靠谱"
      );
    }
  }

  // 少一点销售感
  if (instr.includes("少一点销售") || instr.includes("销售感")) {
    const risks = [...(context.positioning.positioningRisks ?? [])];
    if (!risks.some((r) => r.includes("销售"))) {
      risks.push("避免过度销售导向，保持真诚陪伴风格");
    }
    context.positioning.positioningRisks = risks;
    // 调整人设
    if (context.positioning.persona) {
      context.positioning.persona = context.positioning.persona.replace(
        /帮你省|帮你赚|最便宜|最低价/g,
        "帮你看清"
      );
    }
  }

  // 多讲用户痛点
  if (instr.includes("多讲用户痛点") || instr.includes("用户痛点")) {
    pillars.forEach((p) => {
      if (p.example) {
        p.example = `痛点切入：${p.example}`;
      }
    });
    // 提升信息不对称类方向
    const painIdx = pillars.findIndex((p) =>
      /痛点|避坑|焦虑|怕|不懂/.test(p.name + (p.socialCurrency ?? ""))
    );
    if (painIdx >= 0) {
      const current = parsePct(pillars[painIdx].ratio);
      pillars[painIdx].ratio = `${Math.min(100, current + 10)}%`;
    }
  }

  // 换一个内容方向
  if (instr.includes("换一个内容方向") || instr.includes("换方向")) {
    // 找占比最低的 pillar 替换
    let minIdx = 0;
    let minPct = 100;
    pillars.forEach((p, i) => {
      const pct = parsePct(p.ratio);
      if (pct < minPct) {
        minPct = pct;
        minIdx = i;
      }
    });
    const newNames = ["真实案例故事", "行业冷知识", "互动问答", "工具推荐", "趋势解读"];
    const randomName = newNames[Math.floor(Math.random() * newNames.length)];
    pillars[minIdx] = {
      name: randomName,
      ratio: pillars[minIdx].ratio,
      socialCurrency: randomName.includes("故事") ? "情绪共鸣" : "实用知识",
      example: `根据你的反馈新增的${randomName}方向`,
    };
  }

  // 确保比例和为 100%
  const total = pillars.reduce((s, p) => s + parsePct(p.ratio), 0);
  if (total !== 100 && total > 0) {
    // 按比例归一化
    pillars.forEach((p) => {
      const pct = parsePct(p.ratio);
      p.ratio = `${Math.round((pct / total) * 100)}%`;
    });
    // 修正舍入误差，加到最大的 pillar
    const normalized = pillars.reduce((s, p) => s + parsePct(p.ratio), 0);
    if (normalized < 100) {
      let maxIdx = 0;
      let maxPct = 0;
      pillars.forEach((p, i) => {
        const pct = parsePct(p.ratio);
        if (pct > maxPct) { maxPct = pct; maxIdx = i; }
      });
      pillars[maxIdx].ratio = `${parsePct(pillars[maxIdx].ratio) + (100 - normalized)}%`;
    }
  }

  return {
    ...context,
    positioning: {
      ...context.positioning,
      contentPillars: pillars,
    },
  };
}
