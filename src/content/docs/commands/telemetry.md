---
title: pit telemetry
description: Read facts about the runner and check them.
---

:::note
v0.1, not released yet. The release files do not exist yet.
:::

```
pit telemetry [--disk-test] [--net] [--budget N] [--strict]
```

- `--disk-test`: run the disk test of the probe. It is off by default.
- `--net`: run the network test of the probe. It is off by default.
- `--budget N`: the time limit of the probe in seconds. The default is 120.
- `--strict`: exit 1 when the probe or the download fails.

## What it does

1. It downloads `probe.sh` from the runner-probe release. It checks the file against `SHA256SUMS`.
2. It runs the probe with bash.
3. It converts the probe result to OTLP.

The probe always exits 0 and always writes valid JSON. The schema is `pitcrew.runner-probe/v1`. Secrets in the environment never reach the output.

`pit` keeps only hardware and configuration facts. It drops host names, user names, paths and addresses.

The OTLP result has these parts:

- Resource attributes: `host.cpu.model.name`, `host.cpu.vendor.id`, `os.description`, `pitcrew.probe.schema`.
- One log record named `pitcrew.telemetry.snapshot`.
- One span named `pit telemetry`.

## Failure rule

If the download or the probe fails, `pit` writes an ERROR log record named `pitcrew.telemetry.error`. It exits with 0. With `--strict` it exits with 1.

## Doctor checks

Each finding is a log record named `pitcrew.doctor.finding`.

| Check | Severity | Meaning |
| --- | --- | --- |
| `thp_always` | WARN | Transparent huge pages are `always`. Use `madvise`. |
| `apt_timers` | INFO | Apt timers are active. Try `pit undercut --hygiene`. |
| `docker_json_log` | INFO | The Docker log driver is `json-file`. |
| `dns_ndots` | WARN | The resolver `ndots` value is 5 or more. |
| `cpu_quota` | INFO | The cgroup `cpu.max` is not `max`. |

## The probe alone

You can use the probe without `pit`. The repo is `runner-probe`. The release files are `probe.sh`, `compare.py` and `SHA256SUMS`. The action is `pitcrew-ci/runner-probe@v0`. bash 3.2 (macOS) is not tested.

See [Results](/results/) for the file format.
