---
title: "Redis or Valkey in CI: turn off appendfsync always"
description: A Redis service with appendfsync always syncs its writes to the disk. With AOF off, a client that only writes took 48.99 s in place of 180.70 s.
lastUpdated: 2027-01-02
---

This recipe applies only when your service starts with `--appendonly yes --appendfsync always`. The default Redis and Valkey images have AOF off. With these images, the pit settings gave no clear difference.

A Redis service with `appendfsync always` syncs its writes to the disk. With AOF off, a client that only writes took 48.99 s in place of 180.70 s (medians of 30 runs, campaign `2026-12-aof`). A real test suite does other work too, so its gain is smaller.

## What to add

If you can change the `command` of the service, remove the two AOF options. You do not need pit for this.

If you cannot change it, turn AOF off after the container starts:

```yaml
steps:
  - uses: pitcrew-ci/action@v0
  - name: Turn AOF off
    run: pit garage apply redis --container "${{ job.services.redis.id }}"
```

For Valkey, use `pit garage apply valkey` and the id of the Valkey service.

The command runs `CONFIG SET save ""` and `CONFIG SET appendonly no`. See [pit garage](/commands/garage/).

:::caution
After this change, the data in the container is not durable. Use it only for a test database. Do not use it when a test checks persistence or a restart of the server.
:::

## What it gains

With `appendfsync always`, the server syncs the AOF file to the disk for its writes before it answers. With AOF off, it does not write this file.

## Measured

Campaign: `2026-12-aof`, 2026-12-19. Workload: a synthetic Python client that sends small writes (`SET`, `LPUSH`, `INCR`) one at a time, with a `FLUSHDB` after each 200 commands. Redis: 2200 cases of 200 commands. Valkey: 1200 cases of 200 commands. Runner label: `ubuntu-26.04`. pit 0.4.4. Bench commit: `7de3c91`. n = 15 jobs, 30 runs for each variant.

The times are medians of the run time of the client. The difference is AOF off minus AOF on, with a 95 % confidence interval.

| Service | AOF on (`always`) | AOF on, then `pit garage apply` | Difference |
| --- | --- | --- | --- |
| Redis 8 | 180.70 s | 48.99 s | -112.50 s [-149.28, -91.93] |
| Valkey 9 | 91.56 s | 24.91 s | -55.21 s [-67.65, -46.42] |

The containers that never had AOF on took 48.91 s (Redis) and 24.95 s (Valkey). Thus, if you remove the options from the `command`, you get about the same time.

Do not compare Redis with Valkey. The two workloads have a different number of cases.

Workflow: [suite-services](https://github.com/pitcrew-ci/bench/blob/7de3c91/.github/workflows/suite-services.yml).

The 6 runs:

- Redis: [50472863193](https://github.com/pitcrew-ci/bench/actions/runs/50472863193), [50477935707](https://github.com/pitcrew-ci/bench/actions/runs/50477935707), [50482653948](https://github.com/pitcrew-ci/bench/actions/runs/50482653948)
- Valkey: [50476418513](https://github.com/pitcrew-ci/bench/actions/runs/50476418513), [50480754947](https://github.com/pitcrew-ci/bench/actions/runs/50480754947), [50485466039](https://github.com/pitcrew-ci/bench/actions/runs/50485466039)

## Limits

- The bench did not measure `appendfsync everysec`, the default when AOF is on. It syncs about one time each second, so expect a smaller gain.
- The workload does almost only writes. A real test suite does other work too, so its gain is smaller.
- The gain depends on the disk of the runner.
