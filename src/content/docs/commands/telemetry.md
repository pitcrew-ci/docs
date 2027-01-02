---
title: "pit telemetry: read the hardware and settings of a CI runner"
description: pit telemetry reads the CPU, memory, disks, file system and kernel settings of a CI runner. It lists settings that can make a job slower.
lastUpdated: 2027-01-02
---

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

## The macOS section

On macOS (pit v0.3.0 and later), the probe adds a `macos` section. `pit` keeps only these keys: `sip_status`, `spotlight_root`, `memory_pressure_level`, `page_size`, `pages_free`, `pages_active`, `pages_inactive`, `pages_wired`, `pages_compressed`, `pageins`, `pageouts`, `swapins`, `swapouts`, `mem_available_mb`, `rosetta_translated`, `rosetta_installed`, `root_fs_personality`, `root_solid_state`, `root_virtual`, `root_block_size`, `root_encrypted`, `ram_disks`, `softwareupdate_auto_check`, `timemachine_auto_backup`, `brew_prefix_kind`, `brew_version`, `xcode_version`, `hw_model`, `perflevel0_cpus`, `perflevel1_cpus`, `cachelinesize` and `l2cachesize`. The section holds no host name, user name, volume name, UUID or serial number.

See [macOS](/start/macos/).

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
| `spotlight_on` | INFO | macOS: Spotlight indexes the root volume. Use `pit undercut --hygiene`. |
| `memory_pressure` | WARN | macOS: the memory pressure level is warning or critical. Use a smaller RAM disk or a larger runner. |
| `rosetta` | WARN | macOS: the probe ran under Rosetta. Use the arm64 build. |
| `sip_off` | INFO | macOS: SIP is off. No action. Do not set `DYLD_INSERT_LIBRARIES` for the job. |
| `no_docker` | INFO | macOS: no Docker server runs. Use `pit garage preset NAME --format brew`. |
| `root_mount_options` | INFO | Linux (pit v0.3.2 and later): the ext4 or xfs options of `/` that change the cost of fsync: `nobarrier`, `data=`, `commit=`, `discard`. Compare them across runners before you compare nosync gains. |
| `root_discard` | INFO | Linux (pit v0.3.2 and later): `/` uses online discard. A `rm -rf` of a large tree can be slow. Run `fstrim` on a schedule instead. |
| `dpkg_unsafe_io` | INFO | Linux (pit v0.3.2 and later): dpkg has no `force-unsafe-io`, so an apt install does extra syncs. pit does not set this option. Measure it in a throwaway job first. |
| `docker_store` | INFO | Linux (pit v0.3.2 and later): the Docker storage driver, and whether the containerd image store is in use. |

## The probe alone

You can use the probe without `pit`. The repo is `runner-probe`. The release files are `probe.sh`, `compare.py` and `SHA256SUMS`. The action is `pitcrew-ci/runner-probe@v0`. The probe runs on macOS in pit v0.3.0 and later. The standalone probe on bash 3.2 (macOS) is not tested.

See [Results](/results/) for the file format.
