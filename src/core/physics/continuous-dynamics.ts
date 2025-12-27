/**
 * Syntropy Kernel - Continuous Dynamics Engine
 *
 * Implements Closed-form Continuous (CfC) dynamics for state estimation.
 * Key innovation: Handles non-uniform time sampling correctly.
 *
 * Math: h(t) = exp(-dt/τ) * h(0) + (1 - exp(-dt/τ)) * Equilibrium
 * Property: Numerically stable for any dt, from milliseconds to days
 */

import { SystemState, KernelConfig, DEFAULT_CONFIG } from '../types';

// ============================================================================
// Configuration
// ============================================================================

export interface DynamicsConfig {
  dimensions: string[];
  tauMin: number;
  tauMax: number;
  equilibriumAlpha: number;
  tauAdaptRate: number;
}

export const DEFAULT_DYNAMICS_CONFIG: DynamicsConfig = {
  dimensions: ['primary', 'secondary', 'tertiary', 'quaternary'],
  tauMin: 0.05,
  tauMax: 86400,
  equilibriumAlpha: 0.3,
  tauAdaptRate: 0.1,
};

// ============================================================================
// CfC Cell (Closed-form Continuous)
// ============================================================================

export class CfCCell {
  private state: number[];
  private tau: number[];
  private equilibrium: number[];
  private lastTimestamp: number | null = null;

  constructor(
    private dim: number = 4,
    private tauMin: number = 0.05,
    private tauMax: number = 86400
  ) {
    this.state = new Array(dim).fill(0);
    this.tau = new Array(dim).fill((tauMin + tauMax) / 2);
    this.equilibrium = new Array(dim).fill(0);
  }

  /**
   * Step the dynamics forward with new observation
   */
  step(observation: number[], timestamp: number): number[] {
    // Calculate dt
    let dt: number;
    if (this.lastTimestamp === null) {
      dt = 0.1;
    } else {
      dt = Math.max(timestamp - this.lastTimestamp, 1e-6);
    }
    this.lastTimestamp = timestamp;

    // Update equilibrium (where system wants to go)
    this.updateEquilibrium(observation);

    // Update tau based on observation variability
    this.updateTau(observation);

    // Closed-form solution: decay = exp(-dt / tau)
    const newState = this.state.map((s, i) => {
      const decay = Math.exp(-dt / this.tau[i]);
      return s * decay + this.equilibrium[i] * (1 - decay);
    });

    this.state = newState;
    return [...this.state];
  }

  /**
   * Predict state at future time without new observation
   */
  predict(futureTimestamp: number): number[] {
    if (this.lastTimestamp === null) {
      return new Array(this.dim).fill(0);
    }

    const dt = Math.max(futureTimestamp - this.lastTimestamp, 0);
    return this.state.map((s, i) => {
      const decay = Math.exp(-dt / this.tau[i]);
      return s * decay + this.equilibrium[i] * (1 - decay);
    });
  }

  getState(): number[] {
    return [...this.state];
  }

  getTau(): number[] {
    return [...this.tau];
  }

  reset(): void {
    this.state = new Array(this.dim).fill(0);
    this.tau = new Array(this.dim).fill((this.tauMin + this.tauMax) / 2);
    this.equilibrium = new Array(this.dim).fill(0);
    this.lastTimestamp = null;
  }

  private updateEquilibrium(observation: number[]): void {
    const alpha = 0.3;
    for (let i = 0; i < Math.min(observation.length, this.dim); i++) {
      this.equilibrium[i] = alpha * observation[i] + (1 - alpha) * this.equilibrium[i];
    }
  }

  private updateTau(observation: number[]): void {
    for (let i = 0; i < Math.min(observation.length, this.dim); i++) {
      const diff = Math.abs(observation[i] - this.state[i]);
      const normalized = Math.tanh(diff);
      const targetTau = this.tauMax - normalized * (this.tauMax - this.tauMin);
      this.tau[i] = 0.1 * targetTau + 0.9 * this.tau[i];
    }
  }
}

// ============================================================================
// State Estimator
// ============================================================================

export interface StateEstimatorConfig {
  dimensions: Array<{
    name: string;
    tauMin: number;
    tauMax: number;
  }>;
}

export class StateEstimator {
  private cells: Map<string, CfCCell> = new Map();
  private config: StateEstimatorConfig;
  private lastUpdateTime: number | null = null;

  constructor(config: StateEstimatorConfig) {
    this.config = config;
    for (const dim of config.dimensions) {
      this.cells.set(dim.name, new CfCCell(4, dim.tauMin, dim.tauMax));
    }
  }

  /**
   * Update state with new observations
   */
  update(observations: Record<string, number>, timestamp: number): SystemState {
    this.lastUpdateTime = timestamp;

    const dimensions: Record<string, number> = {};
    const confidence: Record<string, number> = {};

    for (const dimConfig of this.config.dimensions) {
      const cell = this.cells.get(dimConfig.name)!;
      const obsValue = observations[dimConfig.name] ?? 0;
      const obsVector = [obsValue, obsValue * 0.5, obsValue * 0.25, obsValue * 0.125];

      const state = cell.step(obsVector, timestamp);
      dimensions[dimConfig.name] = state[0] * 0.5 + state[1] * 0.3 + state[2] * 0.15 + state[3] * 0.05;

      const tau = cell.getTau();
      const avgTau = tau.reduce((a, b) => a + b, 0) / tau.length;
      confidence[dimConfig.name] = Math.exp(-0.1 / avgTau);
    }

    return { timestamp, dimensions, confidence };
  }

  /**
   * Predict state at future time
   */
  predict(futureTimestamp: number): SystemState {
    const dimensions: Record<string, number> = {};
    const confidence: Record<string, number> = {};

    for (const dimConfig of this.config.dimensions) {
      const cell = this.cells.get(dimConfig.name)!;
      const state = cell.predict(futureTimestamp);

      dimensions[dimConfig.name] = state[0] * 0.5 + state[1] * 0.3 + state[2] * 0.15 + state[3] * 0.05;

      const dt = this.lastUpdateTime ? futureTimestamp - this.lastUpdateTime : 0;
      const tau = cell.getTau();
      const avgTau = tau.reduce((a, b) => a + b, 0) / tau.length;
      confidence[dimConfig.name] = Math.exp(-dt / avgTau);
    }

    return {
      timestamp: futureTimestamp,
      dimensions,
      confidence,
    };
  }

  getCurrentState(): SystemState | null {
    if (this.lastUpdateTime === null) return null;
    return this.predict(this.lastUpdateTime);
  }

  reset(): void {
    for (const cell of this.cells.values()) {
      cell.reset();
    }
    this.lastUpdateTime = null;
  }
}

// ============================================================================
// Export
// ============================================================================

export function createStateEstimator(config: StateEstimatorConfig): StateEstimator {
  return new StateEstimator(config);
}

export function createCfCCell(dim?: number, tauMin?: number, tauMax?: number): CfCCell {
  return new CfCCell(dim, tauMin, tauMax);
}
