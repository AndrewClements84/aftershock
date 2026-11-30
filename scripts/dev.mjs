import { spawn } from 'node:child_process';
const children = [
  ['node_modules/tsx/dist/cli.mjs', 'watch', 'src/server/local.ts'],
  ['node_modules/vite/bin/vite.js', '--configLoader', 'native'],
].map((args) => spawn(process.execPath, args, { stdio: 'inherit' }));
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
for (const child of children) child.on('exit', (code) => stop(code ?? 0));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => stop());
