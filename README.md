# Aftershock

**A visual wind tunnel for distributed systems.** Break a dependency, follow the fallout, then replay the same incident with a different design.

![Aftershock resilience laboratory](docs/images/aftershock-desktop.png)

Aftershock turns retry storms, circuit breakers, and capacity planning into a small, reproducible experiment. It is an educational simulator: it never connects to real infrastructure or sends load at a target.

## Try it locally

Requires Node.js **22.18 or later**. No database, credentials, or API keys.

```sh
npm ci
npm run build
npm start
```

Open **http://127.0.0.1:4173**. This runs the actual packaged Worker through a Node adapter. For development with hot reload, use `npm run dev` and open **http://127.0.0.1:5173**.

On Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.

## The experiment

1. Start with the payment domino, inventory blackout, or midnight stampede.
2. Choose a slowdown, outage, or traffic surge. Adjust traffic, attempts, and seed.
3. Run the 60-second experiment. Pause, scrub, and inspect any service.
4. Enable a retry budget, circuit breakers, or spare capacity and choose **Compare defenses**.
5. Save locally, export JSON, or copy a link that reproduces the configuration.

With no defenses selected, comparison enables all three. With any selected, it compares that exact selection against the same configuration with defenses disabled. Orange is the baseline; mint is the defended run. The map shows the defended run.

In the default seed-42 experiment, a retry budget alone changes the modeled request-success estimate from **57.7% to 81.5%**. Enabling every defense produces a different trade-off. The simulator does not assume a defense must improve availability.

## Architecture

```mermaid
flowchart LR
  UI[React interface] -->|Validated experiment JSON| API[Hono HTTP API]
  API --> Schema[Shared Zod contract]
  API --> Engine[Pure deterministic engine]
  Engine -->|240 bounded frames| UI
  UI --> Notebook[Browser localStorage]
  UI --> Portable[JSON file or URL fragment]
```

| Layer     | Choice                                         | Reason                                                             |
| --------- | ---------------------------------------------- | ------------------------------------------------------------------ |
| Interface | React 19, TypeScript, SVG, plain CSS           | Accessible controls, inspectable geometry, small runtime surface   |
| Backend   | Hono on Web Request/Response                   | One API runs on Node and Cloudflare Workers                        |
| Domain    | Pure TypeScript flow model                     | Seeded replay, independent tests, no I/O or wall-clock dependency  |
| Contract  | Strict Zod schema                              | Shared input validation across API, imports, and saved experiments |
| Storage   | Browser localStorage, capped at 20 experiments | No server-side personal data, accounts, or database operations     |
| Build     | Vite and a self-contained Worker               | Content-hashed assets, self-hosted fonts, one deployable artifact  |

See [architecture and decisions](docs/architecture.md), [model specification](docs/model.md), and [security boundaries](SECURITY.md).

## Verify

```sh
npm run check
npm run build
npm run budget
npm run benchmark
npm run test:e2e
```

Playwright uses installed Microsoft Edge locally. On Linux or a CI runner, set `CI=1` and install Chromium with `npx playwright install --with-deps chromium` first. The browser tests use the production artifact, not the development server.

Tests cover reproducibility, exact fault boundaries, request conservation, finite retry attempts, queue bounds, API validation, security headers, comparison, local persistence, import/export, server failures, mobile overflow, dialog focus, and automated WCAG A/AA scans. Automated scans do not replace a full accessibility audit.

## Deploy

The build produces `dist/server/index.js`, an ES module exporting a standard Worker `fetch` handler. It includes the API and its static assets and requires no bindings. The included `wrangler.jsonc` provides a Cloudflare Workers deployment option:

```sh
npm run build
npx wrangler deploy
```

Choose your own Worker name before deployment. `.openai/hosting.json` is an empty portable manifest; if you deploy with Sites, register your own project before publishing. Public hosting should apply edge rate limiting and an appropriate cost limit; the API bounds each request but does not implement a distributed quota.

## Contributing

Changes to `main` go through a pull request with passing, up-to-date `verify` checks and resolved conversations. History stays linear through squash merges; force pushes and branch deletion are blocked, including for administrators. This personal repository does not require another person's approval to merge.

Dependabot groups Vite, its React plugin, and esbuild because their peer dependencies must remain compatible. Node type definitions stay on the Node 22 major used by development and CI.

## Scope and honest limits

This is a fixed-topology, aggregate flow model, not a production chaos agent. It models finite retry cohorts, bounded queues, weighted dependencies, and a simplified breaker state machine. Latency and availability are estimates, not observed SLAs. It omits real sockets, correlated failures, cancellation propagation, individual request deadlines, and production scheduling. [The model specification](docs/model.md) explains the equations and their implications.

[Demo script and LinkedIn draft](docs/showcase.md) · [Benchmark results](docs/benchmark.json) · [MIT license](LICENSE) ? [Third-party notices](public/third-party-licenses.txt)
