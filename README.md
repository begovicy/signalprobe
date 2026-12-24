<p align="center">
  <img src="assets/cover.png" width="100%" alt="signalprobe research project cover" />
</p>

# signalprobe

**A small HTTP health-check CLI built for automation.**

![Node](https://img.shields.io/badge/node-%3E%3D20-141820) ![License](https://img.shields.io/badge/license-MIT-141820)

Check multiple HTTP endpoints with bounded concurrency, configurable timeouts and retries, ordered JSON results, and meaningful exit codes. No runtime dependencies.

## Quick start

```sh
git clone https://github.com/begovicy/signalprobe.git
cd signalprobe
node bin/signalprobe.mjs examples/targets.json --json
```

Use a JSON array of named HTTP(S) targets. Only probe services you are authorized to monitor.

```json
[{"name":"API","url":"http://localhost:3000/health"}]
```

Flags: `--timeout` in milliseconds (default 3000); `--retries` (0–5); `--concurrency` (1–32); `--json`. Success means HTTP 2xx. Redirects are not followed. Latency measures response headers, not body download. Retries are immediate. Exit codes: 0 all healthy, 1 any failed, 2 invalid config.

## Development

```sh
npm test
```

Tests use a local HTTP server; no external network required. MIT licensed. Issues and pull requests welcome.

CI template: copy `ci/github-actions.yml` to `.github/workflows/ci.yml` to enable GitHub Actions.

## Source and security

The source code, tests and MIT license are publicly available in this repository. No separate executable installer is required for the documented source-based workflow. Review [SECURITY.md](SECURITY.md) for the program's access and security limitations. Run the test suite locally before use; independent security review has not been established.

## Availability objectives

Run a bounded observation window against explicitly authorized endpoints:

```sh
node bin/signalprobe.mjs targets.json --rounds 20 --interval-ms 1000 --availability 0.95 --p95-ms 250 --json
```

The report contains sampled availability, error budgets, longest failure runs, and successful-request latency percentiles. It exits 1 when a target misses an objective. See [measurement semantics and limitations](docs/slo.md).

## Actual command-line output

![Captured output from a real execution of the CLI](assets/cli-preview.png)

This image renders an excerpt of actual output, not a separate graphical interface. [Full captured output](assets/cli-output.txt) · [Reproduction script and example fixtures](https://github.com/begovicy/begovicy/blob/main/tools/capture_cli.py). The capture uses public or fabricated example inputs; temporary directory paths are redacted.
