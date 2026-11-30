# Security boundaries

Aftershock is a simulator. It accepts a small configuration, computes a bounded in-memory result, and returns JSON. It cannot target a URL, execute a submitted expression, access real infrastructure, or read user files on the server.

## Controls implemented

- Strict versioned Zod input contract: numeric bounds, fixed enums, finite seeds, a bounded name, and no unknown fields. Traffic surges must target the gateway.
- A 4096-byte request body limit, including streamed requests. Malformed JSON, invalid content types, and invalid experiments have distinct errors.
- Same-origin browser POST enforcement. No permissive CORS headers and no cookies or sessions.
- Fixed graph, duration, step count, queue limits, and attempt cohorts. User input cannot create unbounded simulation loops or arbitrary graph sizes.
- No API keys, server-side persistence, outbound fetches, telemetry, or infrastructure credentials.
- Content Security Policy, anti-framing, `nosniff`, and no-referrer headers. Scripts and fonts are served from the app's origin. Dynamic node positions require inline styles; CSP does not allow inline scripts.
- React escapes rendered experiment names. Imports and browser notebook records are validated before use. Local history is capped at 20 records.
- Error responses omit server stack traces. Simulation responses are `no-store`; content-hashed assets are immutable.
- GitHub CI has read-only repository permissions, pinned action commits, locked dependencies, and dependency auditing. Deployment credentials are not required for CI.

## Trust and deployment limits

Origin checks defend browser boundaries; non-browser clients can omit or forge Origin. The API is intentionally unauthenticated because it has no private state. Per-request work bounds do not constitute a distributed rate limit. A public operator should configure edge request quotas and platform spending limits. Do not use an in-process map as a global rate limiter on Workers.

The original Sites preview is private. A copied experiment link carries data, not an access grant. Browser localStorage is available to scripts from the same origin and is not a secure vault; experiments must never contain secrets. The current schema provides no secret-bearing field. Private browsing or storage eviction can remove the notebook; JSON export is the durable portable copy.

The Worker embeds static files and resolves only exact known asset paths. It performs no filesystem path joins on request input. The local Node development adapter is bound to loopback. Any future remote-service integration, persistent sharing, or authentication requires a separate threat-model review.

## Reporting a vulnerability

Use the repository's private security advisory reporting feature once enabled by the repository owner. Do not include credentials or personal data in a public issue. This project currently has no dedicated security contact or response SLA.
