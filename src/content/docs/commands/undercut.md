---
title: "pit undercut: skip fsync and use tmpfs on a CI runner"
description: pit undercut makes a CI job wait less for the disk. It skips sync calls with a preload library, mounts tmpfs folders and stops background services.
lastUpdated: 2027-01-02
---

`pit undercut` changes the runner so that the job waits less for the disk.

```
pit undercut [--profile fast|durable] [--nosync skip|count|off] \
  [--tmpfs DIR:SIZE]... [--hygiene] [--check-bin NAME]... \
  [--allow-fork] [--allow-persistent] [--ephemeral] [--revert] [--strict]
pit undercut exec [--inherit] -- COMMAND [ARGUMENT...]
```

Defaults: profile `fast`, nosync `skip`, no tmpfs, hygiene off, `--check-bin` is `go` and `docker`. Repeat `--check-bin NAME` for more names.

pit v0.3.0 and later also run on macOS. See [macOS](/start/macos/). A section below names each macOS difference.

`pit undercut` never asks a question. All root actions use `sudo -n`.

## Profiles

- `fast` is for pull requests.
- `durable` is for nightly and release runs. It changes nothing. It only records the profile.

One workflow file can serve both tiers.

## nosync

`pit` downloads `libnosync-<libc>-<x86_64|aarch64>.so` from the libnosync release. `pit` reads the program interpreter (`PT_INTERP`) of `/bin/sh` to choose the libc. If `/bin/sh` has no interpreter, `pit` uses `musl` when a musl loader file exists. Else it uses `glibc`.

- In GitHub Actions, `pit` appends `LD_PRELOAD`, `NOSYNC_MODE` and `NOSYNC_DIR=<results>/nosync` to the `GITHUB_ENV` file.
- Outside Actions, `pit` prints `export NAME=VALUE` lines for the shell. It changes no file outside the results folder.

Modes: `skip` skips the sync calls and counts them. `count` only counts them. `off` does nothing. `pit` never writes `/etc/ld.so.preload`.

## tmpfs

`--tmpfs DIR:SIZE` puts a folder in RAM. The size is required, for example `2g` or `512m`. Without a size, `pit` exits with 2.

`pit` runs `sudo -n mkdir -p DIR`. Then it runs `sudo -n mount -t tmpfs -o size=<N>m,mode=1777 tmpfs DIR`. The data is lost at reboot and uses RAM.

## hygiene

`--hygiene` stops and masks these units when they are active:

- `apt-daily.timer`
- `apt-daily-upgrade.timer`
- `man-db.timer`
- `plocate-updatedb.timer`
- `snapd.service`
- `unattended-upgrades.service`

It uses `sudo -n systemctl stop` and `sudo -n systemctl mask`.

## exec

`pit undercut exec -- COMMAND` starts one program with the no-sync library. `pit` reads the library path from `PIT_NOSYNC_LIB`, which `pit undercut` writes. It inserts the library into that one program (`LD_PRELOAD` on Linux, `DYLD_INSERT_LIBRARIES` on macOS). Then `pit` replaces itself with the program.

- `--inherit` (macOS): keep the library for one more program, for a launcher such as the Homebrew `python3`. `pit` sets `NOSYNC_INHERIT=1`. The library goes to one more program only.
- When `PIT_NOSYNC_LIB` is not set (the durable profile, a pull request from a fork) or `pit` refuses the library, `pit` starts the program without the library.
- Exit codes: the exit code of the program; 127 when the program is not found; 126 when `pit` cannot start it; 2 when there is no command.

```sh
pit undercut exec -- postgres -D "$PGDATA"
go test -exec "pit undercut exec --" ./...
```

In the `go test` line, only the test binaries get the library. The Go toolchain has the hardened runtime.

## macOS

On macOS, `pit undercut` differs in these points:

- nosync: `pit` does not insert the library into the job. It writes `PIT_NOSYNC_LIB`. Use `pit undercut exec` for each program. The five limits are on the [macOS](/start/macos/) page.
- `--tmpfs DIR:SIZE` makes a RAM disk. The action name is `ramdisk`. The result is `skipped` when `SIZE` is more than 50 % of the memory. The reason text of an applied result includes the device name, so that you can run `hdiutil detach`.
- `--hygiene` stops Spotlight indexing with `mdutil -i off`, for each volume where indexing is on.
- `--check-bin NAME` warns when the program cannot get the library. The default list on macOS is `postgres`, `mysqld`, `redis-server`, `python3`, `node` and `go`. The action name is `inject_check`.
- The measured macOS gain is on the [macOS page](/start/macos/#measured-gain).

## Revert

`pit undercut --revert` undoes the host changes that `pit` recorded in the revert manifest (`undercut-revert.json`). It is safe to run it more than once. The change kinds in the manifest are `unmask`, `umount`, `rmdir`, `ramdisk` and `spotlight`. The revert actions are `revert_unmask`, `revert_umount`, `revert_ramdisk` and `revert_spotlight`. On macOS, `ramdisk` entries detach a RAM disk that `pit` made, after checks of the device. `spotlight` entries turn indexing on again for the volumes that `pit` changed.

## Persistent runners

`pit` treats a runner as persistent when it is not in GitHub Actions, or when `RUNNER_ENVIRONMENT` is not `github-hosted`. On a persistent runner, `pit` refuses the host changes unless you give `--allow-persistent`. It uses the nosync mode `count` in place of `skip`. `--ephemeral` (or `PIT_RUNNER_EPHEMERAL=1`) means the runner ends with the job. On a persistent runner, the manifest is in `$XDG_STATE_HOME/pitcrew` or `~/.local/state/pitcrew`.

## Static binary check

`--check-bin NAME` looks for a program in `PATH`. If it is a static ELF binary, `pit` reports: `static binary: LD_PRELOAD has no effect`. The nosync skip cannot apply to such a program.

The skip has these blind spots:

- Static binaries (Go with `CGO_ENABLED=0`, static musl Rust).
- Setuid programs. The loader ignores `LD_PRELOAD`. `sudo` removes it.
- io_uring.
- A glibc and musl mismatch. A musl library in a glibc process: the loader ignores it, prints one line on stderr, and the program runs. A glibc library in a musl process: the process stops with exit code 127. `pit` detects the libc first to avoid this. A later step can start a dynamic musl program on a glibc runner. That program gets the glibc library from `GITHUB_ENV`. For such jobs, set `nosync: off`.

## Without root

If `sudo -n` fails, `pit` skips tmpfs and hygiene and gives a reason. The exit code is 0. With `--strict`, a skipped action is a failure. The static check and the fork guard never fail a strict run.

## Fork guard

For a `pull_request` or `pull_request_target` event from a fork, `fast` becomes `durable`. `pit` writes a WARN record. `--allow-fork` turns the guard off. See [Safety](/safety/).

## Records

Each result is one log record named `pitcrew.undercut.action`. The attributes are `pitcrew.undercut.action` (`nosync`, `tmpfs`, `hygiene`, `static_check`, `fork_guard`, and on macOS `ramdisk`, `inject_check`, `exec`), `pitcrew.undercut.result` (`applied`, `skipped`, `failed`), `pitcrew.undercut.reason` and `pitcrew.undercut.profile`. See [Results](/results/).

## Not supported

- `vm.dirty_*` and THP `madvise` tuning
- Docker `log-driver local`
- DNS `ndots`
- OverlayFS `volatile`
