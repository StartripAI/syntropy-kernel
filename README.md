# Syntropy Kernel

**Domain-agnostic computational kernel applying first-principles physics to intelligent systems.**

A unified framework that answers four fundamental questions every data-driven system must face:

| Question | Physics Principle | Solution |
|----------|------------------|----------|
| **What to keep?** | Free Energy Principle | Only store "surprising" data |
| **How to store?** | Renormalization Group | Multi-scale compression |
| **When to compute?** | Continuous Dynamics | Adaptive computation |
| **Where to go?** | Least Action | Minimal interventions |

## Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              SYNTROPY KERNEL                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│   Raw Data Stream                                                           │
│         │                                                                   │
│         ▼                                                                   │
│   ┌─────────────────┐                                                       │
│   │    FILTERING    │  Free Energy Principle                                │
│   │                 │  "Is this data surprising enough to keep?"            │
│   │  Keep if: S > ε │  Result: 90-99% data reduction                       │
│   └────────┬────────┘                                                       │
│            │                                                                │
│            ▼                                                                │
│   ┌─────────────────┐                                                       │
│   │     STORAGE     │  Renormalization Group                                │
│   │                 │  "How do I store this efficiently?"                   │
│   │  Multi-level RG │  Result: 100-1000x compression                       │
│   └────────┬────────┘                                                       │
│            │                                                                │
│            ▼                                                                │
│   ┌─────────────────┐                                                       │
│   │    DYNAMICS     │  Closed-form Continuous (CfC)                         │
│   │                 │  "What is the current system state?"                  │
│   │  dx/dt = f(x,τ) │  Result: Handles any time gap correctly              │
│   └────────┬────────┘                                                       │
│            │                                                                │
│            ▼                                                                │
│   ┌─────────────────┐                                                       │
│   │   NAVIGATION    │  Least Action Principle                               │
│   │                 │  "What minimal intervention is needed?"               │
│   │  a* = argmin L  │  Result: Sparse, interpretable actions               │
│   └─────────────────┘                                                       │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Installation

```bash
npm install syntropy-kernel
```

## Quick Start

```typescript
import {
  createKernel,
  createHealthAdapter,
  createEnterpriseAdapter
} from 'syntropy-kernel';

// Create a kernel with domain adapter
const kernel = createKernel();
kernel.setAdapter(createHealthAdapter());

// Process streaming data
const result = kernel.process({
  id: 'reading_1',
  type: 'heart_rate',
  timestamp: Date.now() / 1000,
  value: 72,
});

console.log(`Kept: ${result.kept}, Surprise: ${result.surprise.toFixed(2)}`);

// Get current state estimate
const state = kernel.getState();
console.log('System state:', state?.dimensions);

// Plan intervention to reach optimal
const plan = kernel.planIntervention();
console.log(`Recommended ${plan?.sparsity} actions`);
for (const action of plan?.actions || []) {
  console.log(`  ${action.priority}. ${action.action.name}`);
}

// Get statistics
const stats = kernel.getStats();
console.log(`Filter rate: ${(stats.filterRate * 100).toFixed(1)}%`);
```

## Domain Adapters

The kernel is domain-agnostic. Adapters define domain-specific:
- **Entropy calculation**: What does "disorder" mean?
- **Optimal state**: What is the ideal system state?
- **Actions**: What interventions are available?

### Built-in Adapters

| Adapter | Use Case | Entropy Definition |
|---------|----------|-------------------|
| `HealthAdapter` | Wellness, fitness | Physiological disorder |
| `EnterpriseAdapter` | Data platforms | Quality degradation |
| `FinanceAdapter` | Risk management | Volatility, concentration |
| `IoTAdapter` | Edge devices | Power, signal noise |

### Custom Adapter

```typescript
import { DomainAdapter, DataRecord, SystemState, Action } from 'syntropy-kernel';

class CustomAdapter implements DomainAdapter<MyData> {
  name = 'custom';

  toRecord(data: MyData): DataRecord { /* ... */ }
  fromRecord(record: DataRecord): MyData { /* ... */ }
  calculateEntropy(state: SystemState): number { /* ... */ }
  getOptimalState(): SystemState { /* ... */ }
  getActions(): Action[] { /* ... */ }
}

kernel.setAdapter(new CustomAdapter());
```

## Core Components

### Surprise Filter

Only keeps data that your model couldn't predict:

```typescript
import { createSurpriseFilter } from 'syntropy-kernel';

const filter = createSurpriseFilter({ thresholdK: 2.0 });

const result = filter.filterBatch(records);
console.log(`Kept ${result.stats.kept} of ${result.stats.total}`);
console.log(`Filter rate: ${(result.stats.filterRate * 100).toFixed(1)}%`);
```

### Continuous Dynamics (CfC)

Handles non-uniform time sampling correctly:

```typescript
import { createStateEstimator } from 'syntropy-kernel';

const estimator = createStateEstimator({
  dimensions: [
    { name: 'primary', tauMin: 1, tauMax: 3600 },
    { name: 'secondary', tauMin: 60, tauMax: 86400 },
  ],
});

// Update with any time gap - physics handles it correctly
const state = estimator.update({ primary: 0.5, secondary: 0.3 }, timestamp);

// Predict future state
const future = estimator.predict(timestamp + 3600);
```

### Intervention Planner

Finds minimal actions for maximum impact:

```typescript
import { createInterventionPlanner } from 'syntropy-kernel';

const planner = createInterventionPlanner({ lambda: 0.1 });
planner.setActions(adapter.getActions());

const plan = planner.plan(currentState, targetState);
console.log(`${plan.sparsity} actions, expected gap: ${plan.expectedGap.toFixed(3)}`);
```

### Multi-Level Storage

Renormalization Group coarse-graining:

```typescript
import { createMultiLevelStorage } from 'syntropy-kernel';

const storage = createMultiLevelStorage({
  levels: [
    { name: 'micro', resolution: 1, retention: 86400, aggregation: 'mean' },
    { name: 'meso', resolution: 60, retention: 31536000, aggregation: 'mean' },
    { name: 'macro', resolution: 3600, retention: -1, aggregation: 'mean' },
  ],
});

// Store at all levels automatically
storage.storeRecord(record);

// Query with auto-selected resolution
const data = storage.query(startTime, endTime);
```

## Performance Targets

| Metric | Target |
|--------|--------|
| Filter rate | >90% |
| Compression | >100x |
| Latency | <10ms |
| Memory | <50MB |

## Theoretical Foundations

- **Free Energy Principle** (Karl Friston): Biological systems minimize surprise
- **Renormalization Group** (Kenneth Wilson): Systems look similar at different scales
- **Liquid Time-Constant Networks** (Ramin Hasani): Continuous, input-dependent dynamics
- **Principle of Least Action** (Lagrange): Nature follows paths of minimal action

## License

MIT License

## Contributing

Contributions welcome. Please open an issue first to discuss changes.
