import type { Experiment, ServiceId } from './schema';

export const STEP = 0.25;
export const DURATION = 60;
export const ENGINE_VERSION = '1.0.0';
export const services: {
  id: ServiceId;
  label: string;
  detail: string;
  capacity: number;
  latency: number;
  x: number;
  y: number;
  dependencies: { id: ServiceId; weight: number }[];
}[] = [
  {
    id: 'gateway',
    label: 'API gateway',
    detail: 'The front door',
    capacity: 800,
    latency: 8,
    x: 100,
    y: 210,
    dependencies: [
      { id: 'checkout', weight: 0.65 },
      { id: 'catalogue', weight: 0.35 },
    ],
  },
  {
    id: 'checkout',
    label: 'Checkout',
    detail: 'Order orchestration',
    capacity: 260,
    latency: 30,
    x: 360,
    y: 120,
    dependencies: [
      { id: 'payments', weight: 0.9 },
      { id: 'inventory', weight: 1 },
    ],
  },
  {
    id: 'catalogue',
    label: 'Catalogue',
    detail: 'Product discovery',
    capacity: 320,
    latency: 20,
    x: 360,
    y: 330,
    dependencies: [{ id: 'recommendations', weight: 0.6 }],
  },
  {
    id: 'payments',
    label: 'Payments',
    detail: 'Payment processing',
    capacity: 180,
    latency: 45,
    x: 650,
    y: 70,
    dependencies: [],
  },
  {
    id: 'inventory',
    label: 'Inventory',
    detail: 'Stock reservation',
    capacity: 300,
    latency: 25,
    x: 650,
    y: 200,
    dependencies: [],
  },
  {
    id: 'recommendations',
    label: 'Recommendations',
    detail: 'Personalisation',
    capacity: 220,
    latency: 40,
    x: 650,
    y: 360,
    dependencies: [],
  },
];
export type ServiceSnapshot = {
  id: ServiceId;
  incoming: number;
  processed: number;
  dropped: number;
  queue: number;
  previousQueue: number;
  success: number;
  utilization: number;
  latency: number;
  circuit: 'closed' | 'open' | 'half-open';
  retries: number;
};
export type Frame = {
  time: number;
  successRate: number;
  latency: number;
  retryRate: number;
  faultActive: boolean;
  services: Record<ServiceId, ServiceSnapshot>;
};
export type Incident = {
  time: number;
  kind: 'fault' | 'recovery' | 'breaker' | 'overload';
  service: ServiceId;
  message: string;
};
export type Simulation = {
  engineVersion: string;
  frames: Frame[];
  events: Incident[];
  summary: {
    availability: number;
    failedRequests: number;
    totalRequests: number;
    peakLatency: number;
    retryAmplification: number;
    recoverySeconds: number | null;
  };
};

function random(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(1664525, value) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

/** Bounded, fixed-step fluid model. Units: requests, seconds, requests/second, milliseconds.
 * Fractional requests represent aggregate flow, not individual sampled requests.
 * Each service conserves: previousQueue + incoming = processed + dropped + queue.
 * Dependencies propagate successful-completion ratios in reverse topological order.
 */
export function simulate(config: Experiment): Simulation {
  const rng = random(config.seed);
  // Cohorts retain retry identity through queues; retries never receive a fresh attempt budget.
  const emptyCohorts = () => Array<number>(config.retries + 1).fill(0);
  const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);
  const state = Object.fromEntries(
    services.map((s) => [
      s.id,
      {
        queue: emptyCohorts(),
        pending: emptyCohorts(),
        badTicks: 0,
        openUntil: 0,
        overloaded: false,
      },
    ]),
  ) as Record<
    ServiceId,
    { queue: number[]; pending: number[]; badTicks: number; openUntil: number; overloaded: boolean }
  >;
  const frames: Frame[] = [];
  const events: Incident[] = [];
  let totalRequests = 0,
    failedRequests = 0,
    totalRetries = 0;
  const faultEnd = config.faultStart + config.faultDuration;
  for (let tick = 0; tick < DURATION / STEP; tick++) {
    const time = tick * STEP;
    const faultActive = time >= config.faultStart && time < faultEnd;
    const external =
      config.traffic *
      STEP *
      (0.97 + rng() * 0.06) *
      (faultActive && config.fault === 'surge' ? 3 : 1);
    const demand = Object.fromEntries(services.map((s) => [s.id, 0])) as Record<ServiceId, number>;
    demand.gateway = external;
    const snapshots = {} as Record<ServiceId, ServiceSnapshot>;
    const cohorts = {} as Record<ServiceId, { processed: number[]; dropped: number[] }>;
    if (time === config.faultStart)
      events.push({
        time,
        kind: 'fault',
        service: config.target,
        message:
          config.fault === 'surge'
            ? 'Traffic surges to 3× baseline'
            : `${config.target}: ${config.fault === 'outage' ? 'capacity falls to zero' : 'capacity falls to 18%'}`,
      });
    if (time === faultEnd)
      events.push({
        time,
        kind: 'recovery',
        service: config.target,
        message: 'Fault lifted. Queues still need to drain.',
      });
    for (const service of services) {
      const local = state[service.id];
      const pending = sum(local.pending);
      const retry = config.retryBudget ? Math.min(pending, demand[service.id] * 0.15) : pending;
      const incoming = demand[service.id] + retry;
      totalRetries += retry;
      const previousQueue = sum(local.queue);
      const workByAttempt = local.queue.map(
        (queued, attempt) =>
          queued +
          (attempt === 0
            ? demand[service.id]
            : local.pending[attempt] * (pending > 0 ? retry / pending : 0)),
      );
      let circuit: ServiceSnapshot['circuit'] = 'closed';
      if (config.circuitBreaker && local.openUntil > time) circuit = 'open';
      else if (config.circuitBreaker && local.openUntil > 0) circuit = 'half-open';
      const impaired = faultActive && config.fault !== 'surge' && service.id === config.target;
      const capacity =
        service.capacity *
        (config.extraCapacity ? 1.6 : 1) *
        (impaired ? (config.fault === 'outage' ? 0 : 0.18) : 1);
      const available = capacity * STEP * (circuit === 'half-open' ? 0.1 : 1);
      const work = incoming + previousQueue;
      const processed = circuit === 'open' ? 0 : Math.min(work, available);
      const queue = circuit === 'open' ? 0 : Math.min(work - processed, service.capacity * 2);
      const dropped = Math.max(0, work - processed - queue);
      const latency =
        circuit === 'open'
          ? service.latency
          : Math.min(
              2500,
              service.latency + (capacity > 0 ? (queue / capacity) * 1000 : work > 0 ? 2500 : 0),
            );
      const utilization = available > 0 ? Math.min(1, work / available) : work > 0 ? 1 : 0;
      snapshots[service.id] = {
        id: service.id,
        incoming,
        previousQueue,
        processed,
        queue,
        dropped,
        success: 1,
        utilization,
        latency,
        circuit,
        retries: retry,
      };
      // Proportional fluid scheduling avoids allocating individual request objects.
      const share = work > 0 ? workByAttempt.map((value) => value / work) : emptyCohorts();
      local.queue = share.map((ratio) => ratio * queue);
      cohorts[service.id] = {
        processed: share.map((ratio) => ratio * processed),
        dropped: share.map((ratio) => ratio * dropped),
      };
      // Open circuits fail fast and generate no downstream calls.
      for (const dependency of service.dependencies)
        demand[dependency.id] += processed * dependency.weight;
      if (utilization >= 0.99 && !local.overloaded && time >= config.faultStart)
        events.push({
          time,
          kind: 'overload',
          service: service.id,
          message: `${service.label} reaches capacity`,
        });
      local.overloaded = utilization >= 0.99;
    }
    for (const service of [...services].reverse()) {
      const snapshot = snapshots[service.id];
      const local = state[service.id];
      const dependencySuccess = service.dependencies.reduce(
        (ratio, dep) => ratio * (1 - dep.weight * (1 - snapshots[dep.id].success)),
        1,
      );
      const timely = snapshot.latency >= 2500 ? 0 : 1;
      const completed = snapshot.processed * dependencySuccess * timely;
      const settled = snapshot.processed + snapshot.dropped;
      snapshot.success = settled > 0 ? completed / settled : snapshot.queue > 0 ? 0 : 1;
      local.pending = emptyCohorts();
      if (snapshot.circuit !== 'open')
        for (let attempt = 0; attempt < config.retries; attempt++) {
          local.pending[attempt + 1] =
            cohorts[service.id].processed[attempt] * (1 - dependencySuccess * timely) +
            cohorts[service.id].dropped[attempt];
        }
      snapshot.latency = Math.min(
        2500,
        snapshot.latency +
          Math.max(0, ...service.dependencies.map((dep) => snapshots[dep.id].latency)),
      );
      if (config.circuitBreaker && snapshot.circuit !== 'open') {
        local.badTicks =
          snapshot.success < 0.65 || snapshot.queue > service.capacity * 0.3
            ? local.badTicks + 1
            : 0;
        if (local.badTicks >= 3 || (snapshot.circuit === 'half-open' && snapshot.success < 0.8)) {
          local.openUntil = time + 4;
          local.badTicks = 0;
          events.push({
            time,
            kind: 'breaker',
            service: service.id,
            message: `${service.label}: circuit opens for 4s`,
          });
        } else if (snapshot.circuit === 'half-open') local.openUntil = 0;
      }
    }
    const gateway = snapshots.gateway;
    totalRequests += external;
    failedRequests += external * (1 - gateway.success);
    frames.push({
      time,
      successRate: gateway.success * 100,
      latency: gateway.latency,
      retryRate: Object.values(snapshots).reduce((sum, s) => sum + s.retries, 0) / STEP,
      faultActive,
      services: snapshots,
    });
  }
  // Recovery must stay above 99% for the remaining experiment, avoiding a one-tick false recovery.
  let recovery: number | null = null;
  for (let i = frames.length - 1; i >= faultEnd / STEP; i--) {
    if (frames[i].successRate < 99) break;
    recovery = frames[i].time - faultEnd;
  }
  return {
    engineVersion: ENGINE_VERSION,
    frames,
    events,
    summary: {
      availability: (1 - failedRequests / totalRequests) * 100,
      failedRequests: Math.round(failedRequests),
      totalRequests: Math.round(totalRequests),
      peakLatency: Math.max(...frames.map((f) => f.latency)),
      retryAmplification: 1 + totalRetries / totalRequests,
      recoverySeconds: recovery,
    },
  };
}
