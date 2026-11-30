import { performance } from 'node:perf_hooks';
import { cpus } from 'node:os';
import { writeFile } from 'node:fs/promises';
import { simulate, ENGINE_VERSION } from '../src/shared/engine.ts';
import { defaultExperiment } from '../src/shared/schema.ts';

const config = { ...defaultExperiment, traffic: 500, retries: 3 };
for (let i = 0; i < 20; i++) simulate(config);
const samples = [];
let result;
for (let i = 0; i < 200; i++) {
  const start = performance.now();
  result = simulate({ ...config, seed: i + 1 });
  samples.push(performance.now() - start);
}
samples.sort((a, b) => a - b);
const report = {
  engineVersion: ENGINE_VERSION,
  runtime: process.version,
  platform: process.platform,
  architecture: process.arch,
  cpu: cpus()[0]?.model,
  samples: samples.length,
  warmupRuns: 20,
  config,
  p50Milliseconds: Number(samples[Math.floor(samples.length * 0.5)].toFixed(3)),
  p95Milliseconds: Number(samples[Math.floor(samples.length * 0.95)].toFixed(3)),
  responseBytes: Buffer.byteLength(JSON.stringify(result)),
  scope:
    'Local in-process engine only; excludes HTTP, serialization time, cold starts and browser rendering. Not a production latency claim.',
};
await writeFile('docs/benchmark.json', JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
