import { app } from './app';
import assets from 'virtual:aftershock-assets';

// Exact asset lookup prevents request paths from becoming filesystem operations.
app.get('*', (c) => {
  const pathname = new URL(c.req.url).pathname;
  const asset = assets[pathname === '/' ? '/index.html' : pathname];
  if (!asset) return c.json({ error: 'Not found.' }, 404);
  c.header('Content-Type', asset.type);
  c.header(
    'Cache-Control',
    pathname.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  );
  return c.body(
    asset.binary ? Uint8Array.from(atob(asset.body), (char) => char.charCodeAt(0)) : asset.body,
  );
});

export default { fetch: app.fetch };
