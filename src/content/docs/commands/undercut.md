---
title: pit undercut
description: Remove safe disk waits from a CI runner.
---

:::note
v0.1, not released yet. The release files do not exist yet.
:::

`pit undercut` changes the runner so that the job waits less for the disk.

```
pit undercut [--profile fast|durable] [--nosync skip|count|off] \
  [--tmpfs DIR:SIZE]... [--hygiene] [--check-bin NAME]... \
  [--allow-fork] [--strict]
```

Defaults: profile `fast`, nosync `skip`, no tmpfs, hygiene off, `--check-bin go,docker`.

`pit undercut` never asks a question. All root actions use `sudo -n`.

## Profiles

- `fast` is for pull requests.
- `durable` is for nightly and release runs. It changes nothing. It only records the profile.

One workflow file can serve both tiers.

## nosync

`pit` downloads `libnosync-<libc>-<x86_64|aarch64>.so` from the libnosync release. The libc is `musl` when `/lib/ld-musl-*.so.1` exists. Else it is `glibc`.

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

## Static binary check

`--check-bin NAME` looks for a program in `PATH`. If it is a static ELF binary, `pit` reports: `static binary: LD_PRELOAD has no effect`. The nosync skip cannot apply to such a program.

The skip has these blind spots:

- Static binaries (Go with `CGO_ENABLED=0`, static musl Rust).
- Setuid programs. The loader ignores `LD_PRELOAD`. `sudo` removes it.
- io_uring.
- A glibc and musl mismatch. The loader refuses the library and the program runs without it.

## Without root

If `sudo -n` fails, `pit` skips tmpfs and hygiene and gives a reason. The exit code is 0. With `--strict`, a skipped action is a failure.

## Fork guard

For a `pull_request` or `pull_request_target` event from a fork, `fast` becomes `durable`. `pit` writes a WARN record. `--allow-fork` turns the guard off. See [Safety](/safety/).

## Records

Each result is one log record named `pitcrew.undercut.action`. The attributes are `pitcrew.undercut.action` (`nosync`, `tmpfs`, `hygiene`, `static_check`, `fork_guard`), `pitcrew.undercut.result` (`applied`, `skipped`, `failed`), `pitcrew.undercut.reason` and `pitcrew.undercut.profile`. See [Results](/results/).

## Later, not in v0.1

- `vm.dirty_*` and THP `madvise` tuning
- Docker `log-driver local`
- DNS `ndots`
- OverlayFS `volatile`
