import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

/** Fresh OS-assigned port and directly owned Node process avoid stale previews and shell cleanup. */
export async function startPreview() {
  const child = spawn(
    process.execPath,
    [fileURLToPath(new URL('./preview.mjs', import.meta.url))],
    {
      env: { ...process.env, PORT: '0' },
      stdio: ['ignore', 'pipe', 'inherit'],
      windowsHide: true,
    },
  );
  const close = () => child.kill();
  try {
    const origin = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        close();
        reject(new Error('Preview readiness timed out.'));
      }, 15000);
      const cleanup = () => {
        clearTimeout(timeout);
        child.stdout.off('data', onData);
      };
      const onData = (data) => {
        const match = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) {
          cleanup();
          resolve(match[0]);
        }
      };
      child.stdout.on('data', onData);
      child.once('error', (error) => {
        cleanup();
        reject(error);
      });
      child.once('exit', (code) => {
        cleanup();
        reject(new Error(`Preview exited (${code}).`));
      });
    });
    return { origin, close };
  } catch (error) {
    close();
    throw error;
  }
}
