---
title: Faster pip install in CI with PIP_COMPILE=0
description: "PIP_COMPILE=0 skips the bytecode compile at install time. Measured with wagtail: the install took 30.1 % less time, install plus import plus tests 7.5 %."
lastUpdated: 2027-01-02
---

Set `PIP_COMPILE=0` for the install step. pip then writes no bytecode, and Python compiles each module at its first import. With wagtail on `ubuntu-24.04`, the install took 30.1 % less time. The install, the first import and the tests together took 7.5 % less (n = 25, run 47411288599). The first import is slower, so measure the complete job.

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
