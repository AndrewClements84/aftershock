# Aftershock demo and launch draft

## Thirty second demo

1. Open the default payment domino. Pause at 21 seconds and inspect payments: the failing dependency has damaged checkout and the gateway while catalogue remains healthy.
2. Show the complete success curve and retry amplification. The baseline never reaches sustained 99% success again during the run.
3. Enable **Retry budget** only and choose **Compare defenses**. Scrub through the same fault: the baseline and defended curves use identical seeded ingress traffic.
4. Show modeled request success changing from 57.7% to 81.5%, then export the experiment. Explain that the JSON and engine version make the demonstration reproducible.

Use `docs/images/aftershock-comparison.png` for a detailed screenshot. The results describe this model and configuration, not a benchmark of a production service.

## LinkedIn draft

I built Aftershock: a visual wind tunnel for distributed systems.

Slow down a payment service and watch the failure propagate through a small commerce system. Then replay exactly the same incident with circuit breakers, retry budgets, or spare capacity.

The interesting part was making the model defensible. Requests retain their retry-attempt identity through bounded queues. The engine has no I/O or wall-clock dependencies, so the same seed and configuration reproduce the same run. Tests check request conservation and retry limits, not just screenshots.

In one built-in experiment, a retry budget alone changes the modeled request-success estimate from 57.7% to 81.5%. Adding every defense is not automatically better. That trade-off is the point of the project.

Built with React, TypeScript, SVG, and Hono. One API runs on Node or Cloudflare Workers, with no database or paid services. The repository includes the model equations, architecture decisions, security boundaries, a performance budget, and browser/accessibility checks.

This is an educational simulator, not a production load-testing tool.

Source: https://github.com/AndrewClements84/aftershock

Add an accessible public demo URL before posting if you deploy one. The original hosted preview is private.

## Suggested repository metadata

- Name: `aftershock`
- Description: A visual wind tunnel for distributed systems. Explore cascading failures, retry storms, and resilience trade-offs with reproducible simulations.
- Topics: `distributed-systems`, `simulation`, `resilience-engineering`, `typescript`, `react`, `hono`, `cloudflare-workers`, `architecture`
- Social preview: use a landscape capture of the service map and comparison curve. Do not crop away the model qualification when claiming simulation results.

## Talking points for an interview

Explain why attempt cohorts prevent unbounded retry generation, why local storage is enough for configuration notebooks, why origin checking is not authentication, and why an aggregate flow model is useful despite not being a request-level simulator. The strongest demo is a small design change with an honest, reproducible result.
