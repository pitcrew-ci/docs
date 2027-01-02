---
title: pip install without bytecode compile
description: Set PIP_COMPILE=0 to make the install step faster.
lastUpdated: 2026-12-04
---

## What to add

Set the environment variable `PIP_COMPILE` to `0` for the install step.

```yaml
- name: Install
  env:
    PIP_COMPILE: "0"
  run: pip install -r requirements.txt
```

## What it gains

pip does not compile `.pyc` files at install time. The install step is shorter. Python compiles each module when the module is first imported. The compile cost moves to the first import.

The total job time is the measure that counts. It includes the install, the first import and the tests.

## Measured

Bench run: 47411288599. Runner label: `ubuntu-24.04`, x86_64. The values are medians. The gain is the median of the gains of 3 jobs.

| Project and step | Default | PIP_COMPILE=0 | Gain | n |
| --- | --- | --- | --- | --- |
| wagtail, install | 21.8 s | 15.6 s | -30.1 % | 25 |
| wagtail, first import | 2.0 s | 3.2 s | +57.2 % | 25 |
| wagtail, tests | 48.9 s | 49.5 s | +0.4 % | 25 |
| wagtail, total | 75.1 s | 70.2 s | -7.5 % | 25 |
| tc, total | 5.2 s | 4.4 s | -14.7 % | 45 |

The number of `.pyc` files after the wagtail install was 5902 with the default and 411 with `PIP_COMPILE=0`. The test time did not change. The total fell in all 3 jobs.

Experiment folder: [maybe-rerun](https://github.com/pitcrew-ci/bench/tree/main/experiments/maybe-rerun).

## Limits

- The bench measured one architecture: x86_64. Arm64 is not measured.
- The bench used two projects: wagtail and tc. Other projects can give other numbers.
- The first import is slower. A job that imports each module only once gains less. A job that runs from a cached environment may not gain.
- The runner CPU type differed between jobs. The jobs ran 3 at a time on shared runners.
