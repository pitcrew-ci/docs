---
title: "Jest on a 4 vCPU runner: 4 workers or the default 3"
description: "--maxWorkers=4 and --workerIdleMemoryLimit=1GB against the default of 3 workers. Measured with one superset shard in 10 rounds: 18.0 % less step time."
lastUpdated: 2027-01-02
---

On a runner with 4 vCPU, Jest starts 3 workers by default. Set `--maxWorkers=4` and `--workerIdleMemoryLimit=1GB`. With one shard of the superset frontend tests on `ubuntu-26.04`, the step took 18.0 % less time (10 rounds, 95 % interval -83.3 s to -20.1 s). The bench changed both options together, and it measured one project.

## What to add

Add two options to the Jest command. On a 4 vCPU runner, the default is 3 workers.

```yaml
- name: Test
  env:
    NODE_ENV: test
    NODE_OPTIONS: --max-old-space-size=8192
  run: npx jest --silent --maxWorkers=4 --workerIdleMemoryLimit=1GB
```

The pair changed both options together. The result does not show which option gives the gain.

## What it gains

Jest runs 4 test files at the same time in place of 3. A worker that uses more than 1 GB of memory restarts when it is idle.

## Measured

Project: superset, directory `superset-frontend`, commit `73f159dc19955307a34b50bd88db6fa289247b6f`. Shard 1 of 6, no coverage. The standard side used the default of the Jest configuration (3 workers). Runner label: `ubuntu-26.04`, x64, 4 vCPU. Node 26.14.0. Bench commit: `eccfddc`. n = 10 rounds. Out-of-memory lines in the log: 0 on both sides.

The values are medians of the step time. The gain is the median of the paired differences (treated minus standard), with a bootstrap 95 % confidence interval.

| Side | Median step time |
| --- | --- |
| Standard (default, 3 workers) | 270.7 s |
| Treated (`--maxWorkers=4 --workerIdleMemoryLimit=1GB`) | 223.3 s |

The median paired difference is -48.6 s (-18.0 %). The 95 % confidence interval is -83.3 s to -20.1 s.

A single earlier run showed the opposite sign. One run is not data. Measure on your own suite, with several rounds.

Workflow: [pair-x-t4-jest-workers](https://github.com/pitcrew-ci/bench/blob/eccfddc/.github/workflows/pair-x-t4-jest-workers.yml).

The 10 runs:

- [50418021486](https://github.com/pitcrew-ci/bench/actions/runs/50418021486)
- [50422022535](https://github.com/pitcrew-ci/bench/actions/runs/50422022535)
- [50425380170](https://github.com/pitcrew-ci/bench/actions/runs/50425380170)
- [50428873349](https://github.com/pitcrew-ci/bench/actions/runs/50428873349)
- [50432134898](https://github.com/pitcrew-ci/bench/actions/runs/50432134898)
- [50434763062](https://github.com/pitcrew-ci/bench/actions/runs/50434763062)
- [50437655176](https://github.com/pitcrew-ci/bench/actions/runs/50437655176)
- [50440532561](https://github.com/pitcrew-ci/bench/actions/runs/50440532561)
- [50443459236](https://github.com/pitcrew-ci/bench/actions/runs/50443459236)
- [50445912818](https://github.com/pitcrew-ci/bench/actions/runs/50445912818)

## Limits

- The bench measured one project and one shard. Other suites can give other numbers.
- The result holds for a runner with 4 vCPU. A runner with another core count has another default.
- The pair changed two options together. Test each option alone on your suite.
- The memory of the runner limits the number of workers. Watch the log for out-of-memory lines.
- The runner CPU type differed between jobs. The jobs ran on shared runners.
