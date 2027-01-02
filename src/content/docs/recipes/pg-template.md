---
title: One PostgreSQL template database for all pytest-xdist workers
description: "Migrate one time, then clone the database for each pytest worker. Measured with saleor in 10 rounds: 29.4 % less time for the test step."
lastUpdated: 2027-01-02
---

Without a template, each pytest-xdist worker migrates its own test database. Run the migration one time with `pit garage pg-template`, and give each worker a clone. With a part of the saleor test suite on `ubuntu-26.04`, the test step took 29.4 % less time (10 rounds, 95 % interval -119.1 s to -37.5 s). The bench measured one project.

## What to add

Run the migration one time with `pit garage pg-template create`. Then make one clone for each test worker with `pit garage pg-template clone`. Run pytest with `--reuse-db` on the clones. See [pit garage pg-template](/commands/garage-pg-template/) for all options.

```yaml
- name: Test
  run: |
    export DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5432/saleor
    export PGADMIN=postgres://postgres:postgres@127.0.0.1:5432/postgres
    DATABASE_URL=$PGADMIN pit garage pg-template create --template saleor_tpl \
      --migrate "DJANGO_SETTINGS_MODULE=saleor.tests.settings .venv/bin/python manage.py migrate --no-input"
    for n in 0 1 2 3; do
      DATABASE_URL=$PGADMIN pit garage pg-template clone --template saleor_tpl --name "test_saleor_gw$n"
    done
    .venv/bin/pytest -n 4 --reuse-db saleor/checkout saleor/warehouse
```

Django names the test database of xdist worker N `test_<name>_gwN`. Set the clone names to the same names. Change the template name, the migrate command and the test paths for your project.

## What it gains

Without the template, each xdist worker migrates its own test database. With the template, the migration runs one time. The workers start from a clone.

## Measured

Project: saleor, commit `b53cd6818e1bfa31037f27285a248bd89aa1dd06`. Tests: the directories `saleor/checkout` and `saleor/warehouse`, 751 tests, `pytest -n 4`. PostgreSQL 19 in a container. pit 0.4.5. Runner label: `ubuntu-26.04`, x64, 4 vCPU. Bench commit: `eccfddc`. n = 10 rounds. All tests passed on both sides in all rounds.

The measured step of the treated side includes the template, the clones and the tests. The values are medians. The gain is the median of the paired differences (treated minus standard), with a bootstrap 95 % confidence interval.

| Side | Median step time |
| --- | --- |
| Standard (`--create-db`) | 273.1 s |
| Treated (template and clones) | 188.7 s |

The median paired difference is -80.4 s (-29.4 %). The 95 % confidence interval is -119.1 s to -37.5 s. In the treated side, the template took 152 s and the tests took 66 s to 69 s. The standard test step took 254 s to 294 s.

Workflow: [pair-x-p4-pg-template](https://github.com/pitcrew-ci/bench/blob/eccfddc/.github/workflows/pair-x-p4-pg-template.yml).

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

- The bench measured one project and one runner label. Other projects can give other numbers.
- The gain depends on the cost of your migration. A short migration gives a small gain.
- The runner CPU type differed between jobs. The jobs ran on shared runners.
- Tests must clean their own data when two tests share a worker. The clone is shared by all tests of one worker.
- Measure your own job before you rely on the number.
