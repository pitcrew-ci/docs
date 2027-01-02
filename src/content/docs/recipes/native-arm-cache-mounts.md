---
title: Native arm runners and BuildKit cache mounts
description: Build each image platform on its own runner, and keep cache mounts between jobs.
lastUpdated: 2026-12-06
---

## Native arm runners instead of QEMU

### What to add

Build each platform on a runner of the same architecture. Then merge the two images into one manifest.

```yaml
jobs:
  build:
    strategy:
      matrix:
        include:
          - platform: linux/amd64
            runner: ubuntu-26.04
          - platform: linux/arm64
            runner: ubuntu-26.04-arm
    runs-on: ${{ matrix.runner }}
    steps:
      - uses: actions/checkout@v7
      - run: >-
          docker buildx build --platform ${{ matrix.platform }}
          --output type=image,name=REGISTRY/IMAGE,push-by-digest=true,name-canonical=true,push=true .
  merge:
    needs: build
    runs-on: ubuntu-26.04
    steps:
      - run: docker buildx imagetools create -t REGISTRY/IMAGE:TAG REGISTRY/IMAGE@DIGEST_AMD64 REGISTRY/IMAGE@DIGEST_ARM64
```

Replace `REGISTRY/IMAGE`, `TAG` and the two digests with your values. Each build job must pass its digest to the merge job.

### What it gains

The arm64 build does not run in an emulator. The wall time is the time of the slower leg plus the merge.

### Measured

Bench run: 47317208702. The metric is the time of a build for both platforms. The "QEMU" value is one build job with an emulated arm64 leg on `ubuntu-24.04`. The "native" value is the slower leg of a matrix of `ubuntu-24.04` and `ubuntu-24.04-arm`, plus the merge. n is 9 for the QEMU jobs and 15 for the native jobs.

| Workload | QEMU | Native | Gain |
| --- | --- | --- | --- |
| Go (node_exporter) | 259 s | 29 s plus 0.06 s merge | -89 % |
| Python service image | 543 s | 71 s plus 0.08 s merge | -87 % |

### Limits

- The start time of the extra jobs is not in the numbers.
- The legs run in parallel. They need two runners at the same time.
- A cross compile is a third way for Go. It needs no arm runner. It took 43.7 s in the same run, which is slower than the native legs.
- The bench measured two workloads. Other images can give other numbers.

## BuildKit cache mounts between jobs

### What to add

A `RUN --mount=type=cache` step keeps its cache inside the BuildKit builder. A new runner starts with an empty builder. To keep the cache between jobs, save the mounts to the Actions cache at the end of a job, and fill them again at the start of the next job.

1. At the end of the job, copy the cache mounts out with a helper build. Pack them with `zstd -3`.
2. Save the archive with `actions/cache`.
3. At the start of the next job, restore the archive and unpack it.
4. Fill the cache mounts with a second helper build. Then run the real build.

The experiment folder holds the helper Dockerfiles (`Dockerfile.inject` and `Dockerfile.extract` in the `docker` folder) and the script `x-cache-mount-inject.sh`.

The method comes from public earlier work, for example [reproducible-containers/buildkit-cache-dance](https://github.com/reproducible-containers/buildkit-cache-dance). This experiment uses the same idea with its own helper builds and contains no code from that project.

### What it gains

The real build step finds the Go module cache and the Go build cache. It compiles fewer packages.

### Measured

Bench run: 47317208702. Runner label: `ubuntu-24.04`. The workload is cli/cli (cmd/gh). Each round changes one line of `go.mod`. The values are medians, n = 15. The total includes the unpack, the inject, the build and the pack.

| Variant | Total |
| --- | --- |
| Cache mounts empty | 60.7 s |
| Cache mounts restored | 43.9 s (build 12.0 s, pack 15.7 s, inject 16.1 s, unpack 1.6 s) |

The gain in total time is -28 %. The build step alone is 80 % faster.

### Limits

- The pack, inject and unpack steps cost 33 s. A job with a short build gains less.
- The transfer to the Actions cache is not in the loop. Three separate measurements gave 2.4 s to save and 2.6 s to restore for 289 MB.
- Each round of the bench changed a `go.mod` line. A real version bump compiles more packages.
- The bench measured one project.

Experiment folder: [build-svc](https://github.com/pitcrew-ci/bench/tree/main/experiments/build-svc).
