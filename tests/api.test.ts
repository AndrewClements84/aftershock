import { describe, expect, it } from 'vitest';
import { app } from '../src/server/app';
import { defaultExperiment } from '../src/shared/schema';
const post = (body: unknown, headers: Record<string, string> = {}) =>
  app.request('/api/simulate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(body),
  });
describe('API trust boundary', () => {
  it('returns versioned, reproducible runs', async () => {
    const response = await post(defaultExperiment);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.result.engineVersion).toBe('1.0.0');
    expect(body.result.frames).toHaveLength(240);
    expect(response.headers.get('cache-control')).toBe('no-store');
  });
  it.each([
    { ...defaultExperiment, traffic: 50000 },
    { ...defaultExperiment, seed: -1 },
    { ...defaultExperiment, extra: true },
    { ...defaultExperiment, retries: 900 },
    { ...defaultExperiment, version: 2 },
    { ...defaultExperiment, target: '__proto__' },
    { ...defaultExperiment, traffic: null },
  ])('rejects invalid inputs instead of running them', async (body) => {
    expect((await post(body)).status).toBe(422);
  });
  it('rejects oversized bodies including streamed bodies', async () => {
    expect((await post({ name: 'x'.repeat(5000) })).status).toBe(413);
    const stream = new ReadableStream({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('x'.repeat(5000)));
        controller.close();
      },
    });
    const response = await app.request('/api/simulate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: stream,
      duplex: 'half',
    } as RequestInit);
    expect(response.status).toBe(413);
  });
  it('rejects malformed JSON and wrong content types', async () => {
    expect(
      (
        await app.request('/api/simulate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{',
        })
      ).status,
    ).toBe(400);
    expect((await post(defaultExperiment, { 'Content-Type': 'text/plain' })).status).toBe(415);
  });
  it('rejects cross-origin browser posts', async () => {
    expect((await post(defaultExperiment, { Origin: 'https://untrusted.example' })).status).toBe(
      403,
    );
  });
  it('applies security headers and hides unknown routes', async () => {
    const response = await app.request('/api/health');
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect((await app.request('/api/unknown')).status).toBe(404);
  });
});
