import { experimentSchema, type Experiment } from '../shared/schema';
const KEY = 'aftershock.experiments.v1';
export type SavedExperiment = { id: string; savedAt: string; experiment: Experiment };
export function readLibrary(): SavedExperiment[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    if (!Array.isArray(raw)) return [];
    return raw.slice(0, 20).flatMap((item) => {
      if (!item || typeof item.id !== 'string' || typeof item.savedAt !== 'string') return [];
      const parsed = experimentSchema.safeParse(item.experiment);
      return parsed.success
        ? [{ id: item.id, savedAt: item.savedAt, experiment: parsed.data }]
        : [];
    });
  } catch {
    return [];
  }
}
export function saveExperiment(experiment: Experiment) {
  const records = [
    { id: crypto.randomUUID(), savedAt: new Date().toISOString(), experiment },
    ...readLibrary(),
  ].slice(0, 20);
  localStorage.setItem(KEY, JSON.stringify(records));
  return records;
}
export function removeExperiment(id: string) {
  const records = readLibrary().filter((record) => record.id !== id);
  localStorage.setItem(KEY, JSON.stringify(records));
  return records;
}
export function encodeExperiment(experiment: Experiment) {
  return btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(experiment))));
}
export function decodeExperiment(hash: string) {
  if (hash.length > 4096) throw new Error('Experiment link is too large.');
  return experimentSchema.parse(
    JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(hash), (c) => c.charCodeAt(0)))),
  );
}
