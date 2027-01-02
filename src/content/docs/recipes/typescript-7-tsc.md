---
title: Type check with TypeScript 7
description: Run tsc --noEmit with TypeScript 7 in place of TypeScript 6.
lastUpdated: 2026-12-19
---

## What to add

Install `typescript@7.0.2` for the type check step in place of 6.0.3.

This is a toolchain change. It is not a setting. Check the project first. Run `tsc --noEmit` with TypeScript 7 on a branch. Make sure that the `tsconfig.json` of the project gives no option errors. Fix the options that TypeScript 7 does not accept before you change the CI job.

```yaml
- name: Install TypeScript
  run: |
    npm install --prefix "$RUNNER_TEMP/tsc" --no-audit --no-fund --ignore-scripts typescript@7.0.2
    "$RUNNER_TEMP/tsc/node_modules/.bin/tsc" --version
- name: Type check
  run: "$RUNNER_TEMP/tsc/node_modules/.bin/tsc" --noEmit -p tsconfig.json
```

## What it gains

The type check step is shorter. The peak memory of the step is lower.

## Measured

Project: playwright, commit `0fe3c1fd5fc8f8e6a59ec552587e8a70c10d609c`. Command: `tsc --noEmit -p tsconfig.json` with the `tsconfig.json` of the repository root. Both versions came from one pinned install in a folder outside the repository. Runner label: `ubuntu-26.04`, x64, 4 vCPU. Node 26.15.0. Bench commit: `eccfddc`. n = 10 rounds.

The values are medians of the step time. The gain is the median of the paired differences (treated minus standard), with a bootstrap 95 % confidence interval.

| Side | Median step time | Peak RSS |
| --- | --- | --- |
| Standard (TypeScript 6.0.3) | 12.72 s | 1.27 GB to 1.30 GB |
| Treated (TypeScript 7.0.2) | 2.69 s | 1.15 GB |

The median paired difference is -9.96 s (-78.3 %). The 95 % confidence interval is -11.79 s to -6.79 s.

Workflow: [pair-x-t1-tsc7](https://github.com/pitcrew-ci/bench/blob/eccfddc/.github/workflows/pair-x-t1-tsc7.yml).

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

- The bench measured one project. Other projects can give other numbers.
- The step time is the time of the type check only. The install of TypeScript is not in it.
- The bench measured the type check, not the emitted code. It used `--noEmit`.
- Other tools in your build can need TypeScript 6. Check them before you change the version for the whole project.
- The runner CPU type differed between jobs. The jobs ran on shared runners.
