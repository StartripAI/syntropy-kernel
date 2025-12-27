/**
 * Syntropy Kernel
 *
 * Domain-agnostic computational kernel applying first-principles physics
 * to build intelligent, adaptive systems.
 *
 * Core Principles:
 * - Free Energy Principle: Only process surprising data
 * - Renormalization Group: Multi-scale storage and aggregation
 * - Continuous Dynamics: Handle non-uniform time sampling
 * - Least Action: Minimal interventions for maximum impact
 */

// Core Types
export * from './core/types';

// Physics Modules
export * from './core/physics/surprise-filter';
export * from './core/physics/continuous-dynamics';
export * from './core/physics/intervention-planner';

// Storage
export * from './core/storage/multi-level-storage';

// Main Kernel
export * from './core/kernel';

// Domain Adapters
export { HealthAdapter, createHealthAdapter } from './adapters/health';
export { EnterpriseAdapter, createEnterpriseAdapter } from './adapters/enterprise';
export { FinanceAdapter, createFinanceAdapter } from './adapters/finance';
export { IoTAdapter, createIoTAdapter } from './adapters/iot';

// Version
export const VERSION = '1.0.0';
