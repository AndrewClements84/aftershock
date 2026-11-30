import { serve } from '@hono/node-server';
import worker from '../dist/server/index.js';
const port = Number(process.env.PORT || 4173);
const server = serve({ fetch: worker.fetch, port, hostname: '127.0.0.1' }, (info) =>
  console.log(`Aftershock at http://127.0.0.1:${info.port}`),
);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close());
