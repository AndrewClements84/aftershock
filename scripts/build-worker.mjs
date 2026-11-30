import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { build } from 'vite';
import path from 'node:path';
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const assets = {};
async function collect(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) await collect(file);
    else {
      const binary = path.extname(file) === '.woff2';
      const body = await readFile(file);
      assets['/' + path.relative('dist/client', file).split(path.sep).join('/')] = {
        body: body.toString(binary ? 'base64' : 'utf8'),
        binary,
        type: mime[path.extname(file)] ?? 'application/octet-stream',
      };
    }
  }
}
await collect('dist/client');
await mkdir('.build', { recursive: true });
await writeFile('.build/assets.ts', `export default ${JSON.stringify(assets)};`);
await build({
  configFile: false,
  resolve: { alias: { 'virtual:aftershock-assets': path.resolve('.build/assets.ts') } },
  publicDir: false,
  ssr: { target: 'webworker', noExternal: true },
  build: {
    outDir: 'dist/server',
    ssr: 'src/server/worker.ts',
    minify: true,
    target: 'es2022',
    rollupOptions: { output: { entryFileNames: 'index.js', inlineDynamicImports: true } },
  },
});
await mkdir('dist/.openai', { recursive: true });
await writeFile('dist/.openai/hosting.json', await readFile('.openai/hosting.json'));
console.log('Worker built with embedded, content-hashed assets.');
