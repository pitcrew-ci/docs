---
title: "Cache node_modules or run npm ci: measured on GitHub Actions"
description: "Restore node_modules from a cache keyed on the lock file. Measured with 3 projects: install plus first command took 37 % to 61 % less time than with npm ci."
lastUpdated: 2027-01-02
---

Restore `node_modules` from a cache, and run `npm ci` only when the lock file changed. The bench measured the restore, the install and the first project command on GitHub-hosted runners. They took 37 % to 61 % less time than with `npm ci` and a restored npm cache. The run used 3 projects on x64 and arm (n = 16, run 47441940519). A new Node version needs a new cache key.

## Restore node_modules

### What to add

Cache the `node_modules` folder. Key the cache on the lock file. Run `npm ci` only when the cache has no entry.

```yaml
steps:
  - uses: actions/checkout@v7
  - uses: actions/setup-node@v7
    with:
      node-version: 26
  - id: nm
    uses: actions/cache@v6
    with:
      path: node_modules
      key: nm-${{ runner.os }}-${{ runner.arch }}-${{ hashFiles('package-lock.json') }}
  - if: steps.nm.outputs.cache-hit != 'true'
    run: npm ci
  - run: npm test
```

The key holds the runner OS and architecture. A native module in `node_modules` is built for one of them. Add the Node version to the key when it changes.

### What it gains

On a cache hit, the job has no install step. The job restores the folder and runs the project command.

### Measured

Bench run: 47441940519. Runner labels: `ubuntu-24.04` and `ubuntu-24.04-arm`. Node 24 and npm 11. The metric is the total time of the restore, the install and the first project command. The values are medians, n = 16 for each project and label. The base is `npm ci` with a restored npm cache. The bench emptied the page cache before each measurement.

The restore of `node_modules` gave -36.9 % to -61.4 % of the total time. The verdict is SHIP in 6 of 6 cells.

| Project | Label | `npm ci` total | `node_modules` restored | Change |
| --- | --- | --- | --- | --- |
| boiler (1298 lock entries) | x64 | 15.9 s | 8.0 s | -49.8 % |
| helmet (295 lock entries) | x64 | 35.1 s | 22.1 s | -36.9 % |
| nest (1628 lock entries) | x64 | 18.2 s | 10.1 s | -44.6 % |
| boiler | arm | 17.1 s | 6.6 s | -61.4 % |
| helmet | arm | 29.0 s | 17.3 s | -40.2 % |
| nest | arm | 24.2 s | 12.0 s | -50.4 % |

All rows: run 47441940519. The restored folders were 18 MB to 99 MB. The restore took 1.3 s to 3.8 s.

## pnpm and bun

pnpm and bun are package managers that you can choose. They are not features of pit. The numbers are facts, not advice. The bench used a restored pnpm store and a restored bun cache, with `--frozen-lockfile`. It made the lock files from the `package-lock.json`.

Change of the total time against `npm ci`, run 47441940519, n = 16:

| Package manager | Change of the total time | Verdict |
| --- | --- | --- |
| pnpm | -18.0 % to -42.3 % | SHIP in 5 of 6 cells, MAYBE in 1 cell (boiler, arm) |
| bun | -22.8 % to -47.0 % | SHIP in 6 of 6 cells |

The pnpm store keeps the results of build scripts. With a warm store, the build scripts do not run again. This is normal pnpm behavior. It is part of the pnpm number. The bench allowed the build scripts of dependencies for pnpm and bun, so that all three tools ran the same scripts. The time of the scripts is part of the install time.

The project command was not faster in most cells. For helmet it was slower with pnpm (+9.6 % on x64, NO) and with bun (+7.2 % on x64, NO). The gain comes from the install.

## What gave no gain

- `NODE_COMPILE_CACHE` with an empty folder gave no change of the project command against no compile cache. The change was -1.7 % to +0.6 %. The verdict is NO in 3 cells and MAYBE in 3 cells.
- A kept compile cache needs a restore. The total time with the restore was slower than with no compile cache in 6 of 6 cells (+0.9 % to +46.2 %, NO 6 of 6).
- Quiet npm settings (`audit=false`, `fund=false`, `update-notifier=false`, `progress=false`, `loglevel=error`) changed the total time by -2.1 % to -12.6 %. The verdict is MAYBE in 6 of 6 cells. The change stays inside the spread on Node 24 and npm 11. The install time alone was SHIP in 2 of 6 cells.

## Limits

- The bench did not measure macOS, other Node versions, the time to save a cache entry or a cache miss.
- The bench cold installs (empty cache, n = 1 for each label) are notes. They are not verdicts.
- The three projects are public, pinned projects with an npm lock file. Your project can give other numbers.
- A restored `node_modules` folder does not run the install scripts again. A change to a global tool or to the Node version needs a new key.
- A run on Node 22 and npm 10 (run 47377255656) used other settings. Do not compare the quiet settings numbers of the two runs.

Experiment folder: [node-install](https://github.com/pitcrew-ci/bench/blob/main/experiments/node-install/README.md).
