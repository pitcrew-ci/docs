---
title: Faster service containers with --health-start-interval
description: "Check a service container each 500 ms at the start. Measured: MongoDB 6 s to 2 s, MySQL on x64 13.6 s to 5.7 s, PostgreSQL and Redis no gain."
lastUpdated: 2027-01-02
---

Docker checks a new service container only at each health interval. Add `--health-start-period 60s` and `--health-start-interval 500ms` to the `options` of a slow service. The step "Initialize containers" went from about 6 s to 2 s for MongoDB. For MySQL on x64, it went from 13.6 s to 5.7 s (medians of 5 jobs, run 47308322077). PostgreSQL, Redis and Valkey showed no gain.

## What to add

Add the start options to the `options` key of the service. The options need Docker 25 or later (API 1.44).

```yaml
services:
  db:
    image: mongo
    options: >-
      --health-cmd "mongosh --quiet --eval 'db.hello().ok'"
      --health-interval 2s
      --health-timeout 5s
      --health-retries 30
      --health-start-period 60s
      --health-start-interval 500ms
```

In the start period, Docker runs the health command each start interval. A failure in the start period does not count as a retry. After the start period, Docker uses `--health-interval`.

`pit garage preset NAME --format services` prints these options for each supported database. See [pit garage](/commands/garage/).

## What it gains

The container becomes healthy earlier. The "Initialize containers" step of the job ends earlier.

## Measured

Bench run: 47308322077. Runner labels: `ubuntu-24.04` and `ubuntu-24.04-arm`. The metric is the wait time of the "Initialize containers" step for a job with one `services:` entry. The values are medians of 5 jobs. The comparison is the options without the start values against the options with the start values.

| Service | Without | With | Note |
| --- | --- | --- | --- |
| mongodb | 6.0 s to 6.3 s | 2.0 s | 500 ms start interval |
| mysql, x64 | 13.6 s | 5.7 s | 500 ms start interval |
| postgres, redis, valkey | 2.03 s | 2.03 s | no gain |

On mysql on arm64 and on mariadb, the change stayed below the noise.

Experiment folder: [docker](https://github.com/pitcrew-ci/bench/tree/main/experiments/docker).

## Limits

- The runner reads the service health after about 2 s, 6 s, 14 s and 30 s. A service that is healthy before the first read gets no gain.
- A container that never becomes healthy fails later. For postgres, the bench measured about 61 s without and 119 s with the start values.
- Elasticsearch and opensearch showed no gain and twice the probes. Do not add the start values for them.
- The options need Docker 25 or later. An older Docker refuses them.
