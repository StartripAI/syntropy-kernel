/**
 * Syntropy Kernel - Core Types
 *
 * Domain-agnostic type definitions for the computational kernel.
 */

import { z } from 'zod';

// ============================================================================
// Timestamp & Source
// ============================================================================

export const TimestampSchema = z.object({
  datetime: z.string(),
  timezone: z.string().optional(),
  source: z.enum(['device', 'user', 'system', 'inferred']).default('system'),
});

export type Timestamp = z.infer<typeof TimestampSchema>;

export const DataSourceSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.string(),
  version: z.string().optional(),
});

export type DataSource = z.infer<typeof DataSourceSchema>;

// ============================================================================
// Generic Data Record
// ============================================================================

export interface DataRecord {
  id: string;
  type: string;
  timestamp: number;  // Unix timestamp in seconds
  value: number | number[] | Record<string, number>;
  metadata?: Record<string, any>;
  source?: DataSource;
}

// ============================================================================
// State Representation
// ============================================================================

export interface SystemState {
  timestamp: number;
  dimensions: Record<string, number>;
  confidence: Record<string, number>;
  entropy?: number;
}

// ============================================================================
// Action / Intervention
// ============================================================================

export interface Action {
  id: string;
  name: string;
  category: string;
  cost: number;           // Effort/resource cost (0-1)
  effects: ActionEffect[];
}

export interface ActionEffect {
  dimension: string;
  magnitude: number;      // Expected change (-1 to 1)
  confidence: number;     // Certainty (0-1)
  delay: number;          // Time until effect (seconds)
}

// ============================================================================
// Intervention Plan
// ============================================================================

export interface InterventionPlan {
  actions: Array<{
    action: Action;
    weight: number;
    priority: number;
  }>;
  expectedGap: number;
  totalCost: number;
  sparsity: number;  // Number of active actions
}

// ============================================================================
// Kernel Configuration
// ============================================================================

export interface KernelConfig {
  // Filtering (FEP)
  surpriseThreshold: number;
  adaptiveThreshold: boolean;
  emaAlpha: number;
  thresholdK: number;

  // Dynamics (CfC)
  tauMin: number;
  tauMax: number;
  stateDimensions: string[];

  // Navigation (Least Action)
  lambdaSparse: number;
  maxActions: number;

  // Storage (RG)
  storageLevels: Array<{
    name: string;
    resolution: number;  // seconds
    retention: number;   // seconds, -1 for forever
  }>;
}

export const DEFAULT_CONFIG: KernelConfig = {
  surpriseThreshold: 0.5,
  adaptiveThreshold: true,
  emaAlpha: 0.1,
  thresholdK: 2.0,

  tauMin: 0.05,
  tauMax: 86400,
  stateDimensions: ['primary', 'secondary', 'tertiary'],

  lambdaSparse: 0.1,
  maxActions: 5,

  storageLevels: [
    { name: 'micro', resolution: 1, retention: 86400 },
    { name: 'meso', resolution: 60, retention: 31536000 },
    { name: 'macro', resolution: 3600, retention: -1 },
  ],
};

// ============================================================================
// Domain Adapter Interface
// ============================================================================

export interface DomainAdapter<T = any> {
  name: string;

  // Convert domain data to generic record
  toRecord(data: T): DataRecord;

  // Convert generic record back to domain data
  fromRecord(record: DataRecord): T;

  // Define what "entropy" means in this domain
  calculateEntropy(state: SystemState): number;

  // Define the ideal/optimal state
  getOptimalState(): SystemState;

  // Get available actions for this domain
  getActions(): Action[];
}
