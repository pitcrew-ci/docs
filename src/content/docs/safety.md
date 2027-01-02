---
title: "Safety: when you can skip fsync in CI"
description: Skip fsync only on throwaway CI runners, never on a production host. Keep a durable nightly run. Do not use aggressive tuning for fork pull requests.
lastUpdated: 2027-01-02
---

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

Kernel-level controls catch all binaries. Examples are tmpfs, OverlayFS `volatile`, ext4 without a journal and `vm.dirty_*` tuning. They need root. From these examples, pit uses only tmpfs.

## macOS and persistent machines

The macOS rules are in [macOS](/start/macos/). On a Mac that you own, or on a self-hosted runner, the changes of `pit undercut` stay after the job:

- A RAM disk (`--tmpfs`) keeps memory until you detach it. `pit` never makes a RAM disk larger than 50 % of the memory.
- Spotlight indexing is a setting for each volume. `--hygiene` turns it off for the volumes where it was on.
- `pit` refuses these host changes on a persistent runner unless you give `--allow-persistent`.
- Run `pit undercut --revert` after the job. It undoes the changes that the revert manifest lists. It is safe to run it more than once.

`pit` never switches SIP off, never changes Gatekeeper, never changes a code signature, and never writes `DYLD_INSERT_LIBRARIES` to a global place.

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

The measurements are in [Benchmarks](/benchmarks/). The method is in [Method](/benchmarks/method/).
