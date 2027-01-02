---
title: "pit summary and pit export: job summary and OTLP"
description: pit summary writes the results as Markdown to the job summary. pit export sends them as OTLP logs, metrics and traces to your endpoint.
lastUpdated: 2027-01-02
---

## pit summary

`pit summary` first converts the nosync records in `<results>/nosync` to metrics. It does this once. It removes the converted `.rec` files.

Then it writes markdown. In GitHub Actions the markdown goes to the job summary file. Else it goes to stdout.

The markdown has these sections. An empty section is left out.

- Undercut: a table of action, result and reason.
- Sync calls: the top 25 programs by duration.
- Doctor: the findings.
- Stewards: the findings of `pit stewards lint`, errors first. The table has 50 rows at most.
- Runner: CPU, memory and OS.

With no data, `pit summary` prints `No PitCrew results.`

## pit export

Run `pit summary` first to include the sync metrics. `pit export` only reads the results file. `pit summary` converts the records once, so a later `pit summary` is safe.

```
pit export --format json|otlp-json [--out FILE]
pit export --endpoint [URL] [--protocol http/protobuf|http/json]
```

- `--format json` writes a simple JSON summary: the resource attributes, the log records and the metric points. `--format otlp-json` writes the OTLP JSON.
- The default `--format` is `json`.
- `--format` writes a file. Without `--out`, it writes to stdout.
- `--endpoint URL` posts each batch to an OTLP endpoint. `--endpoint` with no URL reads `OTEL_EXPORTER_OTLP_ENDPOINT` from the environment. If no endpoint is set, `pit` exits with 1.

`pit` posts to `<URL>/v1/logs`, `<URL>/v1/metrics` and `<URL>/v1/traces`. `pit` does not support gRPC. An export error exits with 1.

## Environment

| Variable | Meaning |
| --- | --- |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | The endpoint URL. |
| `OTEL_EXPORTER_OTLP_HEADERS` | Headers as `a=1,b=2`. |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/protobuf` (default) or `http/json`. |

See [Results](/results/).
