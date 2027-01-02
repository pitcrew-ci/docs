---
title: CI recipes with measured results
description: Changes for a CI workflow with YAML, measured result, run id and limits. For databases, Node, Python, Go, TypeScript, Jest and Docker images.
lastUpdated: 2027-01-02
---

A recipe is one change to a workflow. Each page shows the YAML, the gain, the measured number and the limits.

Each number comes from a run in the public [bench repository](https://github.com/pitcrew-ci/bench). Each page names the run id and links to the experiment folder.

## How to read the numbers

- A minus sign means faster. A plus sign means slower.
- The bench ran on GitHub-hosted runners. Other runners can give other numbers.
- A number holds for the project and the runner label that the page names. Measure your own job before you rely on it.

## List

| Recipe | Bench run |
| --- | --- |
| [Python coverage with sys.monitoring](/recipes/coverage-sysmon/) | 47411288599 |
| [pip install without bytecode compile](/recipes/pip-no-compile/) | 47411288599 |
| [Health start interval for services](/recipes/health-start-interval/) | 47308322077 |
| [Seccomp no-sync filter](/recipes/seccomp-no-sync/) | 47412630087 |
| [Stable file times and image prepull](/recipes/stable-mtime-prepull/) | 47377255656 |
| [Native arm runners and BuildKit cache mounts](/recipes/native-arm-cache-mounts/) | 47317208702 |
| [Start service containers in a step](/recipes/service-containers-in-step/) | 47446446819, 51311157344, 53166880408 |
| [Node install and node_modules cache](/recipes/node-install/) | 47441940519 |
| [One template database for pytest workers](/recipes/pg-template/) | 10 runs, see the page |
| [Type check with TypeScript 7](/recipes/typescript-7-tsc/) | 10 runs, see the page |
| [Jest workers on a 4 vCPU runner](/recipes/jest-max-workers/) | 10 runs, see the page |
| [Redis or Valkey with AOF](/recipes/redis-aof/) | 6 runs, see the page |
