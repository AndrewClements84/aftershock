# Simulation model

Engine version 1.0.0 evaluates 60 seconds in 240 steps of 0.25 seconds. A frame timestamp identifies the start of the step whose aggregate output it reports. Requests are fractional volumes, not individually sampled events. The seeded linear congruential generator varies external demand within ±3%; changing a defense does not change that demand sequence.

## Topology and demand

The gateway sends 65% of its processed flow to checkout and 35% to catalogue. Checkout calls payments with weight 0.9 and inventory with weight 1. Catalogue calls recommendations with weight 0.6. These weights approximate the fraction of work requiring a dependency. Gateway branch successes are combined using the same multiplicative dependency approximation as other services; this is not exact route-by-route request accounting.

| Service         | Nominal capacity in requests per second | Base latency in milliseconds |
| --------------- | --------------------------------------: | ---------------------------: |
| Gateway         |                                     800 |                            8 |
| Checkout        |                                     260 |                           30 |
| Catalogue       |                                     320 |                           20 |
| Payments        |                                     180 |                           45 |
| Inventory       |                                     300 |                           25 |
| Recommendations |                                     220 |                           40 |

## Queue accounting

For each service and step, fresh downstream demand plus scheduled retries creates incoming work. Previous queued work is added. Processing is limited by capacity × step length. Remaining work is queued up to twice nominal capacity, and excess work is dropped.

```text
previous queue + incoming = processed + dropped + next queue
```

Processing, queue retention, and dropping are allocated proportionally across attempt cohorts. This preserves conservation and retry lineage, but it is not a FIFO scheduler. Open circuits process and queue nothing; all offered work is rejected.

The slowdown fault multiplies effective capacity by 0.18. The outage fault makes it zero. A surge triples ingress demand. Capacity headroom multiplies each service's capacity by 1.6; queue limits remain tied to nominal capacity. Built-in faults start at 12 seconds and end at 32 seconds. Fault windows are half-open: start is included, end is excluded.

## Success estimate

Services are evaluated in reverse topological order after flow is allocated. A dependency contributes `1 − weight × (1 − dependency success)`; the product of these terms estimates dependency success. A service completes its processed volume multiplied by that ratio, unless its local queue-derived latency reaches 2500 ms.

The per-step success ratio is completed volume divided by settled volume (processed plus dropped). When nothing settles but a queue exists, the ratio is zero. An idle service with no queue has ratio one. Queued work can settle in a later step; work remaining at 60 seconds is not flushed. This makes the reported ingress success a ratio-based estimate rather than exact end-to-end completion counting.

Experiment availability weights the gateway's step success ratios by fresh external arrivals. Estimated failed ingress requests use the complement of that ratio. Values are not production availability measurements, and should not be interpreted as an SLO forecast.

## Retries and circuit breakers

Failed settled work schedules one retry in the next cohort for the next step, provided its attempt index is below the configured limit. Final-attempt failures schedule no further work. A retry budget limits admitted retry volume to 15% of fresh service demand; excess retry intentions are discarded. The upstream service can also retry, so total downstream amplification can exceed the per-service attempt limit.

A breaker opens after three steps with success below 65% or a queue above 0.3 × nominal capacity. It stays open until four seconds after the opening decision, then probes at 10% capacity. A probe with success below 80% reopens; otherwise it closes. This is a teaching policy with fixed thresholds. Probing at limited capacity can itself reject load and reopen a healthy dependency. Rejected calls do not schedule retries while the circuit is open.

## Reported metrics

- **Request success:** the ingress-weighted gateway success estimate over all 60 seconds.
- **Retry amplification:** `1 + sum of admitted retries across all services / fresh ingress arrivals`. It is not all downstream calls divided by ingress.
- **Recovery time:** earliest post-fault frame at or above 99% success that remains above that threshold through the final frame. Null means no such suffix was observed. This observes only the finite run, not future stability.
- **Latency:** local base latency plus queued volume / effective capacity, plus the slowest dependency estimate, capped at 2500 ms. It is not a percentile or measured network latency.

The model omits individual deadlines, retry backoff/jitter, connection pools, cancellation, network transit, shared-resource contention, multiple simultaneous faults, and correlation between dependency outcomes. Use it to reason about feedback and trade-offs, then validate design decisions with a real load test.
