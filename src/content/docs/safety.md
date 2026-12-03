---
title: Safety
description: Rules for safe use of PitCrew.
---

:::note
v0.1, not released yet. The release files do not exist yet.
:::

PitCrew trades durability for speed on a CI runner. Read these rules first.

## Profiles

- Use `fast` for pull requests.
- Use `durable` for nightly and release runs.

A CI that never waits for the disk can hide real bugs. Run a durable nightly suite. In the action, set `undercut: durable`.

## Fork pull requests

Do not use aggressive tuning on untrusted fork pull requests. `pit undercut` changes `fast` to `durable` for such events. `--allow-fork` turns this off.

## fsync skip

The skip can lose data after a crash or a power cut. Use it only on throwaway CI runners. Never use it on a production host.

The skip does not catch static binaries, setuid programs, io_uring, or a glibc and musl mismatch. A glibc library in a musl process stops that process with exit code 127. For jobs that run dynamic musl programs on a glibc runner, set `nosync: off`. See [pit undercut](/commands/undercut/).

Kernel-level controls catch all binaries. Examples are tmpfs, OverlayFS `volatile`, ext4 without a journal and `vm.dirty_*` tuning. They need root. Only tmpfs is in v0.1.

## Data

`pit` takes probe values through the probe redaction. It adds only these environment values:

- `GITHUB_REPOSITORY`, `GITHUB_RUN_ID`, `GITHUB_RUN_ATTEMPT`
- `GITHUB_JOB`, `GITHUB_WORKFLOW`, `GITHUB_SHA`
- `RUNNER_OS`, `RUNNER_ARCH`

This site has no analytics.

## How to measure

- Measure each phase of a job on its own.
- Use at least 30 runs.
- Report p50 and p95.
- Compare the cost for each completed job.

PitCrew has not published measurements yet.
