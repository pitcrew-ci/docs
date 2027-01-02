---
title: Faster Python coverage in CI with COVERAGE_CORE=sysmon
description: "Set COVERAGE_CORE=sysmon for line coverage on Python 3.12 or later. Measured with the tests of black on Python 3.12: 62.5 % less time for the test step."
lastUpdated: 2027-01-02
---

Set `COVERAGE_CORE=sysmon` when you measure line coverage on Python 3.12 or later. With the tests of black on `ubuntu-24.04`, the test step took 62.5 % less time on Python 3.12. On Python 3.13, it took 60.2 % less (run 47411288599). The line totals did not change. Do not use it with `branch = True` on Python 3.13: all 45 runs failed.

## What to add

Set the environment variable `COVERAGE_CORE` to `sysmon` for the step that measures coverage.

```yaml
- name: Tests with coverage
  env:
    COVERAGE_CORE: sysmon
  run: python -m pytest --cov
```

The project must measure line coverage only. Set `branch = False` in the coverage settings.

## What it gains

coverage.py uses the `sys.monitoring` interface of Python 3.12 and later. The test step runs faster. The line totals did not change in the bench.

## Measured

Bench run: 47411288599. Runner label: `ubuntu-24.04`, x86_64. Project: the test suite of black. The numbers are the median wall time of the test step. The gain is the median of the gains of 3 jobs.

| Python | Default core | sysmon core | Gain | n |
| --- | --- | --- | --- | --- |
| 3.12, line coverage | 54.4 s | 20.9 s | -62.5 % | 45 |
| 3.13, line coverage | 85.8 s | 34.1 s | -60.2 % | 36 |

On Python 3.12, the covered lines were 9337 of 10189 lines with both cores.

Experiment folder: [maybe-rerun](https://github.com/pitcrew-ci/bench/tree/main/experiments/maybe-rerun).

## Limits

- Branch mode does not work on Python 3.13 in the bench. coverage.py 7.18 prints a warning, and the project turns warnings into errors. All 45 runs failed. Do not set `COVERAGE_CORE=sysmon` with `branch = True` on Python 3.13.
- The bench measured one architecture: x86_64. The result for arm64 is not measured.
- The bench measured one project. Other projects can give other numbers.
- The 3 jobs ran on different CPU types. The pooled spread is wide. The job gains are the better measure.
