import { spawn } from 'node:child_process';
import { startPreview } from './preview-process.mjs';
const preview = await startPreview();
let runner;
const cleanup = () => {
  runner?.kill();
  preview.close();
};
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, cleanup);
try {
  runner = spawn(
    process.execPath,
    ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)],
    {
      env: { ...process.env, AFTERSHOCK_TEST_BASE_URL: preview.origin },
      stdio: 'inherit',
      windowsHide: true,
    },
  );
  process.exitCode = await new Promise((resolve, reject) => {
    runner.once('exit', (code) => resolve(code ?? 1));
    runner.once('error', reject);
  });
} finally {
  cleanup();
}
