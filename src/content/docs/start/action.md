---
title: "PitCrew GitHub Action: inputs, outputs and examples"
description: "All inputs and outputs of pitcrew-ci/action with YAML: install pit, start PostgreSQL in the background, skip fsync, pull images early, write a job summary."
lastUpdated: 2027-01-02
---

The action is `pitcrew-ci/action`. Use it as `uses: pitcrew-ci/action@v0`.

It is a JavaScript action (node24) with a `post:` step. The post step writes the job summary. The action downloads the `pit` binary for a pinned version. It checks the SHA-256 sum, caches the file and puts `pit` on `PATH`. It uses no Docker image.

With no inputs, the action only installs `pit`. The CI of the action installs and runs `pit` on Linux (x64 and arm64), macOS and Windows runners. On macOS, `pit undercut` works in pit v0.3.0 and later. See [macOS](/start/macos/). The tuning of Linux units and `tmpfs` mounts is for Linux only.

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `version` | the `pit` version pinned in the action | The `pit` version to install. |
| `undercut` | empty | Empty means do not run. Else a profile: `fast` or `durable`. |
| `nosync` | `skip` | The nosync mode: `skip`, `count` or `off`. |
| `tmpfs` | none | Lines of `DIR:SIZE`, one for each folder. The action passes each line as `--tmpfs`. |
| `hygiene` | `false` | Pass `--hygiene` to `pit undercut`. |
| `stable-mtime` | empty | Set stable file times in the workspace for the Go test cache: `blob`, `fixed`, or empty to skip. Put the action after `actions/checkout`. Needs pit 0.4.0 or later. See [Stable times and prepull](/recipes/stable-mtime-prepull/). |
| `prepull` | none | Lines of container images. The action pulls them in the background. Needs pit 0.4.0 or later. |
| `start` | empty | A PostgreSQL image to start in the background, for example `postgres:19`. Run `pit garage start --wait` before the tests. Needs pit 0.4.6 or later. See [Service containers in a step](/recipes/service-containers-in-step/). |
| `seccomp` | `off` | `off` or `file`. With `file`, the action passes `--seccomp file` to `pit undercut`, and later steps get `PIT_SECCOMP` and `PIT_SECCOMP_PROFILE`. Needs an `undercut` profile, `nosync: skip` and pit 0.4.1 or later. Use it only on throwaway CI machines. See [Seccomp no-sync](/recipes/seccomp-no-sync/). |
| `npm-env` | `off` | `off` or `quiet`. With `quiet`, later steps get `NPM_CONFIG_AUDIT`, `NPM_CONFIG_FUND`, `NPM_CONFIG_UPDATE_NOTIFIER` and `NPM_CONFIG_PROGRESS` set to `false`. A variable that the job sets already keeps its value. Needs an `undercut` profile and pit 0.4.2 or later. |
| `telemetry` | `false` | Run `pit telemetry` after `pit undercut`. |
| `summary` | `true` | Run `pit summary` in the post step. It writes the job summary. |
| `upload-results` | `false` | Upload the results file as an artifact. The default name is `pitcrew-results-<job>-<attempt>-<6 random hex>`. |
| `allow-fork` | `false` | Pass `--allow-fork` to `pit undercut`. |
| `results-name` | empty | The name of the results artifact. It replaces the default name. Use a unique name when the action runs twice in one run. |
| `strict` | `false` | Fail the job when install, a command, the summary or the upload fails. |

## Outputs

- `pit-path`: the full path of the installed `pit` binary.
- `results-file`: the path of the `results.otlp.jsonl` file.
- `seccomp-profile`: the path of the seccomp profile file for `docker run --security-opt seccomp=PATH`. It is empty when `seccomp` is `off` or when `pit` did not write the profile.
- `results-artifact`: the name of the uploaded results artifact. The post step sets it. Later steps of the same job cannot read it. The post step writes the name to the job log. Set `results-name` when you need a stable name.

## Failure rules

The action validates the inputs before any download. It checks the SHA-256 sum of each archive. On a mismatch it extracts nothing. The action never fails the job unless `strict` is `true`. A failed download with `strict: false` gives a warning annotation. A runner with no archive (for example 32-bit arm Linux) gives a warning. The job continues.

`upload-results: true` uploads the results file as an artifact. The default name is `pitcrew-results-<job>-<attempt>-<6 random hex>`. The artifact holds only `results.otlp.jsonl`.

## Examples

Install only:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
```

Pull requests, with a tmpfs folder for PostgreSQL data. The tmpfs is on the runner host, not in a service container:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      undercut: fast
      tmpfs: |
        /var/lib/postgresql/data:2g
```

With telemetry and the results file:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      undercut: fast
      telemetry: true
      upload-results: true
```

Nightly, with no changes to the runner:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      undercut: durable
```

Send results to an OTLP endpoint from secrets:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      undercut: fast
  # ... your build and test steps ...
  # pit summary converts the sync records to metrics. pit export only reads the results file.
  # The empty GITHUB_STEP_SUMMARY keeps this call out of the job summary.
  # The post step of the action writes the job summary.
  - run: GITHUB_STEP_SUMMARY= pit summary > /dev/null
  - run: pit export --endpoint
    env:
      OTEL_EXPORTER_OTLP_ENDPOINT: ${{ secrets.OTLP_ENDPOINT }}
      OTEL_EXPORTER_OTLP_HEADERS: ${{ secrets.OTLP_HEADERS }}
```

See [Safety](/safety/) before you use `fast`. See [pit undercut](/commands/undercut/) for the flags.
