// ============================================================
// KOC Context Integrity Validation
// 返回 { valid, errors } 而非 throw Error，方便 Demo 阶段展示
// ============================================================

import type { KOCContext } from "@/types/koc";

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};

/**
 * 检查 KOCContext 的字段完整性。
 *
 * @param stage - 可选的阶段参数，用于按流程阶段选择性检查。
 *   - "profile": 只检查 creatorProfile
 *   - "positioning": 检查 position 相关
 *   - "scriptGeneration": 检查脚本生成前的必要字段
 *   - "beforeAttribution": 检查归因前的必要字段
 *   - 不传或传其他值: 全面检查
 */
export function validateContextIntegrity(
  context: KOCContext,
  stage?: string
): ValidationResult {
  const errors: string[] = [];

  // ====== 基础检查（所有阶段） ======

  if (!context.creatorProfile) {
    errors.push("creatorProfile is missing");
  }

  if (!context.positioning) {
    errors.push("positioning is missing");
  }

  if (!context.contentTask) {
    errors.push("contentTask is missing");
  }

  if (!context.styleConstraints) {
    errors.push("styleConstraints is missing");
  }

  // ====== 按阶段检查 ======

  switch (stage) {
    case "profile":
      return checkProfile(context, errors);

    case "positioning":
      return checkPositioning(context, errors);

    case "scriptGeneration":
      return checkScriptGeneration(context, errors);

    case "beforeAttribution":
      return checkBeforeAttribution(context, errors);

    // ====== 工作流管线阶段（8 步流水线） ======
    // 每个阶段只校验该节点应存在的字段，不检查 selectedVersionId（用户手动选择后才可用）

    case "strategyAlignment":
      if (!context.creatorProfile?.role) {
        errors.push("creatorProfile.role is missing (strategyAlignment)");
      }
      return { valid: errors.length === 0, errors };

    case "contentPillarPlanner":
      if (!context.creatorProfile?.role) {
        errors.push("creatorProfile.role is missing (contentPillarPlanner)");
      }
      if (!context.positioning?.persona) {
        errors.push("positioning.persona is missing (contentPillarPlanner)");
      }
      return { valid: errors.length === 0, errors };

    case "topicRecommender":
      if (!context.positioning?.contentPillars?.length) {
        errors.push("positioning.contentPillars is empty (topicRecommender)");
      }
      if (!context.contentTask?.selectedTopic) {
        errors.push("contentTask.selectedTopic is missing (topicRecommender)");
      }
      return { valid: errors.length === 0, errors };

    case "creativeTransformation":
      if (!context.contentTask?.originalDraft) {
        errors.push("contentTask.originalDraft is missing (creativeTransformation)");
      }
      if (!context.generatedContent?.beforeDiagnostics) {
        errors.push("generatedContent.beforeDiagnostics is missing (creativeTransformation)");
      }
      if (!context.generatedContent?.rewrittenVersions?.length) {
        errors.push("generatedContent.rewrittenVersions is empty (creativeTransformation)");
      }
      return { valid: errors.length === 0, errors };

    case "actionableScriptBlueprint":
      if (!context.generatedContent?.rewrittenVersions?.length) {
        errors.push("generatedContent.rewrittenVersions is empty (actionableScriptBlueprint)");
      }
      if (!context.generatedContent?.scriptBlueprint) {
        errors.push("generatedContent.scriptBlueprint is missing (actionableScriptBlueprint)");
      }
      return { valid: errors.length === 0, errors };

    case "publishingStrategyPlanner":
      if (!context.publishPlan?.publishWindow) {
        errors.push("publishPlan.publishWindow is missing (publishingStrategyPlanner)");
      }
      if (!context.publishPlan?.privateDomainSuggestion) {
        errors.push("publishPlan.privateDomainSuggestion is missing (publishingStrategyPlanner)");
      }
      if (!context.publishPlan?.seedComment) {
        errors.push("publishPlan.seedComment is missing (publishingStrategyPlanner)");
      }
      return { valid: errors.length === 0, errors };

    case "interactionOptimizer":
      if (!context.interactionPlan) {
        errors.push("interactionPlan is missing (interactionOptimizer)");
      } else {
        if (!Array.isArray(context.interactionPlan.highFrequencyQuestions)) {
          errors.push("interactionPlan.highFrequencyQuestions must be an array");
        }
        if (!Array.isArray(context.interactionPlan.replyTemplates)) {
          errors.push("interactionPlan.replyTemplates must be an array");
        }
        if (!Array.isArray(context.interactionPlan.commentAvoidance)) {
          errors.push("interactionPlan.commentAvoidance must be an array");
        }
      }
      return { valid: errors.length === 0, errors };

    case "loopbackAttribution":
      if (!context.feedbackMemory?.nextStrategyHint) {
        errors.push("feedbackMemory.nextStrategyHint is missing (loopbackAttribution)");
      }
      if (!context.feedbackMemory?.futureMetrics?.length) {
        errors.push("feedbackMemory.futureMetrics is empty (loopbackAttribution)");
      }
      return { valid: errors.length === 0, errors };

    default:
      // 全面检查
      return fullCheck(context, errors);
  }
}

// ------ 分阶段检查器 ------

function checkProfile(
  context: KOCContext,
  errors: string[]
): ValidationResult {
  if (!context.creatorProfile?.role) {
    errors.push("creatorProfile.role is missing");
  }
  if (!context.creatorProfile?.targetAudience) {
    errors.push("creatorProfile.targetAudience is missing");
  }
  if (!context.creatorProfile?.businessGoal) {
    errors.push("creatorProfile.businessGoal is missing");
  }
  if (!context.creatorProfile?.accountIntro) {
    errors.push("creatorProfile.accountIntro is missing");
  }
  return { valid: errors.length === 0, errors };
}

function checkPositioning(
  context: KOCContext,
  errors: string[]
): ValidationResult {
  if (!context.positioning?.persona) {
    errors.push("positioning.persona is missing");
  }
  if (!context.positioning?.professionalTrack) {
    errors.push("positioning.professionalTrack is missing");
  }
  if (!context.positioning?.differentiation) {
    errors.push("positioning.differentiation is missing");
  }
  if (!context.positioning?.contentPillars?.length) {
    errors.push("positioning.contentPillars is empty");
  }
  if (!context.positioning?.primarySocialCurrency) {
    errors.push("positioning.primarySocialCurrency is missing");
  }
  return { valid: errors.length === 0, errors };
}

function checkScriptGeneration(
  context: KOCContext,
  errors: string[]
): ValidationResult {
  // 合并 Profile + Positioning 基础检查
  if (!context.creatorProfile?.role) {
    errors.push("creatorProfile.role is missing (required before script generation)");
  }
  if (!context.positioning?.persona) {
    errors.push("positioning.persona is missing (required before script generation)");
  }
  if (!context.positioning?.contentPillars?.length) {
    errors.push("positioning.contentPillars is empty (required before script generation)");
  }
  if (!context.contentTask?.selectedTopic) {
    errors.push("contentTask.selectedTopic is missing (required before script generation)");
  }
  if (!context.styleConstraints?.tone?.length) {
    errors.push("styleConstraints.tone is empty (required before script generation)");
  }
  if (!context.generatedContent?.rewrittenVersions?.length) {
    errors.push("generatedContent.rewrittenVersions is empty (required before script generation)");
  }
  return { valid: errors.length === 0, errors };
}

function checkBeforeAttribution(
  context: KOCContext,
  errors: string[]
): ValidationResult {
  if (!context.creatorProfile?.role) {
    errors.push("creatorProfile.role is missing");
  }
  if (!context.positioning?.persona) {
    errors.push("positioning.persona is missing");
  }
  if (!context.contentTask?.selectedTopic) {
    errors.push("contentTask.selectedTopic is missing");
  }
  // publishPlan 在归因前必须存在（但 Demo 阶段可能为空对象，至少不是 undefined）
  if (!context.publishPlan) {
    errors.push("publishPlan is missing (required before loopback attribution)");
  }
  if (!context.publishPlan?.publishWindow) {
    errors.push("publishPlan.publishWindow is missing (expected before attribution)");
  }
  return { valid: errors.length === 0, errors };
}

function fullCheck(
  context: KOCContext,
  errors: string[]
): ValidationResult {
  checkProfile(context, errors);
  checkPositioning(context, errors);

  if (!context.contentTask?.selectedTopic) {
    errors.push("contentTask.selectedTopic is missing");
  }
  if (!context.contentTask?.contentGoal) {
    errors.push("contentTask.contentGoal is missing");
  }
  if (!context.styleConstraints?.tone?.length) {
    errors.push("styleConstraints.tone is empty");
  }
  if (!context.styleConstraints?.avoid?.length) {
    // avoid 可以为空，不报错
  }
  if (!context.generatedContent?.beforeDiagnostics) {
    errors.push("generatedContent.beforeDiagnostics is missing");
  }
  if (!context.generatedContent?.rewrittenVersions?.length) {
    errors.push("generatedContent.rewrittenVersions is empty");
  }
  if (!context.generatedContent?.selectedVersionId) {
    errors.push("generatedContent.selectedVersionId is not set");
  }
  if (!context.generatedContent?.scriptBlueprint) {
    errors.push("generatedContent.scriptBlueprint is missing");
  }
  if (!context.publishPlan?.publishWindow) {
    errors.push("publishPlan.publishWindow is missing");
  }
  // interactionPlan 检查
  if (!context.interactionPlan) {
    errors.push("interactionPlan is missing");
  } else {
    if (!Array.isArray(context.interactionPlan.highFrequencyQuestions)) {
      errors.push("interactionPlan.highFrequencyQuestions must be an array");
    }
    if (!Array.isArray(context.interactionPlan.replyTemplates)) {
      errors.push("interactionPlan.replyTemplates must be an array");
    }
    if (!Array.isArray(context.interactionPlan.commentAvoidance)) {
      errors.push("interactionPlan.commentAvoidance must be an array");
    }
  }

  if (!context.feedbackMemory?.nextStrategyHint) {
    errors.push("feedbackMemory.nextStrategyHint is missing");
  }

  // revisionMemory: AI Mode 字段，缺失时警告但不阻断 Demo Mode
  if (!context.revisionMemory) {
    console.warn(
      "validateContextIntegrity: revisionMemory is missing (expected in Demo Mode, required for AI Mode)"
    );
  } else if (!context.revisionMemory.history) {
    console.warn(
      "validateContextIntegrity: revisionMemory.history is missing (expected in Demo Mode, required for AI Mode)"
    );
  }

  return { valid: errors.length === 0, errors };
}
