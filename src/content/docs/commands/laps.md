---
title: "pit laps: find CI steps that got slower"
description: pit laps compares the steps of a run with earlier runs. It calculates p50 and p95 for each step and marks the steps that are slower than the baseline.
lastUpdated: 2027-01-02
---

`pit laps` reads the step spans of many runs. It calculates p50 and p95 for each step. It marks the steps of the recent run that are slower than the baseline. It writes a Markdown table for the job summary.

## Where the durations come from

- The spans of `pit sectors`. Each step span has no parent. The name of the span is the name of the step. A phase span is a child span. Its label is `<step> / <phase>`.
- Each other span in the results. The `pit telemetry` span is one example. It is a step too.

`pit laps` reads the spans of every scope. A span with an end time that is not after its start time is skipped. A span with the status ERROR is a failed sample. A failed sample is not used unless you set `--include-failed`.

## Workflow example

The earlier runs must upload their results. Use the action with `upload-results: true`. The last step of the job compares this job with the history.

```yaml
permissions:
  actions: read
steps:
  # ... the steps of the job, with the action and upload-results: true ...
  - run: pit laps --github --current --branch main --fail-on-regression
    env:
      GITHUB_TOKEN: ${{ github.token }}
```

`--github` reads the artifacts whose name starts with `pitcrew-results-` from the last completed runs. This is the default name of the action. If you set `results-name` in the action, set `--artifact-prefix` to the same prefix. When no artifact matches, `pit laps` prints a line that names the prefix.

Always set `--branch`. Without it, the runs of all branches and of pull requests are in the baseline, and a pull request can change the baseline. With `--fail-on-regression` and no `--branch`, `pit laps` uses the default branch of the repository and says so on stderr. Without `--fail-on-regression`, it prints a warning. `--current` adds the results file of this job as the newest run. A fork has a read-only token. This token is sufficient.

## Local use

Put the results files of many runs in one folder. Each file is one run when it has no run ID.

```
pit laps --from ./results --min-runs 3
```

`--from` accepts a file or a folder. For a folder, `pit laps` reads all `*.otlp.jsonl` files in it, also in sub-folders. You can repeat `--from`.

## How the comparison works

1. Failed samples are dropped.
2. The runs are ordered by the earliest span start. The newest runs are the recent set (`--recent`, 1 by default). The next `--runs` runs are the baseline set (30 by default). Older runs are not used.
3. A run with more than one sample for a step (a matrix or a retry) gives the median of them as the value of the run.
4. p50 and p95 are calculated over the baseline values. The rule is nearest rank: the index is `ceil(p / 100 * n) - 1` of the sorted values, counted from 0. The p95 of fewer than 20 runs is the largest value.
5. The recent value is the `--stat` percentile of the recent values.

A step is a **regression** only when all three conditions are true:

- The recent value is at least the baseline value times (1 + `--threshold` / 100).
- The recent value is at least `--min-delta` more than the baseline value.
- The baseline has at least `--min-runs` runs.

Worked example. A step has 10 baseline runs of 10 s. The recent run takes 13 s. The ratio is 1.3. The threshold is 20 percent, so the limit is 12 s. The difference is 3 s, which is more than 1 s. The verdict is `regression`.

A step has a baseline of 0.1 s and a recent value of 0.2 s. The ratio is 2, but the difference is 0.1 s. This is less than `--min-delta`, so the verdict is `ok`.

The verdicts are `regression`, `improvement`, `ok`, `few runs` (the baseline is too small) and `no recent run` (the step is only in old runs).

With `--recent 1`, one slow run gives a regression. On shared runners this can be noise. For a hard failure, use `--recent 3` or a larger `--threshold`.

## Flags

| Flag | Default | Meaning |
| --- | --- | --- |
| `--from PATH` | none | Results file or folder. You can repeat it. |
| `--github` | off | Read the artifacts of earlier runs from GitHub. |
| `--repo OWNER/NAME` | `GITHUB_REPOSITORY` | The repository. |
| `--event NAME` | push | Trigger event of the runs: `push`, `schedule`, `workflow_dispatch`, `pull_request` or `any`. The default stops a fork pull request with the branch name `main` from entering the baseline. |
| `--workflow FILE` | all workflows | Workflow file name, for example `ci.yml`. |
| `--branch NAME` | all branches; the default branch with `--fail-on-regression` | Branch of the runs. |
| `--artifact-prefix` | `pitcrew-results-` | Name prefix of the results artifacts. |
| `--runs N` | 30 | Baseline runs, 1 to 100. |
| `--recent N` | 1 | Recent runs, 1 to 10. |
| `--current` | off | Add the results file of this job as the newest run. |
| `--min-runs N` | 5 | Baseline runs that a verdict needs. |
| `--threshold PCT` | 20 | Percent above the baseline. Larger than 0. |
| `--min-delta DUR` | 1s | Smallest time difference. |
| `--stat p50\|p95` | p50 | The statistic to compare. |
| `--include-failed` | off | Use failed steps and runs that did not succeed. |
| `--step GLOB` | all | Keep only the matching step labels. You can repeat it. |
| `--format` | markdown | `markdown` or `json`. |
| `--out FILE` | none | Write the output to this file. |
| `--fail-on-regression` | off | Exit with 1 when a regression is found. |
| `--no-record` | off | Do not append the verdicts to the results file. |

The token comes from `GITHUB_TOKEN`, else `GH_TOKEN`. The API base is `GITHUB_API_URL`, else `https://api.github.com`. The token goes only to the API host. It does not go to the download host of an artifact.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | No regression, or regressions without `--fail-on-regression`. |
| 1 | A regression with `--fail-on-regression`, no readable input, or a failure to list the runs. |
| 2 | A usage error. |

An expired artifact or one bad file gives a warning on stderr. It does not stop the command.

## Output

Markdown goes to `--out`. In GitHub Actions it goes to the job summary file. Else it goes to stdout. JSON goes to `--out`, else to stdout.

```
## Laps

Baseline: 10 runs. Recent: 1 runs. Threshold: 20% on p50.

**1 step is slower than the baseline.**

| Step | Job | Runs | p50 s | p95 s | Recent s | Change | Verdict |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| test | build | 10 | 10.0 | 11.0 | 13.0 | +30% | regression |
```

`pit laps` also appends one log record `pitcrew.laps.verdict` for each regression (WARN) and each improvement (INFO) to the results file. Use `--no-record` to stop this.

## Limits

- Matrix jobs with the same job ID share one row, unless the architecture or the OS is different. The median hides the difference between them.
- Artifacts expire after the retention time of the repository. The default is 90 days.
- One request lists the runs. One more request lists the artifacts of each run. One more request downloads each artifact. The downloads are cached in the cache folder of `pit`. In CI the cache is empty for each job, unless you cache the folder.
- GitHub limits the API calls. At the rate limit, `pit laps` stops and uses the results it has.
- At most 100 runs. An artifact larger than 100 MiB is skipped. An artifact with more than 32 MiB of unpacked results or more than 1000 zip entries is skipped. A results file with a line longer than 1 MiB is skipped with a warning.
- An artifact with more than 1000 zip entries is refused before the entries are read.
- Step names come from the results. In the table, `pit laps` escapes Markdown and HTML characters, breaks bare URLs so that they are not links, and cuts each cell to 120 characters.
