---
title: GitHub Action
description: Use pitcrew-ci/action in a workflow.
---

:::note
v0.1, not released yet. The release files do not exist yet.
:::

The action is `pitcrew-ci/action`. Use it as `uses: pitcrew-ci/action@v1`.

It is a JavaScript action (node24) with a `post:` step. The post step writes the job summary. The action downloads the `pit` binary for a pinned version. It checks the SHA-256 sum, caches the file and puts `pit` on `PATH`. It uses no Docker image.

With no inputs, the action only installs `pit`. Linux is the supported platform in v0.1. The install also runs on macOS and Windows runners. macOS and Windows are not tested yet. Host tuning is for Linux only.

## Inputs

| Input | Default | Meaning |
| --- | --- | --- |
| `version` | the `pit` version pinned in the action | The `pit` version to install. |
| `undercut` | empty | Empty means do not run. Else a profile: `fast` or `durable`. |
| `nosync` | `skip` | The nosync mode: `skip`, `count` or `off`. |
| `tmpfs` | none | Lines of `DIR:SIZE`, one for each folder. |
| `hygiene` | `false` | Stop and mask background timers. |
| `telemetry` | `false` | Run `pit telemetry`. |
| `summary` | `true` | Write the job summary in the post step. |
| `upload-results` | `false` | Upload the results file as an artifact. |
| `allow-fork` | `false` | Allow `fast` on fork pull requests. |
| `strict` | `false` | Fail the job when a step fails. |

## Outputs

- `pit-path`: the folder that holds `pit`.
- `results-file`: the path of the results file.

## Failure rules

The action never fails the job unless `strict` is `true`. A failed download with `strict: false` gives a warning annotation. A runner with no archive (for example 32-bit arm Linux) gives a warning. The job continues.

`upload-results: true` uploads the results file as the artifact `pitcrew-results-<job>-<attempt>`.

## Examples

Install only:

```yaml
steps:
  - uses: pitcrew-ci/action@v1
```

Pull requests, with a tmpfs folder for PostgreSQL data. The tmpfs is on the runner host, not in a service container:

```yaml
steps:
  - uses: pitcrew-ci/action@v1
    with:
      undercut: fast
      tmpfs: |
        /var/lib/postgresql/data:2g
```

With telemetry and the results file:

```yaml
steps:
  - uses: pitcrew-ci/action@v1
    with:
      undercut: fast
      telemetry: true
      upload-results: true
```

Nightly, with no changes to the runner:

```yaml
steps:
  - uses: pitcrew-ci/action@v1
    with:
      undercut: durable
```

Send results to an OTLP endpoint from secrets:

```yaml
steps:
  - uses: pitcrew-ci/action@v1
    with:
      undercut: fast
  # ... your build and test steps ...
  # pit summary converts the sync records to metrics. pit export only reads the results file.
  - run: pit summary
  - run: pit export --endpoint
    env:
      OTEL_EXPORTER_OTLP_ENDPOINT: ${{ secrets.OTLP_ENDPOINT }}
      OTEL_EXPORTER_OTLP_HEADERS: ${{ secrets.OTLP_HEADERS }}
```

See [Safety](/safety/) before you use `fast`. See [pit undercut](/commands/undercut/) for the flags.
