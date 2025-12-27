/**
 * Syntropy Kernel - Main Unified Kernel
 *
 * The core computational engine combining all four pillars:
 * 1. Filtering (Free Energy Principle)
 * 2. Scaling (Renormalization Group)
 * 3. Dynamics (Closed-form Continuous)
 * 4. Navigation (Least Action)
 */

import { DataRecord, SystemState, KernelConfig, DEFAULT_CONFIG, DomainAdapter, InterventionPlan } from './types';
import { SurpriseFilter, createSurpriseFilter } from './physics/surprise-filter';
import { StateEstimator, createStateEstimator } from './physics/continuous-dynamics';
import { InterventionPlanner, createInterventionPlanner } from './physics/intervention-planner';
import { MultiLevelStorage, createMultiLevelStorage } from './storage/multi-level-storage';

// ============================================================================
// Kernel Statistics
// ============================================================================

export interface KernelStats {
  totalInputs: number;
  keptInputs: number;
  droppedInputs: number;
  filterRate: number;
  interventionsPlanned: number;
  avgSurprise: number;
  uptime: number;
}

// ============================================================================
// Kernel Process Result
// ============================================================================

export interface ProcessResult {
  kept: boolean;
  surprise: number;
  state: SystemState | null;
  reason: string;
}

// ============================================================================
// Syntropy Kernel
// ============================================================================

export class SyntropyKernel<T = any> {
  private config: KernelConfig;
  private adapter: DomainAdapter<T> | null = null;

  // Core components
  private filter: SurpriseFilter;
  private estimator: StateEstimator;
  private planner: InterventionPlanner;
  private storage: MultiLevelStorage;

  // State
  private startTime: number;
  private stats: KernelStats;

  constructor(config: Partial<KernelConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.startTime = Date.now();

    // Initialize components
    this.filter = createSurpriseFilter({
      thresholdK: this.config.thresholdK,
      alpha: this.config.emaAlpha,
    });

    this.estimator = createStateEstimator({
      dimensions: this.config.stateDimensions.map(name => ({
        name,
        tauMin: this.config.tauMin,
        tauMax: this.config.tauMax,
      })),
    });

    this.planner = createInterventionPlanner({
      lambda: this.config.lambdaSparse,
      maxActions: this.config.maxActions,
    });

    this.storage = createMultiLevelStorage({
      levels: this.config.storageLevels.map(l => ({
        name: l.name,
        resolution: l.resolution,
        retention: l.retention,
        aggregation: 'mean',
      })),
    });

    // Initialize stats
    this.stats = {
      totalInputs: 0,
      keptInputs: 0,
      droppedInputs: 0,
      filterRate: 0,
      interventionsPlanned: 0,
      avgSurprise: 0,
      uptime: 0,
    };
  }

  /**
   * Set the domain adapter
   */
  setAdapter(adapter: DomainAdapter<T>): void {
    this.adapter = adapter;
    this.planner.setActions(adapter.getActions());
  }

  /**
   * Process a single data record through the full pipeline
   */
  process(record: DataRecord): ProcessResult {
    this.stats.totalInputs++;

    // 1. Filtering (FEP)
    const filterResult = this.filter.filter(record);

    // Update stats
    this.stats.avgSurprise =
      (this.stats.avgSurprise * (this.stats.totalInputs - 1) + filterResult.totalSurprise) /
      this.stats.totalInputs;

    if (!filterResult.keep) {
      this.stats.droppedInputs++;
      this.stats.filterRate = this.stats.droppedInputs / this.stats.totalInputs;
      return {
        kept: false,
        surprise: filterResult.totalSurprise,
        state: null,
        reason: filterResult.reason,
      };
    }

    this.stats.keptInputs++;
    this.stats.filterRate = this.stats.droppedInputs / this.stats.totalInputs;

    // 2. Storage (RG)
    this.storage.storeRecord(record);

    // 3. Dynamics (CfC)
    const observations = this.extractObservations(record);
    const state = this.estimator.update(observations, record.timestamp);

    return {
      kept: true,
      surprise: filterResult.totalSurprise,
      state,
      reason: filterResult.reason,
    };
  }

  /**
   * Process domain-specific data (requires adapter)
   */
  processDomainData(data: T, timestamp?: number): ProcessResult {
    if (!this.adapter) {
      throw new Error('No domain adapter set. Call setAdapter() first.');
    }

    const record = this.adapter.toRecord(data);
    if (timestamp !== undefined) {
      record.timestamp = timestamp;
    }

    return this.process(record);
  }

  /**
   * Get current system state
   */
  getState(): SystemState | null {
    return this.estimator.getCurrentState();
  }

  /**
   * Predict future state
   */
  predictState(futureTimestamp: number): SystemState {
    return this.estimator.predict(futureTimestamp);
  }

  /**
   * Plan intervention to reach optimal state
   */
  planIntervention(targetState?: SystemState): InterventionPlan | null {
    const currentState = this.getState();
    if (!currentState) return null;

    // Use adapter's optimal state if no target provided
    const target = targetState || (this.adapter?.getOptimalState() ?? currentState);

    this.stats.interventionsPlanned++;
    return this.planner.plan(currentState, target);
  }

  /**
   * Get quick single action recommendation
   */
  getQuickAction(): { action: any; reason: string } | null {
    const currentState = this.getState();
    if (!currentState || !this.adapter) return null;

    const optimal = this.adapter.getOptimalState();
    const action = this.planner.quickAction(currentState, optimal);

    if (!action) return null;

    return {
      action,
      reason: `Improves state toward optimal`,
    };
  }

  /**
   * Query historical data
   */
  query(startTime: number, endTime: number, resolution?: string) {
    return this.storage.query(startTime, endTime, resolution);
  }

  /**
   * Get latest data points
   */
  getLatest(n: number = 1, level?: string) {
    return this.storage.getLatest(n, level);
  }

  /**
   * Calculate current entropy (requires adapter)
   */
  calculateEntropy(): number | null {
    if (!this.adapter) return null;
    const state = this.getState();
    if (!state) return null;
    return this.adapter.calculateEntropy(state);
  }

  /**
   * Get kernel statistics
   */
  getStats(): KernelStats {
    return {
      ...this.stats,
      uptime: Date.now() - this.startTime,
    };
  }

  /**
   * Reset kernel state
   */
  reset(): void {
    this.filter.reset();
    this.estimator.reset();
    this.stats = {
      totalInputs: 0,
      keptInputs: 0,
      droppedInputs: 0,
      filterRate: 0,
      interventionsPlanned: 0,
      avgSurprise: 0,
      uptime: 0,
    };
    this.startTime = Date.now();
  }

  // ============================================================================
  // Private Methods
  // ============================================================================

  private extractObservations(record: DataRecord): Record<string, number> {
    const obs: Record<string, number> = {};

    if (typeof record.value === 'number') {
      obs[record.type] = record.value;
    } else if (Array.isArray(record.value)) {
      record.value.forEach((v, i) => {
        obs[`${record.type}_${i}`] = v;
      });
    } else if (typeof record.value === 'object') {
      for (const [k, v] of Object.entries(record.value)) {
        obs[`${record.type}_${k}`] = v;
      }
    }

    return obs;
  }
}

// ============================================================================
// Factory Functions
// ============================================================================

export function createKernel<T = any>(config?: Partial<KernelConfig>): SyntropyKernel<T> {
  return new SyntropyKernel<T>(config);
}

// Domain-specific preset factories
export function createHealthKernel() {
  return createKernel({
    stateDimensions: ['cardiovascular', 'stress', 'energy', 'recovery', 'sleep', 'activity'],
    tauMin: 60,
    tauMax: 604800, // 1 week
  });
}

export function createEnterpriseKernel() {
  return createKernel({
    stateDimensions: ['latency', 'quality', 'cache', 'errors', 'throughput', 'cost_efficiency'],
    tauMin: 1,
    tauMax: 86400, // 1 day
  });
}

export function createFinanceKernel() {
  return createKernel({
    stateDimensions: ['volatility', 'var_exposure', 'sharpe', 'concentration', 'drawdown', 'leverage'],
    tauMin: 60,
    tauMax: 2592000, // 30 days
  });
}

export function createIoTKernel() {
  return createKernel({
    stateDimensions: ['power', 'signal_quality', 'latency', 'accuracy', 'battery', 'bandwidth'],
    tauMin: 0.1,
    tauMax: 3600, // 1 hour
  });
}
