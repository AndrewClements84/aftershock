import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { secureHeaders } from 'hono/secure-headers';
import { experimentSchema } from '../shared/schema';
import { ENGINE_VERSION, simulate } from '../shared/engine';

export const app = new Hono();
app.use(
  '*',
  secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", 'data:'],
      connectSrc: ["'self'"],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
    },
    referrerPolicy: 'no-referrer',
  }),
);
app.use('/api/*', async (c, next) => {
  c.header('Cache-Control', 'no-store');
  await next();
});
app.use(
  '/api/*',
  bodyLimit({ maxSize: 4096, onError: (c) => c.json({ error: 'Experiment exceeds 4 KB.' }, 413) }),
);
app.get('/api/health', (c) => c.json({ status: 'ok', engineVersion: ENGINE_VERSION }));
app.post('/api/simulate', async (c) => {
  if (!(c.req.header('content-type')?.toLowerCase().split(';')[0].trim() === 'application/json'))
    return c.json({ error: 'Use application/json.' }, 415);
  const origin = c.req.header('origin');
  if (origin && origin !== new URL(c.req.url).origin)
    return c.json({ error: 'Cross-origin requests are not accepted.' }, 403);
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON.' }, 400);
  }
  const parsed = experimentSchema.safeParse(body);
  if (!parsed.success)
    return c.json(
      {
        error: 'Invalid experiment.',
        issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      },
      422,
    );
  return c.json({ experiment: parsed.data, result: simulate(parsed.data) });
});
app.notFound((c) => c.json({ error: 'Not found.' }, 404));
app.onError((_error, c) => c.json({ error: 'Unable to process request.' }, 500));
