# Architecture and decisions

Aftershock separates the experiment model from transport, rendering, and persistence. A run is reproducible from its validated configuration, seed, and engine version. Completed results remain visible when setup controls change; a pending-change banner prevents a stale map from being mistaken for the new configuration.

## Module boundaries

- `src/shared/schema.ts` owns the versioned experiment contract and presets.
- `src/shared/engine.ts` owns the pure simulation and topology. It performs no network, storage, or clock reads.
- `src/server/app.ts` owns input limits, security headers, origin checks, and HTTP errors.
- `src/client/hooks/useSimulation.ts` owns cancellation, timeout, completed-run state, and playback.
- `src/client/components/` owns setup controls, topology, timeline, and native dialogs.
- `src/client/storage.ts` validates data when loading it and caps the local notebook.
- `scripts/build-worker.mjs` packages the same API and client into a self-contained Worker.

The browser never submits a topology, executable rule, URL to fetch, or script. The fixed six-service graph is owned by the engine. This keeps the simulation small and makes the trust boundary explicit.

## Why a fluid model

A discrete-event request simulator would model individual requests and timing more precisely. This project uses fractional aggregate request cohorts in fixed 250 ms steps instead: its work is bounded, its queue equation is easy to test, and its output is small enough to inspect and replay. The model is deliberately described as a wind tunnel, with the accuracy limits beside the results.

Each service carries cohorts indexed by retry attempt. Proportional allocation preserves those attempt identities through queueing, processing, and dropping. A retry at its final attempt cannot create another retry. This prevents the unlimited retry multiplication that a naive scalar feedback model permits.

## Why Hono and React

The HTTP application uses Web Request and Response rather than Node-specific APIs. A thin Node adapter supports local execution; the production Worker uses the same application. React renders semantic controls and manages local interaction state. SVG renders connections and charts without a graph or chart framework. These choices keep the domain independent of deployment and presentation.

Primary references: [Hono on Workers](https://hono.dev/docs/getting-started/cloudflare-workers), [Vite](https://vite.dev/guide/), [React](https://react.dev/learn).

## Why there is no database

Experiments contain no accounts, secrets, or collaboration state. A capped browser notebook plus a versioned JSON export meets the actual requirement. Server storage would add authentication, tenancy, retention, migrations, and operational state without improving the experiment. If collaboration is added, use SQLite/D1 behind an authenticated repository interface with explicit ownership; do not turn local IDs into authorization tokens.

URL fragments carry configuration to another browser without creating a server record. A browser still sends that configuration to the same-origin API when running it. Sharing the link does not grant access to a private deployment.

## Performance decisions

The engine makes 240 steps over six services and at most four attempt cohorts per service. Its work is O(steps × services × attempts), with all three factors bounded by the contract. It avoids per-request object allocation. The UI receives one complete result and scrubs it locally; playback does not hit the API. An aborted or superseded request cannot overwrite the latest run. Requests time out after ten seconds.

Assets have content hashes and immutable cache headers. HTML revalidates; API responses use `no-store`. Fonts are packaged locally. `npm run budget` enforces compressed client budgets and a Worker size limit. `npm run benchmark` records local measurements separately from claims about deployed latency.

The Worker embeds assets as strings/base64 to keep deployment portable without a platform asset binding. This trades some Worker bundle size and isolate memory for operational simplicity. A larger product should move assets to the platform CDN binding. CSS allows inline styles for dynamic graph coordinates; scripts remain same-origin only.

## Extension seams

The next substantial feature would be an editable, validated DAG. It needs cycle detection, graph-size limits, a schema migration, conservation tests on generated graphs, and a layout strategy. Live infrastructure connections would be a separate product and security boundary. They are intentionally outside this simulator.
