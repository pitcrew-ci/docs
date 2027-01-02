---
title: Stable file times and image prepull
description: Use pit undercut stable-mtime for the Go test cache and pit garage prepull for container images.
lastUpdated: 2026-12-06
---

Both commands came with pit 0.4.0. Both are opt-in.

## Stable file times

### What to add

A new checkout gives each file a new modification time. `go test` then runs each package again. Run `pit undercut stable-mtime` after the checkout and before `go test`. The job must also restore the Go build cache.

```yaml
steps:
  - uses: actions/checkout@v7
  - uses: pitcrew-ci/action@v0
  - uses: actions/cache@v6
    with:
      path: ~/.cache/go-build
      key: gocache-${{ runner.os }}-${{ hashFiles('go.sum') }}
  - run: pit undercut stable-mtime
  - run: go test ./...
```

The default mode `--time blob` makes the time from the git blob id of each file. A changed file gets a new time.

### What it gains

`go test` uses its cache for the packages that did not change.

### Measured

Bench run: 47377255656 (check K1). Runner label: `ubuntu-24.04`. The metric is the time of `go test ./...` with a warm build cache after a new checkout. The values are medians, n = 15. The bench timed a shell prototype of the `blob` mode, not pit code.

| Project | Without | With | Gain |
| --- | --- | --- | --- |
| cli/cli | 9,499 ms | 1,238 ms | -87 % |
| gotify/server | 7,870 ms | 3,032 ms | -61 % |

The prototype step took 45 ms (cli/cli) and 25 ms (gotify/server). `git status` showed no change.

### Limits

- Do not use `--time fixed`. A changed test data file that keeps its size can give an old test result. In the bench, this happened in 3 of 3 jobs. The mode `blob` gave a fresh result.
- Run the command directly after the checkout, before a step changes tracked files.
- A file that git does not track keeps its time.
- The bench used a local clone and a separate build cache folder for each variant. It did not use `actions/checkout` or `actions/cache`.

## Image prepull

### What to add

Start the image pulls in the background. The command returns at once. A later `docker compose up` waits for the same layers.

```yaml
steps:
  - uses: pitcrew-ci/action@v0
  - run: pit garage prepull --compose compose.yaml
  - run: npm ci
  - run: docker compose up -d --wait
```

### What it gains

The image pull runs during the install step. The total time of both steps is shorter.

### Measured

Bench run: 47377255656 (check K8). Runner label: `ubuntu-24.04`. The metric is the total time of the install step plus `docker compose up --wait`. The values are medians, n = 15. The bench timed a shell prototype.

| Stack | Without | With | Gain |
| --- | --- | --- | --- |
| postgres and redis | 16,303 ms | 12,326 ms | -24 % |
| mysql and elasticsearch | 76,045 ms | 66,065 ms | -13 % |

The install step itself was slower by 14 % and 18 %, because it shares the network with the pull. The total time still fell. A later start did not load a layer two times: 194 MB and 940 MB for the two stacks.

### Limits

- A `services:` entry gets no gain. The runner starts it before the first step.
- A failed pull does not fail the job. The later start pulls the image again and reports the error.
- The bench measured the default Docker image store. The containerd image store is not measured.
- The gain depends on the install step. A job with a short install step has less time to hide the pull.

Experiment folder: [keep-checks](https://github.com/pitcrew-ci/bench/tree/main/experiments/keep-checks).
