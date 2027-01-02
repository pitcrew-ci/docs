---
title: Make fsync a no-op in Docker containers with seccomp
description: A seccomp profile makes fsync and other sync calls return 0 in the containers and test commands of a CI job. With YAML, measured times and limits.
lastUpdated: 2027-01-02
---

A seccomp profile can make `fsync` and the other sync calls return 0 with no work. Set `seccomp: file` on the action. Then give the profile to `docker run`, or wrap the test command. A test with 2,000 `fsync` calls took 71.3 % less time on x64 and 86.0 % less on arm (n = 15, run 47412630087). The run timed a prototype of the filter. A real suite makes fewer sync calls, and its gain is not measured.

:::caution
The filter gives no durability. A sync call returns 0 and writes nothing. Use it only on throwaway CI machines. See [Safety](/safety/).
:::

## What to add

The filter makes `fsync`, `fdatasync`, `syncfs`, `sync`, `sync_file_range` and `msync` return 0 with no work. It has two targets. Both need pit 0.4.1 or later and a Linux runner. The action `pitcrew-ci/action@v0` uses pit 0.4.1 from action 0.4.1.

First, set `seccomp: file` on the action. The action runs `pit undercut --seccomp file`. pit writes the profile file and sets `PIT_SECCOMP_PROFILE` and `PIT_SECCOMP` for later steps. The input needs an `undercut` profile.

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      undercut: fast
      seccomp: file
  # The variables are set from the next step on.
  # Target 1: a container that a later step starts
  - name: Container run
    run: docker run --security-opt "seccomp=$PIT_SECCOMP_PROFILE" IMAGE
  # Target 2: a host command
  - name: Tests
    run: go test -exec "pit undercut exec --seccomp --" ./...
```

Wrap the test command only. Do not wrap a whole step.

## What it gains

The sync calls of the test process and its children return at once. A test that calls `fsync` often runs faster.

## Measured

Bench run: 47412630087. The run timed a Go prototype of the same filter. It did not time `pit undercut exec --seccomp`. The workload is a `go test` of a package with 2,000 loops of "write 4 KiB and fsync". The values are medians, n = 15.

| Runner label | Without the filter | With the filter | Gain |
| --- | --- | --- | --- |
| `ubuntu-24.04` | 425 ms | 122 ms | -71.3 % |
| `ubuntu-24.04-arm` | 1081 ms | 151 ms | -86.0 % |

A cold `go build` and an `npm ci` changed by -2.9 % to +0.8 % in the same run. This is inside the noise. The filter does not slow these jobs.

Experiment folder: [seccomp-exec](https://github.com/pitcrew-ci/bench/tree/main/experiments/seccomp-exec).

## Limits

- Only a container that a later step starts gets the profile. The `services:` and `container:` keys of a workflow start before the first step. No step can write the profile file first.
- A `docker run` inside a wrapped host command gives a container with no filter. Use the profile file for the container.
- In the mode `no_new_privs`, `sudo` fails. It prints `The "no new privileges" flag is set, which prevents sudo from running as root.` The bench measured this in run 47412630087. To keep `sudo`, start pit as root: `sudo --preserve-env=PIT_DIR,PIT_NOSYNC_LIB,PIT_SECCOMP,PIT_SECCOMP_PROFILE,NOSYNC_MODE,NOSYNC_DIR,NOSYNC_INHERIT,LD_PRELOAD pit undercut exec --seccomp -- COMMAND`. Do not use `sudo -E`: sudo-rs on `ubuntu-26.04` ignores it.
- The 2,000 `fsync` calls of the test are more than a real suite makes. The gain on a real suite is not measured here.
- The profile does not stop writes that are synchronous by other means. Examples are `O_SYNC`, `O_DSYNC` and `O_DIRECT`.
- The `pit garage` presets already remove the sync cost. On top of a preset, the profile changed the time by -1 % to +3 % in bench run 47308322077.
- The browser check on `ubuntu-24.04-arm` used Firefox, and its sandbox did not run in full. A Chrome sandbox on arm is not measured.
