import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  decodeExperiment,
  encodeExperiment,
  readLibrary,
  saveExperiment,
} from '../src/client/storage';
import { defaultExperiment } from '../src/shared/schema';

afterEach(() => vi.unstubAllGlobals());
describe('portable experiments and local notebook', () => {
  it('round trips unicode experiment names', () => {
    const experiment = { ...defaultExperiment, name: 'Café resilience 🛰' };
    expect(decodeExperiment(encodeExperiment(experiment))).toEqual(experiment);
  });
  it('rejects oversized and invalid shared configurations', () => {
    expect(() => decodeExperiment('a'.repeat(4097))).toThrow();
    expect(() => decodeExperiment(btoa('{"version":999}'))).toThrow();
    expect(() => decodeExperiment('!bad-base64')).toThrow();
  });
  it('recovers safely from corrupt or blocked storage', () => {
    vi.stubGlobal('localStorage', { getItem: () => '{broken' });
    expect(readLibrary()).toEqual([]);
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('blocked');
      },
    });
    expect(readLibrary()).toEqual([]);
  });
  it('validates records and caps the notebook at twenty', () => {
    let stored = '[]';
    vi.stubGlobal('localStorage', {
      getItem: () => stored,
      setItem: (_key: string, value: string) => {
        stored = value;
      },
    });
    for (let i = 0; i < 25; i++) saveExperiment({ ...defaultExperiment, seed: i + 1 });
    expect(readLibrary()).toHaveLength(20);
    expect(readLibrary()[0].experiment.seed).toBe(25);
    stored = JSON.stringify([{ id: 'bad', savedAt: 'today', experiment: { version: 400 } }]);
    expect(readLibrary()).toEqual([]);
  });
});
