---
title: Faster CI jobs on macOS runners with pit
description: "What pit does on macos-15, macos-26 and macos-15-intel runners: skip sync calls for one program, RAM disks, database settings. With p50 times and limits."
lastUpdated: 2027-01-02
---

pit v0.3.0 and later support macOS.

## Measured gain

Measured on GitHub-hosted runners on 2026-12-04 with `macos-bench.yml`
(10 runs of each case, the cases in alternating order, p50 values).
Runs: 47249374625 (`macos-15`, arm64), 47249379129 (`macos-26`, arm64),
47249384326 (`macos-15-intel`).

| Workload | Without pit | With pit | macos-15 | macos-26 | macos-15-intel |
| --- | --- | --- | ---: | ---: | ---: |
| Go, 1000 files with `Sync` | plain | `pit undercut exec` | 1280 → 193 ms | 1353 → 221 ms | 4260 → 568 ms |
| SQLite, 1000 inserts, `fullfsync=ON` | plain | `pit undercut exec` | 3064 → 480 ms | 3511 → 459 ms | 10312 → 927 ms |
| SQLite, 1000 inserts | plain | `pit undercut exec` | 762 → 388 ms | 700 → 490 ms | 1646 → 921 ms |
| PostgreSQL, initdb + `pgbench -i -s 10` | default | `garage` conf | 3105 → 1896 ms | 3500 → 1964 ms | 7661 → 3773 ms |
| PostgreSQL, `pgbench -T 20` | default | `garage` conf | 2281 → 3474 tps | 2056 → 3142 tps | 645 → 886 tps |
| fio, 256 MiB random write, fsync each 32 | `RUNNER_TEMP` | RAM disk (HFS+) | 5754 → 2285 ms | 11436 → 3714 ms | 27856 → 3481 ms |

The RAM disk alone gave a small change for PostgreSQL (for example
3105 → 3052 ms on `macos-15`). The garage settings gave most of the gain.
`sudo mdutil` for each volume took 0.4 s to 1.7 s, one run each. The p95
values are in the job logs. These numbers come from one day; the bench
campaign repeats them on other days.

## What works

| Feature | macOS |
| --- | --- |
| `pit undercut exec` | Starts one program with the no-sync library. |
| `pit undercut --tmpfs DIR:SIZE` | Makes a RAM disk. The action name in the results is `ramdisk`. |
| `pit undercut --hygiene` | Stops Spotlight indexing. |
| `pit undercut --revert` | Undoes the RAM disk and the Spotlight change. |
| `pit garage preset NAME --format args`, `conf`, `brew` | Settings for a database that runs without Docker. |
| `pit telemetry` | Records a `macos` section and gives the macOS checks of `pit telemetry doctor`. |

`pit sectors` samples on Linux only. On macOS, the command runs and `pit` writes the step span and one warning.

## Runners tested

The macOS checks of `pit` run on these GitHub-hosted runner labels:

| Label | Architecture |
| --- | --- |
| `macos-15` | arm64 |
| `macos-26` | arm64 |
| `macos-15-intel` | x86_64 |

Other macOS labels are not tested.

## Start a program with the library

On macOS, `pit undercut` does not insert the library into the job. It writes `PIT_NOSYNC_LIB`, the path of the library. Use `pit undercut exec` to start one program with the library.

This is the help text of `pit undercut exec`:

```text
Start one program with the no-sync library.

pit reads the library path from PIT_NOSYNC_LIB, which pit undercut writes.
It inserts the library into the one program (LD_PRELOAD on Linux,
DYLD_INSERT_LIBRARIES on macOS), then pit replaces itself with the program.

On macOS, the library removes itself from DYLD_INSERT_LIBRARIES when it
loads. Thus only the program gets the library. A program that it starts with
exec, posix_spawn, system() or a shell runs without the library. A forked
child keeps the library. On macOS, pit does not insert the library into a
system program, a script with a system interpreter, an arm64e program or a
program with the hardened runtime.

When PIT_NOSYNC_LIB is not set (the durable profile, a pull request from a
fork) or the library is refused, pit starts the program without the library.

Exit codes: the exit code of the program; 127 when the program is not found;
126 when pit cannot start it; 2 when there is no command.

Usage:
  pit undercut exec [--inherit] -- COMMAND [ARGUMENT...] [flags]

Examples:
  pit undercut exec -- postgres -D "$PGDATA"
  pit undercut exec --inherit -- "$(brew --prefix)/bin/python3" -m pytest
  go test -exec "pit undercut exec --" ./...

Flags:
  -h, --help      help for exec
      --inherit   macOS: keep the library for one more program, for a launcher such as the Homebrew python3
```

`pit undercut --check-bin` warns when a program cannot get the library. On macOS, the default list is `postgres`, `mysqld`, `redis-server`, `python3`, `node` and `go`.

## The five limits

1. No job-wide mode. `pit` does not set `DYLD_INSERT_LIBRARIES` for the job. Only a program that you start with `pit undercut exec` gets the library.
2. System programs and `arm64e` programs do not get the library. pit starts a program in `/usr`, `/bin`, `/sbin` or `/System`, and a script with such an interpreter, without the library. The reason: on Apple silicon some of these programs stop with exit code 134 when they get the library (`/bin/sync` and `/usr/bin/env`; `/bin/sh` on macOS 15). They are `arm64e` programs, and the library has no `arm64e` part. This is the probable cause, not a proved one. A Mac with System Integrity Protection on is not tested.
3. The hardened runtime. A program with the hardened runtime gets the library only when its entitlements have both `com.apple.security.cs.allow-dyld-environment-variables` and `com.apple.security.cs.disable-library-validation`. Else `pit` starts the program without the library. An example is the Go toolchain of `actions/setup-go`.
4. Launchers. A launcher, for example the Homebrew `python3`, starts the real program. The real program gets the library only with `--inherit`. `--inherit` keeps the library for one more program only.
5. The library leaves the children. The library removes itself when it loads, so the programs that the program starts do not get it. A forked child keeps it.

### Why there is no job-wide mode

On the arm64 runners, some system programs are `arm64e` programs, and the library has no `arm64e` part. In a test with a job-wide setting, some of them stopped with exit code 134. The programs that stop depend on the runner:

| Program | `macos-15` | `macos-26` | `macos-15-intel` |
| --- | --- | --- | --- |
| `/bin/sync`, `/usr/bin/env` | stop, exit code 134 | stop, exit code 134 | load the library |
| `/bin/sh` | stops, exit code 134 | loads the library | loads the library |
| `/bin/bash`, `/bin/zsh` | load the library | load the library | load the library |

The cause is probable, not proved: the `arm64e` programs. System Integrity Protection (SIP) is not the cause. SIP is off on the GitHub macOS runners. A host with SIP on is not measured.

One rule applies to all runners, because a job-wide setting breaks the job on the arm64 runners.

### One program, not its children

The scope is one program. To wrap a program that a tool starts, put the wrapper in the tool setting. For Go tests, use `-exec`:

```sh
go test -exec "pit undercut exec --" ./...
```

Only the test binaries get the library. The Go toolchain (`go`, `compile`, `link`) has the hardened runtime and does not get it.

### Launchers

The Homebrew `python3` is a launcher. It starts the real program with `exec`, so the real program has no library. `--inherit` sets `NOSYNC_INHERIT=1` for the launcher. Each program that loads the library lowers the count by one, so the library goes to one more program only. `NOSYNC_INHERIT` is a count from 1 to 8 in `libnosync`, but `pit` sets it to 1 only.

Risk: a system program, for example `/bin/sh`, can stop when it gets the library.

## Examples

Start a database with the library:

```sh
pit undercut exec -- postgres -D "$PGDATA"
```

Start the Homebrew `python3` with `--inherit`:

```sh
pit undercut exec --inherit -- "$(brew --prefix)/bin/python3" -m pytest
```

A workflow step:

```yaml
jobs:
  test:
    runs-on: macos-26
    steps:
      - uses: actions/checkout@v7
      - uses: pitcrew-ci/action@v0
        with:
          undercut: fast
          hygiene: true
      - name: Test with the no-sync library
        run: go test -exec "pit undercut exec --" ./...
```

This example needs pit v0.3.0 and later. Only the test binaries get the library. The Go toolchain is hardened, so it does not get the library.

## Databases without Docker

The macOS arm64 runners have no Docker. Install the database with Homebrew and start it as a normal process. Use `pit garage preset NAME --format brew`. It prints a shell script that installs the formula, writes the settings and starts the service. The script exists for `postgres`, `mysql`, `mariadb`, `redis` and `valkey`.

```sh
pit garage preset postgres --format brew | bash
```

The two other new formats do not depend on the system:

- `args`: the server arguments on one line, with no image. Example: `postgres -D "$PGDATA" $(pit garage preset postgres --format args)`.
- `conf`: lines for the config file of the service. Append them to `postgresql.conf`, `my.cnf` or `redis.conf`.

This is the `args` output for `postgres`:

```text
-c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=512MB -c checkpoint_timeout=30min
```

The settings in the config file need no library. For MySQL, start `mysqld` directly and not `mysqld_safe`. `mysqld_safe` is a shell script, so only its interpreter would get the library.

## RAM disk

`--tmpfs DIR:SIZE` makes a RAM disk on macOS. The result of `pit undercut` is `skipped` when `SIZE` is more than 50 % of the memory. The standard arm64 runner has 7 GB of RAM, and the RAM disk and the database share it. Use a `SIZE` of 2 GB or less on that runner.

The reason text of the result includes the device name. To remove the RAM disk by hand, run `hdiutil detach` with that device. Or run `pit undercut --revert`.

## Spotlight

`--hygiene` stops Spotlight indexing. `pit` runs `mdutil -i off` for each volume where indexing is on. Spotlight indexing is a setting for each volume, so a volume that `pit` did not change keeps its state. `pit` records each volume in the revert manifest, and `pit undercut --revert` turns indexing on again for these volumes only. A short job can lose time, because the `mdutil` command takes time. On the GitHub runners, `mdutil` took 0.4 s to 1.7 s (one run on each runner, 2026-12-04).

## Persistent Macs

:::caution
Use these steps on a runner that ends with the job. A Mac that you own, or a self-hosted runner, keeps the changes after the job.
:::

`pit` treats a runner as persistent when it is not in GitHub Actions, or when `RUNNER_ENVIRONMENT` is not `github-hosted`. On a persistent runner, `pit` refuses the host changes unless you give `--allow-persistent`. Use `--ephemeral` when the runner ends with the job.

On a persistent Mac, remember these facts:

- A RAM disk holds memory until you detach it. A reboot removes it and its data.
- Spotlight indexing is a setting for each volume. `--hygiene` changes it for the volumes that `pit` lists in the manifest.
- Run `pit undercut --revert` after the job. It is safe to run it more than once. The manifest is in `$XDG_STATE_HOME/pitcrew` or `~/.local/state/pitcrew`.

## Telemetry

`pit telemetry` records a `macos` section. `pit telemetry doctor` gives these macOS checks:

| Check | Level | Meaning |
| --- | --- | --- |
| `spotlight_on` | INFO | Spotlight indexes the root volume. Use `pit undercut --hygiene`. |
| `memory_pressure` | WARN | The memory pressure level is warning or critical. Use a smaller RAM disk or a larger runner. |
| `rosetta` | WARN | The probe ran under Rosetta. Use the arm64 build. |
| `sip_off` | INFO | SIP is off. The hosted runners have SIP off. |
| `no_docker` | INFO | No Docker server runs. Use `pit garage preset NAME --format brew`. |

## What pit never does on macOS

`pit` never does these things:

- It never switches SIP off, and never asks you to do it.
- It never changes Gatekeeper, XProtect, MRT or the quarantine database.
- It never removes, replaces or adds a code signature.
- It never writes `DYLD_INSERT_LIBRARIES` to a global place: `GITHUB_ENV`, `launchctl setenv`, `/etc/launchd.conf` or a shell profile.
- It never sets `DYLD_FORCE_FLAT_NAMESPACE`.
- It never copies a system program.
- It never makes a RAM disk larger than 50 % of the memory.
- It never changes Time Machine, software update or power settings.
