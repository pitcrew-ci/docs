---
title: Results file, OTLP format and environment variables
description: Where pit writes results.otlp.jsonl, what each line holds, how the nosync records look, and which environment variables pit reads.
lastUpdated: 2027-01-02
---

## Results folder

`pit` picks the first value that is set:

1. `$PIT_DIR`
2. `$RUNNER_TEMP/pitcrew`
3. `$XDG_STATE_HOME/pitcrew`
4. `~/.local/state/pitcrew`

The results file is `<results folder>/results.otlp.jsonl`. It has file mode 0600. Each line is one `ExportLogsServiceRequest`, `ExportMetricsServiceRequest` or `ExportTraceServiceRequest` in protojson. This is the OTel file exporter form.

The results folder has two subfolders: `nosync` for records and `probe` for probe output.

:::caution
Do not upload the results folder. The `probe` folder holds the raw probe output, which `pit` does not filter. Its file name can hold the host name. Upload only `results.otlp.jsonl`. The action does only this.
:::

## Format

The format is OTLP. The semantic conventions version is pinned to 1.45.0. The schema URL is `https://opentelemetry.io/schemas/1.45.0`. The CI/CD conventions have the status "development".

Every resource has `service.name=pit` and `service.version`. It has these attributes when the value is set: `cicd.pipeline.name`, `cicd.pipeline.run.id`, `cicd.pipeline.task.name`, `vcs.repository.url.full`, `vcs.ref.head.revision`, `host.arch` and `os.type`.

## PitCrew attributes

Own attributes start with `pitcrew.`.

| Attribute | Values |
| --- | --- |
| `pitcrew.undercut.profile` | `fast`, `durable` |
| `pitcrew.undercut.action` | `nosync`, `tmpfs`, `hygiene`, `static_check`, `fork_guard` |
| `pitcrew.undercut.result` | `applied`, `skipped`, `failed` |
| `pitcrew.undercut.reason` | text |
| `pitcrew.nosync.mode` | `skip`, `count`, `off` |
| `pitcrew.nosync.kind` | `fsync`, `fdatasync`, `sync`, `syncfs`, `msync`, `sync_file_range`, `open_sync` |
| `pitcrew.probe.schema` | text |
| `pitcrew.doctor.check` | text |
| `pitcrew.sectors.step` | text |
| `pitcrew.sectors.phase` | text |
| `pitcrew.sectors.exit_code` | integer |
| `pitcrew.sectors.sample_count` | integer |
| `pitcrew.sectors.sample_interval` | number, seconds |
| `pitcrew.sectors.cpu.mode` | `user`, `system`, `iowait`, `idle`, `steal` |
| `pitcrew.sectors.resource` | `cpu`, `memory`, `io` |
| `pitcrew.sectors.psi.kind` | `some`, `full` |
| `pitcrew.sectors.disk.direction` | `read`, `write` |

Metrics:

- `pitcrew.nosync.calls`, unit `{call}`
- `pitcrew.nosync.duration`, unit `s`
- `pitcrew.sectors.cpu.time`, `pitcrew.sectors.psi.stall_time`, `pitcrew.sectors.disk.busy_time`, unit `s`
- `pitcrew.sectors.disk.io`, unit `By`
- `pitcrew.sectors.memory.available`, `.dirty` and `.writeback`, unit `By` (gauges)

Spans (scope `pit.sectors`):

- One step span for each `pit sectors` run. It has no parent. Its name is the step name. Its kind is INTERNAL. Its status is ERROR when the exit code is not 0.
- One child span for each phase. Its name is the phase name.

Events:

- `pitcrew.undercut.action`
- `pitcrew.telemetry.snapshot`
- `pitcrew.telemetry.error`
- `pitcrew.doctor.finding`

See the [attribute reference](/reference/attributes/).

## Nosync record format

The library writes one `.rec` file for each process.

- Line 1: `nosync-record 1`
- Then: `pid N`, `mode M`, `comm NAME`
- Then one line for each kind: `KIND CALLS NANOS`

## Environment variables

| Variable | Meaning |
| --- | --- |
| `PIT_DIR` | The results folder. |
| `PIT_RELEASE_BASE` | The release base URL. For tests only. |
| `NOSYNC_MODE` | `skip`, `count` or `off`. |
| `NOSYNC_DIR` | The folder for nosync records. |
| `LD_PRELOAD` | The library to load. |
| `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `OTEL_EXPORTER_OTLP_PROTOCOL` | Used by `pit export`. |
