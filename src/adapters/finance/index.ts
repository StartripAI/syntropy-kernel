/**
 * Syntropy Kernel - Finance Domain Adapter
 *
 * Applies the kernel to financial risk management use cases.
 * Entropy = volatility, concentration, tail risk
 * Optimal = balanced exposure, controlled risk
 */

import { DomainAdapter, DataRecord, SystemState, Action } from '../../core/types';

// ============================================================================
// Finance-Specific Types
// ============================================================================

export interface FinanceMetric {
  type: 'volatility' | 'var' | 'sharpe' | 'drawdown' | 'concentration' | 'correlation';
  value: number;
  timestamp: number;
  asset?: string;
  portfolio?: string;
}

// ============================================================================
// Finance Adapter
// ============================================================================

export class FinanceAdapter implements DomainAdapter<FinanceMetric> {
  name = 'finance';

  toRecord(data: FinanceMetric): DataRecord {
    return {
      id: `finance_${data.type}_${data.timestamp}`,
      type: data.type,
      timestamp: data.timestamp,
      value: data.value,
      metadata: {
        asset: data.asset,
        portfolio: data.portfolio,
      },
    };
  }

  fromRecord(record: DataRecord): FinanceMetric {
    return {
      type: record.type as FinanceMetric['type'],
      value: record.value as number,
      timestamp: record.timestamp,
      asset: record.metadata?.asset,
      portfolio: record.metadata?.portfolio,
    };
  }

  calculateEntropy(state: SystemState): number {
    const dims = state.dimensions;
    let entropy = 0;

    // Volatility: lower is generally better (normalized)
    if ('volatility' in dims) {
      entropy += Math.max(0, dims.volatility) * 0.25;
    }

    // VaR: lower exposure is better
    if ('var_exposure' in dims) {
      entropy += Math.max(0, dims.var_exposure) * 0.25;
    }

    // Concentration: lower is better (diversification)
    if ('concentration' in dims) {
      entropy += Math.max(0, dims.concentration) * 0.2;
    }

    // Drawdown: lower is better
    if ('drawdown' in dims) {
      entropy += Math.max(0, dims.drawdown) * 0.2;
    }

    // Correlation breakdown: deviation from expected
    if ('correlation_stress' in dims) {
      entropy += Math.max(0, dims.correlation_stress) * 0.1;
    }

    return Math.min(1, entropy);
  }

  getOptimalState(): SystemState {
    return {
      timestamp: Date.now() / 1000,
      dimensions: {
        volatility: 0.15,        // Moderate volatility
        var_exposure: 0.05,      // Low VaR
        sharpe: 0.8,             // Good risk-adjusted returns
        concentration: 0.2,      // Well diversified
        drawdown: 0.1,           // Limited drawdown
        correlation_stress: 0.1, // Stable correlations
        leverage: 0.3,           // Moderate leverage
      },
      confidence: {
        volatility: 1,
        var_exposure: 1,
        sharpe: 1,
        concentration: 1,
        drawdown: 1,
        correlation_stress: 1,
        leverage: 1,
      },
    };
  }

  getActions(): Action[] {
    return [
      {
        id: 'reduce_position',
        name: 'Reduce position size',
        category: 'risk',
        cost: 0.1,
        effects: [
          { dimension: 'var_exposure', magnitude: -0.15, confidence: 0.9, delay: 0 },
          { dimension: 'concentration', magnitude: -0.1, confidence: 0.8, delay: 0 },
          { dimension: 'sharpe', magnitude: -0.05, confidence: 0.6, delay: 0 },
        ],
      },
      {
        id: 'buy_hedge',
        name: 'Buy protective hedge',
        category: 'hedging',
        cost: 0.25,
        effects: [
          { dimension: 'var_exposure', magnitude: -0.2, confidence: 0.85, delay: 0 },
          { dimension: 'drawdown', magnitude: -0.15, confidence: 0.8, delay: 0 },
          { dimension: 'sharpe', magnitude: -0.1, confidence: 0.7, delay: 0 },
        ],
      },
      {
        id: 'diversify',
        name: 'Diversify holdings',
        category: 'allocation',
        cost: 0.2,
        effects: [
          { dimension: 'concentration', magnitude: -0.25, confidence: 0.9, delay: 86400 },
          { dimension: 'correlation_stress', magnitude: -0.1, confidence: 0.7, delay: 86400 },
        ],
      },
      {
        id: 'reduce_leverage',
        name: 'Reduce leverage',
        category: 'risk',
        cost: 0.15,
        effects: [
          { dimension: 'leverage', magnitude: -0.2, confidence: 0.95, delay: 0 },
          { dimension: 'var_exposure', magnitude: -0.1, confidence: 0.8, delay: 0 },
          { dimension: 'volatility', magnitude: -0.05, confidence: 0.7, delay: 0 },
        ],
      },
      {
        id: 'rebalance',
        name: 'Rebalance portfolio',
        category: 'allocation',
        cost: 0.15,
        effects: [
          { dimension: 'concentration', magnitude: -0.15, confidence: 0.85, delay: 3600 },
          { dimension: 'sharpe', magnitude: 0.05, confidence: 0.6, delay: 86400 },
        ],
      },
      {
        id: 'increase_cash',
        name: 'Move to cash',
        category: 'defensive',
        cost: 0.1,
        effects: [
          { dimension: 'volatility', magnitude: -0.2, confidence: 0.9, delay: 0 },
          { dimension: 'var_exposure', magnitude: -0.15, confidence: 0.9, delay: 0 },
          { dimension: 'sharpe', magnitude: -0.15, confidence: 0.8, delay: 0 },
        ],
      },
    ];
  }
}

// ============================================================================
// Export
// ============================================================================

export function createFinanceAdapter(): FinanceAdapter {
  return new FinanceAdapter();
}
