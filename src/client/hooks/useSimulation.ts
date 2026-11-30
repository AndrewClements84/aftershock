import { useEffect, useRef, useState } from 'react';
import type { Experiment } from '../../shared/schema';
import type { Simulation } from '../../shared/engine';
import { runExperiment } from '../api';
/** Owns request cancellation, completed run state and bounded timeline playback. */
export function useSimulation(
  config: Experiment,
  setError: (message: string) => void,
  setNotice: (message: string) => void,
) {
  const [executed, setExecuted] = useState<Experiment>();
  const [result, setResult] = useState<Simulation>();
  const [baseline, setBaseline] = useState<Simulation>();
  const [cursor, setCursor] = useState(84);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const configRef = useRef(config);
  configRef.current = config;
  async function run(next: Experiment = configRef.current, compare = false, autoplay = true) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000);
    setBusy(true);
    setError('');
    setNotice('');
    setPlaying(false);
    try {
      const [candidate, original] = await Promise.all([
        runExperiment(next, controller.signal),
        compare
          ? runExperiment(
              { ...next, circuitBreaker: false, retryBudget: false, extraCapacity: false },
              controller.signal,
            )
          : Promise.resolve(undefined),
      ]);
      if (controller.signal.aborted) return;
      setResult(candidate);
      setBaseline(original);
      setExecuted(next);
      setCursor(autoplay ? 0 : 84);
      setPlaying(autoplay);
    } catch (cause) {
      if (controller.signal.reason === 'timeout') setError('Simulation timed out. Please retry.');
      else if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : 'Could not run experiment.');
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) setBusy(false);
    }
  }
  useEffect(() => {
    void run(configRef.current, false, false);
    return () => request.current?.abort();
  }, []);
  useEffect(() => {
    if (!playing || !result) return;
    const timer = window.setInterval(
      () =>
        setCursor((i) => {
          if (i >= result.frames.length - 1) {
            setPlaying(false);
            return i;
          }
          return i + 1;
        }),
      65,
    );
    return () => clearInterval(timer);
  }, [playing, result]);

  return {
    executed,
    result,
    baseline,
    setBaseline,
    cursor,
    setCursor,
    playing,
    setPlaying,
    busy,
    run,
  };
}
