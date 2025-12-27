/**
 * Syntropy Kernel - Multi-Level Storage
 *
 * Implements Renormalization Group coarse-graining for efficient storage.
 * Data at different time scales follows the same dynamics, just coarser.
 *
 * Levels:
 * - Micro: High resolution, short retention (hot)
 * - Meso: Medium resolution, medium retention (warm)
 * - Macro: Low resolution, permanent retention (cold)
 */

import { DataRecord } from '../types';

// ============================================================================
// Configuration
// ============================================================================

export interface StorageLevel {
  name: string;
  resolution: number;      // seconds per data point
  retention: number;       // seconds to keep, -1 for forever
  aggregation: 'mean' | 'max' | 'min' | 'sum' | 'last';
}

export interface StorageConfig {
  levels: StorageLevel[];
  maxBufferSize: number;
}

export const DEFAULT_STORAGE_CONFIG: StorageConfig = {
  levels: [
    { name: 'micro', resolution: 1, retention: 86400, aggregation: 'mean' },
    { name: 'meso', resolution: 60, retention: 31536000, aggregation: 'mean' },
    { name: 'macro', resolution: 3600, retention: -1, aggregation: 'mean' },
  ],
  maxBufferSize: 10000,
};

// ============================================================================
// RG Transform (Coarse-Graining)
// ============================================================================

export class RGTransform {
  constructor(
    private blockSize: number,
    private method: 'mean' | 'max' | 'min' | 'sum' | 'last' = 'mean'
  ) {}

  transform(values: number[]): number {
    if (values.length === 0) return 0;

    switch (this.method) {
      case 'mean':
        return values.reduce((a, b) => a + b, 0) / values.length;
      case 'max':
        return Math.max(...values);
      case 'min':
        return Math.min(...values);
      case 'sum':
        return values.reduce((a, b) => a + b, 0);
      case 'last':
        return values[values.length - 1];
      default:
        return values.reduce((a, b) => a + b, 0) / values.length;
    }
  }
}

// ============================================================================
// Level Buffer
// ============================================================================

interface BufferEntry {
  timestamp: number;
  values: Record<string, number[]>;
}

class LevelBuffer {
  private entries: BufferEntry[] = [];
  private currentBucket: BufferEntry | null = null;

  constructor(
    private resolution: number,
    private retention: number,
    private aggregation: 'mean' | 'max' | 'min' | 'sum' | 'last',
    private maxSize: number
  ) {}

  add(timestamp: number, dimension: string, value: number): void {
    const bucketTime = Math.floor(timestamp / this.resolution) * this.resolution;

    if (!this.currentBucket || this.currentBucket.timestamp !== bucketTime) {
      // Finalize current bucket
      if (this.currentBucket) {
        this.entries.push(this.currentBucket);
      }
      this.currentBucket = { timestamp: bucketTime, values: {} };
    }

    if (!this.currentBucket.values[dimension]) {
      this.currentBucket.values[dimension] = [];
    }
    this.currentBucket.values[dimension].push(value);

    // Cleanup old entries
    this.cleanup(timestamp);
  }

  getAggregated(): Array<{ timestamp: number; values: Record<string, number> }> {
    const transform = new RGTransform(1, this.aggregation);
    const result: Array<{ timestamp: number; values: Record<string, number> }> = [];

    for (const entry of this.entries) {
      const aggregated: Record<string, number> = {};
      for (const [dim, values] of Object.entries(entry.values)) {
        aggregated[dim] = transform.transform(values);
      }
      result.push({ timestamp: entry.timestamp, values: aggregated });
    }

    return result;
  }

  query(startTime: number, endTime: number): Array<{ timestamp: number; values: Record<string, number> }> {
    return this.getAggregated().filter(
      e => e.timestamp >= startTime && e.timestamp <= endTime
    );
  }

  getLatest(n: number = 1): Array<{ timestamp: number; values: Record<string, number> }> {
    const aggregated = this.getAggregated();
    return aggregated.slice(-n);
  }

  private cleanup(currentTime: number): void {
    if (this.retention < 0) return; // Keep forever

    const cutoff = currentTime - this.retention;
    this.entries = this.entries.filter(e => e.timestamp > cutoff);

    // Also limit by size
    if (this.entries.length > this.maxSize) {
      this.entries = this.entries.slice(-this.maxSize);
    }
  }
}

// ============================================================================
// Multi-Level Storage
// ============================================================================

export class MultiLevelStorage {
  private levels: Map<string, LevelBuffer> = new Map();
  private config: StorageConfig;

  constructor(config: Partial<StorageConfig> = {}) {
    this.config = { ...DEFAULT_STORAGE_CONFIG, ...config };

    for (const level of this.config.levels) {
      this.levels.set(
        level.name,
        new LevelBuffer(level.resolution, level.retention, level.aggregation, this.config.maxBufferSize)
      );
    }
  }

  /**
   * Store a value at all appropriate levels
   */
  store(timestamp: number, dimension: string, value: number): void {
    for (const buffer of this.levels.values()) {
      buffer.add(timestamp, dimension, value);
    }
  }

  /**
   * Store a record
   */
  storeRecord(record: DataRecord): void {
    const timestamp = record.timestamp;

    if (typeof record.value === 'number') {
      this.store(timestamp, record.type, record.value);
    } else if (Array.isArray(record.value)) {
      record.value.forEach((v, i) => {
        this.store(timestamp, `${record.type}_${i}`, v);
      });
    } else if (typeof record.value === 'object') {
      for (const [k, v] of Object.entries(record.value)) {
        this.store(timestamp, `${record.type}_${k}`, v);
      }
    }
  }

  /**
   * Query data from appropriate level based on time range
   */
  query(
    startTime: number,
    endTime: number,
    resolution?: string
  ): Array<{ timestamp: number; values: Record<string, number> }> {
    // Auto-select resolution based on query range
    if (!resolution) {
      const duration = endTime - startTime;
      if (duration < 86400) {
        resolution = 'micro';
      } else if (duration < 31536000) {
        resolution = 'meso';
      } else {
        resolution = 'macro';
      }
    }

    const buffer = this.levels.get(resolution);
    if (!buffer) {
      // Fallback to first available
      const firstBuffer = this.levels.values().next().value;
      return firstBuffer ? firstBuffer.query(startTime, endTime) : [];
    }

    return buffer.query(startTime, endTime);
  }

  /**
   * Get latest data points
   */
  getLatest(n: number = 1, level: string = 'micro'): Array<{ timestamp: number; values: Record<string, number> }> {
    const buffer = this.levels.get(level);
    return buffer ? buffer.getLatest(n) : [];
  }

  /**
   * Get storage statistics
   */
  getStats(): Record<string, { entries: number; resolution: number }> {
    const stats: Record<string, { entries: number; resolution: number }> = {};

    for (const levelConfig of this.config.levels) {
      const buffer = this.levels.get(levelConfig.name);
      stats[levelConfig.name] = {
        entries: buffer ? buffer.getAggregated().length : 0,
        resolution: levelConfig.resolution,
      };
    }

    return stats;
  }
}

// ============================================================================
// Export
// ============================================================================

export function createMultiLevelStorage(config?: Partial<StorageConfig>): MultiLevelStorage {
  return new MultiLevelStorage(config);
}
