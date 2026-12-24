# Synthetic availability windows

Signalprobe observes explicitly configured HTTP endpoints in sequential rounds, with bounded concurrency inside each round. It schedules rounds against a monotonic clock; slow rounds may delay subsequent rounds. Requests are GET, redirects are not followed, and response bodies are canceled. Run only against authorized endpoints.

Availability is the fraction of logical probes that succeed; with retries enabled, a recovered probe counts as a success. For unretried availability use the default of zero retries. Latency measures the final attempt until headers arrive, not end-to-end body transfer or total retry time. Percentiles use nearest-rank over successful observations only; failures are counted separately and no successful samples yields null latency. A latency objective then fails. The error budget is the number of failed logical probes allowed in the finite sampled window, not a forecast of a production SLO. Remaining budget may be negative.

An observation window passes only when every target satisfies its configured availability and optional p95 objective. Exit codes: 0 pass, 1 objective failure, 2 invalid arguments/configuration. No continuous monitoring daemon or telemetry service is installed.

A short sampling window is not representative of long-term availability. Report target count, rounds, interval, retry policy and latency definition alongside any result. This is not a distributed load tester, production uptime guarantee or independent security audit.
