/**
 * Syntropy Kernel - Intervention Planner
 *
 * Implements Principle of Least Action for minimal interventions.
 * Finds the sparse set of actions to move system toward optimal state.
 *
 * Math: a* = argmin ||S_now + M·a - S_optimal||² + λ||a||₁
 * Key: L1 regularization induces sparsity (few high-impact actions)
 */

import { SystemState, Action, ActionEffect, InterventionPlan } from '../types';

// ============================================================================
// Configuration
// ============================================================================

export interface PlannerConfig {
  lambda: number;          // Sparsity regularization
  maxActions: number;      // Maximum actions to recommend
  costWeight: number;      // Penalty for high-cost actions
}

export const DEFAULT_PLANNER_CONFIG: PlannerConfig = {
  lambda: 0.1,
  maxActions: 5,
  costWeight: 0.3,
};

// ============================================================================
// Intervention Planner
// ============================================================================

export class InterventionPlanner {
  private config: PlannerConfig;
  private actions: Action[] = [];

  constructor(config: Partial<PlannerConfig> = {}) {
    this.config = { ...DEFAULT_PLANNER_CONFIG, ...config };
  }

  /**
   * Register available actions
   */
  setActions(actions: Action[]): void {
    this.actions = actions;
  }

  /**
   * Plan interventions to move from current state to target
   */
  plan(
    currentState: SystemState,
    targetState: SystemState,
    constraints?: {
      maxCost?: number;
      maxDuration?: number;
      excludeCategories?: string[];
      includeCategories?: string[];
    }
  ): InterventionPlan {
    // Calculate gap between current and target
    const gap = this.calculateGap(currentState.dimensions, targetState.dimensions);
    const dimensions = Object.keys(gap);

    // Filter available actions
    let available = [...this.actions];
    if (constraints?.excludeCategories) {
      available = available.filter(a => !constraints.excludeCategories!.includes(a.category));
    }
    if (constraints?.includeCategories) {
      available = available.filter(a => constraints.includeCategories!.includes(a.category));
    }
    if (constraints?.maxCost !== undefined) {
      available = available.filter(a => a.cost <= constraints.maxCost!);
    }

    // Score actions by gap reduction potential
    const scored = this.scoreActions(available, gap, constraints?.maxCost);

    // Select top actions (L1 sparsity via selection)
    const selected = scored.filter(s => s.score > 0.1).slice(0, this.config.maxActions);

    // Build plan
    let predictedGap = { ...gap };
    const plannedActions: InterventionPlan['actions'] = [];

    for (let i = 0; i < selected.length; i++) {
      const { action, score } = selected[i];

      // Calculate impact on each dimension
      const impact: Record<string, number> = {};
      for (const dim of dimensions) {
        const effect = action.effects.find(e => e.dimension === dim);
        impact[dim] = effect ? effect.magnitude * effect.confidence : 0;
        predictedGap[dim] -= impact[dim];
      }

      plannedActions.push({
        action,
        weight: score,
        priority: i + 1,
      });
    }

    // Calculate final expected gap
    const expectedGap = Math.sqrt(
      Object.values(predictedGap).reduce((sum, v) => sum + v * v, 0)
    );

    return {
      actions: plannedActions,
      expectedGap,
      totalCost: plannedActions.reduce((sum, a) => sum + a.action.cost, 0),
      sparsity: plannedActions.length,
    };
  }

  /**
   * Get single best action for quick improvement
   */
  quickAction(
    currentState: SystemState,
    targetState: SystemState
  ): Action | null {
    const plan = this.plan(currentState, targetState, { maxCost: 0.3 });
    return plan.actions[0]?.action || null;
  }

  /**
   * Simulate effect of action on state
   */
  simulateAction(
    currentState: SystemState,
    action: Action,
    elapsedTime: number = 0
  ): SystemState {
    const newDimensions = { ...currentState.dimensions };
    const newConfidence = { ...currentState.confidence };

    for (const effect of action.effects) {
      if (elapsedTime >= effect.delay) {
        const dim = effect.dimension;
        if (dim in newDimensions) {
          newDimensions[dim] += effect.magnitude * effect.confidence;
          newDimensions[dim] = Math.max(-1, Math.min(1, newDimensions[dim]));
        }
      }
    }

    return {
      timestamp: currentState.timestamp + elapsedTime,
      dimensions: newDimensions,
      confidence: newConfidence,
    };
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private calculateGap(
    current: Record<string, number>,
    target: Record<string, number>
  ): Record<string, number> {
    const gap: Record<string, number> = {};
    const allDims = new Set([...Object.keys(current), ...Object.keys(target)]);

    for (const dim of allDims) {
      gap[dim] = (target[dim] || 0) - (current[dim] || 0);
    }

    return gap;
  }

  private scoreActions(
    actions: Action[],
    gap: Record<string, number>,
    maxCost?: number
  ): Array<{ action: Action; score: number }> {
    const scores: Array<{ action: Action; score: number }> = [];

    for (const action of actions) {
      if (maxCost !== undefined && action.cost > maxCost) continue;

      let benefit = 0;
      let totalWeight = 0;

      for (const effect of action.effects) {
        const dimGap = gap[effect.dimension] || 0;

        // Benefit if effect reduces gap
        if ((dimGap > 0 && effect.magnitude > 0) || (dimGap < 0 && effect.magnitude < 0)) {
          const reduction = Math.min(Math.abs(dimGap), Math.abs(effect.magnitude));
          benefit += reduction * effect.confidence;
        } else if (Math.abs(effect.magnitude) > Math.abs(dimGap) * 2) {
          // Penalty for overshooting
          benefit -= 0.1 * Math.abs(effect.magnitude) * effect.confidence;
        }

        totalWeight += effect.confidence;
      }

      if (totalWeight > 0) {
        benefit /= totalWeight;
      }

      // Apply regularization
      const sparsityPenalty = this.config.lambda;
      const costPenalty = this.config.costWeight * action.cost;

      const score = Math.max(0, benefit - sparsityPenalty - costPenalty);
      scores.push({ action, score });
    }

    return scores.sort((a, b) => b.score - a.score);
  }
}

// ============================================================================
// Export
// ============================================================================

export function createInterventionPlanner(config?: Partial<PlannerConfig>): InterventionPlanner {
  return new InterventionPlanner(config);
}
