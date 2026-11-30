import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { app } from './app';
app.get('*', serveStatic({ root: './dist/client' }));
const server = serve({ fetch: app.fetch, port: 8787, hostname: '127.0.0.1' }, () =>
  console.log('API ready at http://127.0.0.1:8787'),
);
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => server.close());
