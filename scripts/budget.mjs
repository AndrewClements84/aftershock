import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
const files = await readdir('dist/client/assets');
const measure = async (suffix) => {
  const buffers = await Promise.all(
    files
      .filter((file) => file.endsWith(suffix))
      .map((file) => readFile(`dist/client/assets/${file}`)),
  );
  return buffers.reduce((total, buffer) => total + gzipSync(buffer).byteLength, 0);
};
const budgets = [
  { name: 'JavaScript gzip', actual: await measure('.js'), limit: 130 * 1024 },
  { name: 'CSS gzip', actual: await measure('.css'), limit: 12 * 1024 },
  {
    name: 'Worker uncompressed',
    actual: (await readFile('dist/server/index.js')).byteLength,
    limit: 1024 * 1024,
  },
];
for (const budget of budgets) {
  console.log(
    `${budget.name}: ${(budget.actual / 1024).toFixed(1)} KiB / ${(budget.limit / 1024).toFixed(0)} KiB`,
  );
  if (budget.actual > budget.limit) process.exitCode = 1;
}
