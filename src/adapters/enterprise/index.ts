/**
 * Syntropy Kernel - Enterprise Data Adapter
 *
 * Applies the kernel to enterprise data platform use cases.
 * Entropy = data quality degradation, query inefficiency
 * Optimal = clean, fast, consistent data
 */

import { DomainAdapter, DataRecord, SystemState, Action } from '../../core/types';

// ============================================================================
// Enterprise-Specific Types
// ============================================================================

export interface EnterpriseMetric {
  type: 'query_latency' | 'data_quality' | 'cache_hit' | 'error_rate' | 'throughput' | 'storage_cost';
  value: number;
  timestamp: number;
  source?: string;
  tags?: Record<string, string>;
}

// ============================================================================
// Enterprise Adapter
// ============================================================================

export class EnterpriseAdapter implements DomainAdapter<EnterpriseMetric> {
  name = 'enterprise';

  toRecord(data: EnterpriseMetric): DataRecord {
    return {
      id: `enterprise_${data.type}_${data.timestamp}`,
      type: data.type,
      timestamp: data.timestamp,
      value: data.value,
      metadata: {
        source: data.source,
        tags: data.tags,
      },
    };
  }

  fromRecord(record: DataRecord): EnterpriseMetric {
    return {
      type: record.type as EnterpriseMetric['type'],
      value: record.value as number,
      timestamp: record.timestamp,
      source: record.metadata?.source,
      tags: record.metadata?.tags,
    };
  }

  calculateEntropy(state: SystemState): number {
    const dims = state.dimensions;
    let entropy = 0;

    // Query latency: lower is better
    if ('latency' in dims) {
      entropy += Math.max(0, dims.latency) * 0.3;
    }

    // Data quality: higher is better
    if ('quality' in dims) {
      entropy += (1 - Math.max(0, dims.quality)) * 0.25;
    }

    // Cache hit rate: higher is better
    if ('cache' in dims) {
      entropy += (1 - Math.max(0, dims.cache)) * 0.15;
    }

    // Error rate: lower is better
    if ('errors' in dims) {
      entropy += Math.max(0, dims.errors) * 0.2;
    }

    // Cost efficiency: higher is better
    if ('cost_efficiency' in dims) {
      entropy += (1 - Math.max(0, dims.cost_efficiency)) * 0.1;
    }

    return Math.min(1, entropy);
  }

  getOptimalState(): SystemState {
    return {
      timestamp: Date.now() / 1000,
      dimensions: {
        latency: 0.1,        // Low latency
        quality: 0.95,       // High quality
        cache: 0.8,          // Good cache hit rate
        errors: 0.01,        // Very low error rate
        throughput: 0.8,     // High throughput
        cost_efficiency: 0.7, // Good cost efficiency
      },
      confidence: {
        latency: 1,
        quality: 1,
        cache: 1,
        errors: 1,
        throughput: 1,
        cost_efficiency: 1,
      },
    };
  }

  getActions(): Action[] {
    return [
      {
        id: 'add_index',
        name: 'Add database index',
        category: 'performance',
        cost: 0.3,
        effects: [
          { dimension: 'latency', magnitude: -0.3, confidence: 0.8, delay: 60 },
          { dimension: 'cache', magnitude: 0.1, confidence: 0.6, delay: 120 },
        ],
      },
      {
        id: 'run_validation',
        name: 'Run data validation',
        category: 'quality',
        cost: 0.2,
        effects: [
          { dimension: 'quality', magnitude: 0.15, confidence: 0.9, delay: 300 },
          { dimension: 'errors', magnitude: -0.1, confidence: 0.7, delay: 300 },
        ],
      },
      {
        id: 'scale_out',
        name: 'Scale out cluster',
        category: 'infrastructure',
        cost: 0.5,
        effects: [
          { dimension: 'throughput', magnitude: 0.3, confidence: 0.85, delay: 300 },
          { dimension: 'latency', magnitude: -0.2, confidence: 0.7, delay: 300 },
          { dimension: 'cost_efficiency', magnitude: -0.2, confidence: 0.9, delay: 0 },
        ],
      },
      {
        id: 'enable_caching',
        name: 'Enable query caching',
        category: 'performance',
        cost: 0.15,
        effects: [
          { dimension: 'cache', magnitude: 0.3, confidence: 0.8, delay: 60 },
          { dimension: 'latency', magnitude: -0.15, confidence: 0.7, delay: 60 },
        ],
      },
      {
        id: 'compress_cold_data',
        name: 'Compress cold data',
        category: 'cost',
        cost: 0.25,
        effects: [
          { dimension: 'cost_efficiency', magnitude: 0.25, confidence: 0.85, delay: 1800 },
        ],
      },
      {
        id: 'quarantine_bad_data',
        name: 'Quarantine invalid records',
        category: 'quality',
        cost: 0.1,
        effects: [
          { dimension: 'quality', magnitude: 0.2, confidence: 0.9, delay: 60 },
          { dimension: 'errors', magnitude: -0.15, confidence: 0.8, delay: 60 },
        ],
      },
    ];
  }
}

// ============================================================================
// Export
// ============================================================================

export function createEnterpriseAdapter(): EnterpriseAdapter {
  return new EnterpriseAdapter();
}
