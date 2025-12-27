/**
 * Syntropy Kernel - Surprise Filter
 *
 * Implements Free Energy Principle for intelligent data filtering.
 * Core insight: Only store data that your model couldn't predict.
 *
 * Math: Surprise(x) = -log P(x|context)
 * Decision: Keep if Surprise(x) > adaptive_threshold
 */

import { DataRecord, KernelConfig, DEFAULT_CONFIG } from '../types';

// ============================================================================
// Adaptive Threshold (EMA-based)
// ============================================================================

export class AdaptiveThreshold {
  private mean: number;
  private variance: number;
  private initialized = false;

  constructor(
    private alpha: number = 0.1,
    private k: number = 2.0,
    private initial: number = 1.0
  ) {
    this.mean = initial;
    this.variance = 1.0;
  }

  update(surprise: number): number {
    if (!this.initialized) {
      this.mean = surprise;
      this.variance = 0;
      this.initialized = true;
    } else {
      const delta = surprise - this.mean;
      this.mean = this.alpha * surprise + (1 - this.alpha) * this.mean;
      this.variance = this.alpha * delta * delta + (1 - this.alpha) * this.variance;
    }
    return this.get();
  }

  get(): number {
    return this.mean + this.k * Math.sqrt(Math.max(0, this.variance));
  }

  reset(): void {
    this.initialized = false;
    this.mean = this.initial;
    this.variance = 1.0;
  }
}

// ============================================================================
// Online Predictor (Exponential Smoothing)
// ============================================================================

export class ExponentialPredictor {
  private level: number | null = null;
  private trend = 0;

  constructor(
    private alpha: number = 0.3,
    private beta: number = 0.1
  ) {}

  predict(): number | null {
    if (this.level === null) return null;
    return this.level + this.trend;
  }

  update(value: number): number {
    if (this.level === null) {
      this.level = value;
      this.trend = 0;
      return 0;
    }

    const prediction = this.level + this.trend;
    const error = value - prediction;

    const prevLevel = this.level;
    this.level = this.alpha * value + (1 - this.alpha) * (this.level + this.trend);
    this.trend = this.beta * (this.level - prevLevel) + (1 - this.beta) * this.trend;

    return Math.abs(error);
  }

  reset(): void {
    this.level = null;
    this.trend = 0;
  }
}

// ============================================================================
// Multi-Dimensional Surprise Calculator
// ============================================================================

export interface SurpriseResult {
  surprise: number;
  threshold: number;
  keep: boolean;
  zscore: number;
}

export class SurpriseCalculator {
  private predictors: Map<string, ExponentialPredictor> = new Map();
  private thresholds: Map<string, AdaptiveThreshold> = new Map();
  private errorMean: Map<string, number> = new Map();
  private errorVar: Map<string, number> = new Map();
  private counts: Map<string, number> = new Map();

  constructor(
    private alpha: number = 0.3,
    private thresholdK: number = 2.0
  ) {}

  calculate(dimension: string, value: number): SurpriseResult {
    // Get or create predictor
    if (!this.predictors.has(dimension)) {
      this.predictors.set(dimension, new ExponentialPredictor(this.alpha));
      this.thresholds.set(dimension, new AdaptiveThreshold(0.1, this.thresholdK));
      this.errorMean.set(dimension, 0);
      this.errorVar.set(dimension, 1);
      this.counts.set(dimension, 0);
    }

    const predictor = this.predictors.get(dimension)!;
    const threshold = this.thresholds.get(dimension)!;
    const count = this.counts.get(dimension)! + 1;
    this.counts.set(dimension, count);

    // Calculate prediction error
    const error = predictor.update(value);

    // Update error statistics (online Welford algorithm)
    const oldMean = this.errorMean.get(dimension)!;
    const newMean = oldMean + (error - oldMean) / count;
    const oldVar = this.errorVar.get(dimension)!;
    const newVar = count > 1
      ? oldVar + ((error - oldMean) * (error - newMean) - oldVar) / count
      : 1;

    this.errorMean.set(dimension, newMean);
    this.errorVar.set(dimension, Math.max(0.001, newVar));

    // Calculate z-score
    const std = Math.sqrt(this.errorVar.get(dimension)!);
    const zscore = std > 0 ? (error - newMean) / std : 0;

    // Surprise = normalized prediction error squared
    const surprise = 0.5 * zscore * zscore;

    // Update adaptive threshold
    const currentThreshold = threshold.update(surprise);

    return {
      surprise,
      threshold: currentThreshold,
      keep: surprise > currentThreshold,
      zscore,
    };
  }

  reset(): void {
    this.predictors.clear();
    this.thresholds.clear();
    this.errorMean.clear();
    this.errorVar.clear();
    this.counts.clear();
  }
}

// ============================================================================
// Surprise Filter
// ============================================================================

export interface FilterConfig {
  thresholdK: number;
  warmupSamples: number;
  alpha: number;
}

export interface FilterResult {
  keep: boolean;
  totalSurprise: number;
  dimensions: Record<string, SurpriseResult>;
  reason: 'warmup' | 'surprising' | 'expected' | 'unknown';
}

export class SurpriseFilter {
  private calculator: SurpriseCalculator;
  private sampleCount = 0;
  private config: FilterConfig;

  constructor(config: Partial<FilterConfig> = {}) {
    this.config = {
      thresholdK: 2.0,
      warmupSamples: 10,
      alpha: 0.3,
      ...config,
    };
    this.calculator = new SurpriseCalculator(this.config.alpha, this.config.thresholdK);
  }

  filter(record: DataRecord): FilterResult {
    this.sampleCount++;

    // Warmup period - keep all data
    if (this.sampleCount < this.config.warmupSamples) {
      return {
        keep: true,
        totalSurprise: 0,
        dimensions: {},
        reason: 'warmup',
      };
    }

    // Extract values from record
    const values = this.extractValues(record);
    if (Object.keys(values).length === 0) {
      return {
        keep: true,
        totalSurprise: 0,
        dimensions: {},
        reason: 'unknown',
      };
    }

    // Calculate surprise for each dimension
    const dimensions: Record<string, SurpriseResult> = {};
    let totalSurprise = 0;
    let anyKeep = false;

    for (const [dim, value] of Object.entries(values)) {
      const result = this.calculator.calculate(dim, value);
      dimensions[dim] = result;
      totalSurprise += result.surprise;
      if (result.keep) anyKeep = true;
    }

    return {
      keep: anyKeep,
      totalSurprise,
      dimensions,
      reason: anyKeep ? 'surprising' : 'expected',
    };
  }

  filterBatch(records: DataRecord[]): {
    kept: DataRecord[];
    dropped: DataRecord[];
    stats: {
      total: number;
      kept: number;
      dropped: number;
      filterRate: number;
      avgSurprise: number;
    };
  } {
    const kept: DataRecord[] = [];
    const dropped: DataRecord[] = [];
    let totalSurprise = 0;

    for (const record of records) {
      const result = this.filter(record);
      totalSurprise += result.totalSurprise;

      if (result.keep) {
        kept.push(record);
      } else {
        dropped.push(record);
      }
    }

    return {
      kept,
      dropped,
      stats: {
        total: records.length,
        kept: kept.length,
        dropped: dropped.length,
        filterRate: records.length > 0 ? dropped.length / records.length : 0,
        avgSurprise: records.length > 0 ? totalSurprise / records.length : 0,
      },
    };
  }

  private extractValues(record: DataRecord): Record<string, number> {
    const values: Record<string, number> = {};

    if (typeof record.value === 'number') {
      values[record.type] = record.value;
    } else if (Array.isArray(record.value)) {
      record.value.forEach((v, i) => {
        values[`${record.type}_${i}`] = v;
      });
    } else if (typeof record.value === 'object') {
      for (const [k, v] of Object.entries(record.value)) {
        values[`${record.type}_${k}`] = v;
      }
    }

    return values;
  }

  reset(): void {
    this.calculator.reset();
    this.sampleCount = 0;
  }
}

// ============================================================================
// Export
// ============================================================================

export function createSurpriseFilter(config?: Partial<FilterConfig>): SurpriseFilter {
  return new SurpriseFilter(config);
}
