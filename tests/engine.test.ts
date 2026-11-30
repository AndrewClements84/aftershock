import { describe, expect, it } from 'vitest';
import { defaultExperiment, presets, type Experiment } from '../src/shared/schema';
import { DURATION, STEP, services, simulate } from '../src/shared/engine';

describe('deterministic flow model', () => {
  it('replays exactly from configuration and seed', () => {
    expect(simulate(defaultExperiment)).toEqual(simulate({ ...defaultExperiment }));
    expect(simulate({ ...defaultExperiment, seed: 43 }).frames).not.toEqual(
      simulate(defaultExperiment).frames,
    );
  });
  it('keeps healthy baseline traffic successful', () => {
    const run = simulate(defaultExperiment);
    expect(
      run.frames
        .filter((f) => f.time < defaultExperiment.faultStart)
        .every((f) => f.successRate === 100),
    ).toBe(true);
  });
  it('injects and lifts the fault at exact step boundaries', () => {
    const run = simulate(defaultExperiment);
    expect(run.frames.filter((f) => f.faultActive)).toHaveLength(
      defaultExperiment.faultDuration / STEP,
    );
    expect(run.events.filter((e) => e.kind === 'fault').map((e) => e.time)).toEqual([12]);
    expect(run.events.filter((e) => e.kind === 'recovery').map((e) => e.time)).toEqual([32]);
  });
  it('produces no retries when retry attempts are zero', () => {
    const run = simulate({ ...defaultExperiment, retries: 0 });
    expect(run.summary.retryAmplification).toBe(1);
    expect(run.frames.every((f) => f.retryRate === 0)).toBe(true);
  });
  it('never creates more than the configured number of retry attempts per service request', () => {
    const run = simulate({ ...defaultExperiment, traffic: 500, retries: 3 });
    for (const service of services) {
      const incoming = run.frames.reduce((sum, f) => sum + f.services[service.id].incoming, 0);
      const retries = run.frames.reduce((sum, f) => sum + f.services[service.id].retries, 0);
      expect(retries).toBeLessThanOrEqual((incoming - retries) * 3 + 1e-7);
    }
  });
  it('opens circuits, waits, and probes before closing', () => {
    const run = simulate({ ...defaultExperiment, circuitBreaker: true });
    expect(run.events.some((e) => e.kind === 'breaker')).toBe(true);
    expect(run.frames.some((f) => f.services.payments.circuit === 'open')).toBe(true);
    expect(run.frames.some((f) => f.services.payments.circuit === 'half-open')).toBe(true);
    for (const frame of run.frames)
      for (const snapshot of Object.values(frame.services)) {
        if (snapshot.circuit === 'open') {
          expect(snapshot.processed).toBe(0);
          expect(snapshot.queue).toBe(0);
        }
      }
  });
  it('budgeting retries reduces retry amplification in the default incident', () => {
    expect(
      simulate({ ...defaultExperiment, retryBudget: true }).summary.retryAmplification,
    ).toBeLessThan(simulate(defaultExperiment).summary.retryAmplification);
  });
  for (const preset of presets)
    for (const protections of [false, true]) {
      it(`conserves requests and bounds all metrics: ${preset.id}, defenses ${protections}`, () => {
        for (const seed of [1, 42, 2147483647]) {
          const config: Experiment = {
            ...preset.config,
            seed,
            traffic: 500,
            retries: 3,
            circuitBreaker: protections,
            retryBudget: protections,
            extraCapacity: protections,
          };
          const run = simulate(config);
          expect(run.frames).toHaveLength(DURATION / STEP);
          for (const frame of run.frames) {
            expect(frame.successRate).toBeGreaterThanOrEqual(0);
            expect(frame.successRate).toBeLessThanOrEqual(100);
            expect(frame.latency).toBeGreaterThanOrEqual(0);
            expect(frame.latency).toBeLessThanOrEqual(2500);
            for (const service of services) {
              const s = frame.services[service.id];
              expect(s.previousQueue + s.incoming).toBeCloseTo(
                s.processed + s.dropped + s.queue,
                7,
              );
              expect(s.queue).toBeGreaterThanOrEqual(0);
              expect(s.queue).toBeLessThanOrEqual(service.capacity * 2);
              expect(
                Object.values(s)
                  .filter((v) => typeof v === 'number')
                  .every((v) => Number.isFinite(v)),
              ).toBe(true);
              if (protections)
                expect(s.retries).toBeLessThanOrEqual((s.incoming - s.retries) * 0.15 + 1e-8);
            }
          }
          expect(run.summary.availability).toBeGreaterThanOrEqual(0);
          expect(run.summary.availability).toBeLessThanOrEqual(100);
        }
      });
    }
});
