import type { Experiment } from '../shared/schema';
import type { Simulation } from '../shared/engine';
export async function runExperiment(
  experiment: Experiment,
  signal?: AbortSignal,
): Promise<Simulation> {
  const response = await fetch('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(experiment),
    signal,
  });
  if (!response.ok)
    throw new Error(
      response.status === 413
        ? 'Experiment is too large.'
        : `Simulation failed (${response.status}). Please retry.`,
    );
  const result = (await response.json()) as { result: Simulation };
  return result.result;
}
