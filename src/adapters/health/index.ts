/**
 * Syntropy Kernel - Health Domain Adapter
 *
 * Applies the kernel to health/wellness use cases.
 * Entropy = physiological + psychological disorder
 * Optimal = flow state, wellbeing
 */

import { DomainAdapter, DataRecord, SystemState, Action } from '../../core/types';

// ============================================================================
// Health-Specific Types
// ============================================================================

export interface HealthData {
  type: 'heart_rate' | 'steps' | 'sleep' | 'stress' | 'activity' | 'nutrition';
  value: number;
  timestamp: number;
  unit?: string;
  source?: string;
}

// ============================================================================
// Health Adapter
// ============================================================================

export class HealthAdapter implements DomainAdapter<HealthData> {
  name = 'health';

  toRecord(data: HealthData): DataRecord {
    return {
      id: `health_${data.type}_${data.timestamp}`,
      type: data.type,
      timestamp: data.timestamp,
      value: data.value,
      metadata: {
        unit: data.unit,
        source: data.source,
      },
    };
  }

  fromRecord(record: DataRecord): HealthData {
    return {
      type: record.type as HealthData['type'],
      value: record.value as number,
      timestamp: record.timestamp,
      unit: record.metadata?.unit,
      source: record.metadata?.source,
    };
  }

  calculateEntropy(state: SystemState): number {
    // Health entropy: deviation from optimal ranges
    const dims = state.dimensions;
    let entropy = 0;

    // Heart rate: optimal around 60-70 resting
    if ('cardiovascular' in dims) {
      entropy += Math.abs(dims.cardiovascular - 0.5) * 0.3;
    }

    // Stress: optimal is low
    if ('stress' in dims) {
      entropy += Math.max(0, dims.stress) * 0.25;
    }

    // Energy: optimal is moderate-high
    if ('energy' in dims) {
      entropy += Math.abs(dims.energy - 0.7) * 0.2;
    }

    // Recovery: optimal is high
    if ('recovery' in dims) {
      entropy += (1 - Math.max(0, dims.recovery)) * 0.15;
    }

    // Sleep: optimal is consistent
    if ('sleep' in dims) {
      entropy += Math.abs(dims.sleep - 0.8) * 0.1;
    }

    return Math.min(1, entropy);
  }

  getOptimalState(): SystemState {
    return {
      timestamp: Date.now() / 1000,
      dimensions: {
        cardiovascular: 0.6,
        stress: 0.2,
        energy: 0.7,
        recovery: 0.8,
        sleep: 0.85,
        activity: 0.6,
        metabolic: 0.5,
      },
      confidence: {
        cardiovascular: 1,
        stress: 1,
        energy: 1,
        recovery: 1,
        sleep: 1,
        activity: 1,
        metabolic: 1,
      },
    };
  }

  getActions(): Action[] {
    return [
      {
        id: 'walk_15min',
        name: '15-minute walk',
        category: 'activity',
        cost: 0.2,
        effects: [
          { dimension: 'cardiovascular', magnitude: 0.2, confidence: 0.9, delay: 300 },
          { dimension: 'energy', magnitude: 0.15, confidence: 0.8, delay: 900 },
          { dimension: 'stress', magnitude: -0.15, confidence: 0.7, delay: 600 },
        ],
      },
      {
        id: 'meditation_10min',
        name: '10-minute meditation',
        category: 'stress',
        cost: 0.15,
        effects: [
          { dimension: 'stress', magnitude: -0.3, confidence: 0.85, delay: 300 },
          { dimension: 'energy', magnitude: 0.1, confidence: 0.6, delay: 600 },
        ],
      },
      {
        id: 'sleep_8hr',
        name: 'Full night sleep',
        category: 'recovery',
        cost: 0.1,
        effects: [
          { dimension: 'energy', magnitude: 0.7, confidence: 0.9, delay: 28800 },
          { dimension: 'recovery', magnitude: 0.8, confidence: 0.9, delay: 28800 },
          { dimension: 'stress', magnitude: -0.4, confidence: 0.8, delay: 28800 },
        ],
      },
      {
        id: 'hydrate',
        name: 'Drink water',
        category: 'nutrition',
        cost: 0.02,
        effects: [
          { dimension: 'energy', magnitude: 0.05, confidence: 0.7, delay: 900 },
          { dimension: 'metabolic', magnitude: 0.03, confidence: 0.6, delay: 1800 },
        ],
      },
      {
        id: 'breathwork_5min',
        name: '5-minute breathwork',
        category: 'stress',
        cost: 0.05,
        effects: [
          { dimension: 'stress', magnitude: -0.2, confidence: 0.9, delay: 120 },
          { dimension: 'cardiovascular', magnitude: -0.05, confidence: 0.8, delay: 120 },
        ],
      },
    ];
  }
}

// ============================================================================
// Export
// ============================================================================

export function createHealthAdapter(): HealthAdapter {
  return new HealthAdapter();
}
