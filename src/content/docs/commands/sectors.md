---
title: "pit sectors: see where the time of a CI step goes"
description: pit sectors runs one command and samples CPU, pressure, disk and memory counters. The input, the output and the exit code of the command do not change.
lastUpdated: 2027-01-02
---

`pit sectors` runs one command. While the command runs, it samples CPU, pressure, disk and memory counters. It writes a step span, phase spans and metrics to the results file.

```
pit sectors [--name NAME] [--interval 1s] [--no-sample] -- COMMAND [ARG...]
pit sectors --mark PHASE
```

The command is transparent. Its input, output and exit code do not change.

## Use in a workflow step

```yaml
- run: pit sectors --name unit-tests -- go test ./...
- run: pit summary
```

## Use on a laptop

```sh
pit sectors --name build -- make -j4
pit summary
```

## Options

| Option | Meaning |
| --- | --- |
| `--name NAME` | The step name. It has 1 to 64 characters. The default is the base name of the program. |
| `--interval D` | The sample period. A Go duration from `100ms` to `60s`. The default is `1s`. |
| `--no-sample` | Do not sample. The step span is still written. |
| `--mark PHASE` | Start a phase in the running step. Do not use it with a command. |

The options of `pit sectors` stop at the first argument that is not an option. Use `--` before the command. The options after the command go to the command.

## Exit codes and signals

| Case | Exit code |
| --- | --- |
| The command ends | The exit code of the command. |
| A signal ends the command | 128 plus the signal number. |
| The command is not found | 127. |
| The command cannot start | 126. |
| A usage error of `pit sectors` | 2. |

The command can also exit with 2. Then you cannot tell it from a usage error by the code alone.

A failure of the sampling or of the results file never changes the exit code. `pit` prints one line on stderr.

On Linux and macOS, `pit` catches SIGINT, SIGTERM, SIGHUP, SIGQUIT, SIGUSR1 and SIGUSR2. When stdin is not a terminal, `pit` starts the command in its own process group and sends each signal to the whole group. With a terminal, it sends each signal to the command only. It waits for the command and then writes the results. When stdin is a terminal, `pit` does not send SIGINT, because the terminal sends it to the command. On Windows, `pit` ignores the interrupt while the command runs.

:::caution
If `pit` gets SIGKILL, it writes no results. GitHub cancels a job with SIGINT, then SIGTERM, then SIGKILL after a short time.
:::

## Phases

A phase is a part of a step. Call `pit sectors --mark PHASE` inside the command to start a phase. `pit` keeps at most 1000 marks and reads at most 1 MiB of the marks file. A phase ends at the next mark or at the end of the step. The time before the first mark is the phase `start`.

```sh
pit sectors --name ci -- sh -c '
  pit sectors --mark build
  make
  pit sectors --mark test
  make test
'
```

When `PIT_SECTORS_MARKS` is not set, `--mark` does nothing and exits with 0. A script can thus have marks with and without `pit sectors`. The step span has no parent. Each phase span is a child of the step span. The scope is `pit.sectors`.

## What `pit` samples

`pit` samples on Linux only. Each value is for the whole machine or container, not for the process.

| Source file | Metric | Unit |
| --- | --- | --- |
| `/proc/stat` | `pitcrew.sectors.cpu.time` (`user`, `system`, `iowait`, `idle`, `steal`) | `s` |
| `/proc/pressure/{cpu,memory,io}` | `pitcrew.sectors.psi.stall_time` (`some`, `full`) | `s` |
| `/proc/diskstats` | `pitcrew.sectors.disk.io` (`read`, `write`) | `By` |
| `/proc/diskstats` | `pitcrew.sectors.disk.busy_time` | `s` |
| `/proc/meminfo` | `pitcrew.sectors.memory.available`, `.dirty`, `.writeback` | `By` |

The counters start at 0 for each step. The disk values count each physical device one time. They leave out partitions and the devices `loop`, `ram`, `zram`, `dm-` and `md`.

## How to read the numbers

- I/O wait is CPU time in which a CPU is idle and waits for disk. I/O stall is the time in which tasks wait for I/O. Stall is the better value when many tasks run.
- "some" is the time in which at least one task waits. "full" is the time in which all tasks wait. A high "some" with a low "full" means that the machine still does other work.
- A mount with compression can write less than the program writes. Test a disk with random data.

## The point limit

Each metric has at most 600 points for each attribute set. At the limit, `pit` keeps every second point and doubles the sample period. The span attribute `pitcrew.sectors.sample_interval` has the last period.

In one measurement, a step of 65 s with `--interval 100ms` had 327 points and a results file of 1.4 MB. The CPU time of `pit` was 0.94 s. This is one measurement on one machine.

## Privacy

`pit` does not record the arguments or the environment of the command. It records the base name of the program and the step name. Names of steps and phases pass through the same path filter as other text that `pit` records.

## Limits

- A command that does not start (126 or 127) writes the event `pitcrew.sectors.error` and no step span.
- The size of the results file has no limit for all steps of a job. One step with 600 points can use about 2.5 MB.
- Sampling works on Linux only. On other systems, the command runs and `pit` writes the step span and one warning on stderr.
- The values are for the whole machine or container. Another job on the same host changes them. A cgroup source is a later task.
- Some kernels and some containers have no `/proc/pressure`. Then there are no pressure metrics. The other metrics are there.
- There are no GPU and no network values yet.
