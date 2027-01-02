---
title: Start PostgreSQL or MySQL in a step instead of services
description: "Start the database in a step during the install. Measured with PostgreSQL 17 and MySQL 8.4 on x64 and arm: 45 % to 51 % less job time than a services entry."
lastUpdated: 2027-01-02
---

The runner starts a `services:` container before the first step. The job waits for the image pull and for the server. Start the database in a step with `pit garage`, and let the image pull run during the install step. On GitHub-hosted runners, the job took 45 % to 51 % less time than with a default `services:` entry. The run used PostgreSQL 17 and MySQL 8.4 on x64 and arm (n = 12, run 47446446819). A job with a short install step gains less.

## PostgreSQL: use the start input

For PostgreSQL, the action has an input that replaces the script below. It needs action v0.4.7 and pit 0.4.6, or later.

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      start: postgres:19
  - uses: actions/checkout@v7
  - run: pip install -r requirements.txt
  - run: pit garage start --wait
  - run: pytest
    env:
      DATABASE_URL: postgres://postgres:postgres@localhost:5432/postgres
```

- The image pull and the server start run in the background during the next steps. Make the action the first step.
- The step `pit garage start --wait` is necessary. It waits until the database is healthy. It fails the job when the database does not start.
- To set the user, the password or the port, run `pit garage start` in a step. See [pit garage](/commands/garage/#start-in-the-background).

### Why there is no start input for MySQL

We measured a prototype of the input before we built it. For MySQL, it gave no clear gain over the script below on x64, and it was slower on arm. Use the script below for MySQL. It makes the job 45 % to 53 % shorter than a default `services:` entry in the same run.

The table shows the job time with a background start minus the job time with the script below: the median difference of the two jobs of each round, and a 95 % interval. A negative value means that the background start is faster. Runner labels: `ubuntu-26.04` and `ubuntu-26.04-arm`, n = 12 for each variant.

| Database | x64 | arm | Bench run |
| --- | --- | --- | --- |
| MySQL 9.7 (prototype) | -1.5 s [-3.7, 0.2] | +1.6 s [0.3, 3.5] | 51311157344 |
| PostgreSQL 19 (prototype) | -3.3 s [-7.0, 1.1] | -5.5 s [-10.6, -2.5] | 51311157344 |
| PostgreSQL 19 (`pit garage start`) | -2.6 s [-6.1, 4.1] | -2.5 s [-3.4, -1.2] | 53166880408 |

For PostgreSQL, the gain over the script is clear on arm and not proven on x64. Against a default `services:` entry, `pit garage start` made the median job 45 % (x64) and 48 % (arm) shorter.

With MySQL, the job still waited about 10 s after the install step, as long as the script needs to start the server. The bench did not show the cause.

## Other databases: start with a script

The runner starts a `services:` entry before the first step. Nothing else in the job can run in that time. Start the database in a step instead. Then the image pull and the install step run at the same time.

The bench used these steps for the variant `step-garage`. The `prepull` input of the action starts the image pull in the background. The step "start the database" runs `docker run` with the output of `pit garage preset`.

```yaml
steps:
  - uses: pitcrew-ci/action@v0
    with:
      prepull: postgres:19
      strict: 'true'
  - uses: actions/checkout@v7
  - name: install
    run: pip install -r requirements.txt
  - name: start the database
    run: |
      args=$(pit garage preset postgres --version 19 --format docker-args --health)
      eval "docker run -d --name db -p 5432:5432 $args"
      until [ "$(docker inspect -f '{{.State.Health.Status}}' db)" = healthy ]; do
        sleep 0.1
      done
  - name: test
    run: pytest
```

The step uses these commands of the experiment script:

- `pit garage preset NAME --version V --format docker-args --health` prints the `docker run` arguments of the garage preset, with the tuned health options.
- `docker run -d --name NAME -p PORT:PORT ARGS` starts the container.
- `docker inspect -f '{{.State.Health.Status}}' NAME` is read every 0.1 s until the value is `healthy`.

The bench used the same `docker run` options and passed no other environment value. The bench replaced the image tag in the output with an image reference with a digest. The `eval` keeps the quotes of the health options. A job with a `docker run` step has no `job.services` context. Use `localhost` and the published port.

## What it gains

The database image is pulled during the install step. The container starts with the garage preset. The job time is shorter than with a `services:` entry.

## Measured

Bench run: 47446446819. Runner labels: `ubuntu-24.04` and `ubuntu-24.04-arm`. The databases are PostgreSQL 17 and MySQL 8.4. The metric is the job time from the job start to the end of a fixed test workload. The values are medians, n = 12 for each variant, database and label. The job start has a resolution of 1 s.

The base is `svc-default`: a `services:` entry with the health options of the GitHub documentation example. The ranges below cover the four cells (two databases, two labels).

| Variant | Change of the job time against `svc-default` | Verdict |
| --- | --- | --- |
| `svc-tuned`: `services:` entry with the health options of `pit garage preset` | -4.5 % to -26.9 % | SHIP in 2 cells (postgres), MAYBE in 2 cells (mysql) |
| `svc-garage`: `services:` entry as `pit garage preset NAME --format services` prints it | -33.3 % to -39.2 % | SHIP in 4 cells |
| `step-garage`: the steps above | -45.1 % to -51.2 % | SHIP in 4 cells |
| `step-seccomp`: as `step-garage`, with the no-sync seccomp profile | -43.2 % to -51.6 % | SHIP in 4 cells |

Medians of the job time, in seconds:

| Variant | postgres, x64 | mysql, x64 | postgres, arm | mysql, arm |
| --- | --- | --- | --- | --- |
| `svc-default` | 51.2 | 56.5 | 55.2 | 61.0 |
| `svc-tuned` | 39.8 | 46.6 | 40.4 | 58.2 |
| `svc-garage` | 33.8 | 37.7 | 35.2 | 37.1 |
| `step-garage` | 27.0 | 31.0 | 27.0 | 32.0 |
| `step-seccomp` | 29.1 | 31.0 | 26.7 | 29.9 |

With the same garage preset, `step-garage` against `svc-garage` gives -13.6 % to -23.4 %. This is SHIP in 3 cells and MAYBE in 1 cell (mysql, arm). The IQRs overlap in that cell.

The seccomp profile gave no proven gain on top of `step-garage`. The change is +7.5 % to -6.8 %. This is NO in 2 cells and MAYBE in 2 cells.

All numbers come from run 47446446819. The tables with the quartiles are in the [experiment README](https://github.com/pitcrew-ci/bench/blob/main/experiments/services-start/README.md).

## Limits

- The bench did not measure macOS, other database versions, other install steps, a cached image, the containerd image store or the post steps of the job.
- A SHIP needs a lower median and IQRs that do not overlap. A change inside the spread is not a SHIP.
- The job start has a resolution of 1 s. Shared runners give wide IQRs in some cells.
- The install step of the bench was `pip install` with pinned hashes. A job with a shorter install step has less time to hide the image pull.
- A `services:` entry is the only way to get a container before the first step. A step starts the container later in the job.
- The recipe [Health start interval for services](/recipes/health-start-interval/) shows the health options for a `services:` entry. See [pit garage](/commands/garage/) for the presets.
