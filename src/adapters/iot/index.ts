/**
 * Syntropy Kernel - IoT/Edge Domain Adapter
 *
 * Applies the kernel to IoT and edge computing use cases.
 * Entropy = sensor noise, power drain, network congestion
 * Optimal = low power, high signal quality, efficient transmission
 */

import { DomainAdapter, DataRecord, SystemState, Action } from '../../core/types';

// ============================================================================
// IoT-Specific Types
// ============================================================================

export interface IoTMetric {
  type: 'temperature' | 'humidity' | 'pressure' | 'motion' | 'power' | 'signal' | 'latency';
  value: number;
  timestamp: number;
  deviceId: string;
  unit?: string;
}

// ============================================================================
// IoT Adapter
// ============================================================================

export class IoTAdapter implements DomainAdapter<IoTMetric> {
  name = 'iot';

  toRecord(data: IoTMetric): DataRecord {
    return {
      id: `iot_${data.deviceId}_${data.type}_${data.timestamp}`,
      type: data.type,
      timestamp: data.timestamp,
      value: data.value,
      metadata: {
        deviceId: data.deviceId,
        unit: data.unit,
      },
    };
  }

  fromRecord(record: DataRecord): IoTMetric {
    return {
      type: record.type as IoTMetric['type'],
      value: record.value as number,
      timestamp: record.timestamp,
      deviceId: record.metadata?.deviceId || 'unknown',
      unit: record.metadata?.unit,
    };
  }

  calculateEntropy(state: SystemState): number {
    const dims = state.dimensions;
    let entropy = 0;

    // Power consumption: lower is better
    if ('power' in dims) {
      entropy += Math.max(0, dims.power) * 0.3;
    }

    // Signal quality: higher is better
    if ('signal_quality' in dims) {
      entropy += (1 - Math.max(0, dims.signal_quality)) * 0.25;
    }

    // Network latency: lower is better
    if ('latency' in dims) {
      entropy += Math.max(0, dims.latency) * 0.2;
    }

    // Sensor accuracy: higher is better
    if ('accuracy' in dims) {
      entropy += (1 - Math.max(0, dims.accuracy)) * 0.15;
    }

    // Battery level: higher is better
    if ('battery' in dims) {
      entropy += (1 - Math.max(0, dims.battery)) * 0.1;
    }

    return Math.min(1, entropy);
  }

  getOptimalState(): SystemState {
    return {
      timestamp: Date.now() / 1000,
      dimensions: {
        power: 0.1,           // Very low power
        signal_quality: 0.9,  // High signal quality
        latency: 0.1,         // Low latency
        accuracy: 0.95,       // High accuracy
        battery: 0.8,         // Good battery level
        bandwidth: 0.3,       // Efficient bandwidth use
        temperature: 0.5,     // Normal operating temp
      },
      confidence: {
        power: 1,
        signal_quality: 1,
        latency: 1,
        accuracy: 1,
        battery: 1,
        bandwidth: 1,
        temperature: 1,
      },
    };
  }

  getActions(): Action[] {
    return [
      {
        id: 'reduce_sampling',
        name: 'Reduce sampling rate',
        category: 'power',
        cost: 0.05,
        effects: [
          { dimension: 'power', magnitude: -0.2, confidence: 0.9, delay: 0 },
          { dimension: 'accuracy', magnitude: -0.1, confidence: 0.7, delay: 0 },
          { dimension: 'bandwidth', magnitude: -0.15, confidence: 0.8, delay: 0 },
        ],
      },
      {
        id: 'increase_sampling',
        name: 'Increase sampling rate',
        category: 'accuracy',
        cost: 0.1,
        effects: [
          { dimension: 'accuracy', magnitude: 0.15, confidence: 0.85, delay: 0 },
          { dimension: 'power', magnitude: 0.2, confidence: 0.9, delay: 0 },
          { dimension: 'bandwidth', magnitude: 0.2, confidence: 0.8, delay: 0 },
        ],
      },
      {
        id: 'sleep_mode',
        name: 'Enter sleep mode',
        category: 'power',
        cost: 0.02,
        effects: [
          { dimension: 'power', magnitude: -0.5, confidence: 0.95, delay: 0 },
          { dimension: 'latency', magnitude: 0.3, confidence: 0.8, delay: 0 },
        ],
      },
      {
        id: 'aggregate_data',
        name: 'Aggregate before send',
        category: 'network',
        cost: 0.1,
        effects: [
          { dimension: 'bandwidth', magnitude: -0.3, confidence: 0.9, delay: 60 },
          { dimension: 'latency', magnitude: 0.1, confidence: 0.7, delay: 0 },
          { dimension: 'power', magnitude: -0.1, confidence: 0.6, delay: 0 },
        ],
      },
      {
        id: 'calibrate_sensor',
        name: 'Calibrate sensor',
        category: 'accuracy',
        cost: 0.2,
        effects: [
          { dimension: 'accuracy', magnitude: 0.2, confidence: 0.85, delay: 300 },
        ],
      },
      {
        id: 'switch_network',
        name: 'Switch to backup network',
        category: 'network',
        cost: 0.15,
        effects: [
          { dimension: 'signal_quality', magnitude: 0.2, confidence: 0.7, delay: 30 },
          { dimension: 'latency', magnitude: -0.15, confidence: 0.6, delay: 30 },
        ],
      },
    ];
  }
}

// ============================================================================
// Export
// ============================================================================

export function createIoTAdapter(): IoTAdapter {
  return new IoTAdapter();
}
