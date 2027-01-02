---
title: "pit stewards: lint GitHub Actions workflow files"
description: pit stewards lint reports risky and slow patterns in .github/workflows as text, JSON or SARIF. It runs no workflow and makes no network call.
lastUpdated: 2027-01-02
---

`pit stewards lint` reads the files in `.github/workflows` and reports risky and slow patterns. The command is static. It never runs a workflow, never calls an API, and never reads a secret. It makes no network call.

```
pit stewards lint [PATH] [--public auto|true|false] [--fail-on error|warning|note|never]
        [--sarif FILE] [--format text|json] [--disable ID]... [--trusted-owner NAME]...
        [--no-record]
```

- `PATH` is a repository root. The default is the current folder. A `PATH` that does not exist gives exit code 2.
- With no workflow files, the command prints `No workflow files.` and exits with 0.
- `--public` tells the command if the repository is public. With `auto`, the command reads `repository.private` in the file at `GITHUB_EVENT_PATH`. In all other cases the repository is private. On a laptop, use `--public true` for a public repository. `PIT001` and `PIT002` are errors only for a public repository and a runner that is self-hosted or not known.
- `--fail-on` sets the lowest level that gives exit code 1. The default is `error`. The value `never` turns it off. A file that cannot be parsed always gives exit code 1.
- `--sarif FILE` also writes a SARIF 2.1.0 file. The name `-` is not accepted.
- `--format json` writes a list of the findings with the keys `rule_id`, `rule_name`, `level`, `message`, `path`, `line`, `column` and `job`.
- `--disable ID` turns off a rule for all files. Repeat the flag for more rules. An unknown ID, and `PIT000`, give exit code 2.
- With no workflow files, `--sarif FILE` still writes a SARIF file with no result.
- `--trusted-owner NAME` adds an owner that `PIT005` trusts. The owners `actions` and `github` are always trusted. In GitHub Actions, the owner of `GITHUB_REPOSITORY` is trusted too.
- The command appends the findings to the results file as OTLP log records. `--no-record` turns this off. `pit summary` shows them in a "Stewards" section.

## Use on a laptop

```sh
pit stewards lint . --public true
```

## Use in a workflow

```yaml
- name: Lint the workflow files
  run: pit stewards lint . --fail-on warning --no-record
```

## Upload to GitHub code scanning

Write a SARIF file, then upload it. Private repositories need GitHub Code Security for code scanning.

```yaml
permissions:
  contents: read
  security-events: write

steps:
  - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
    with:
      persist-credentials: false
  - name: Lint the workflow files
    run: pit stewards lint . --sarif pit.sarif --fail-on never --no-record
  - uses: github/codeql-action/upload-sarif@915412ff23e8b7659517e607487dbeae018f2934 # v4.39.5
    with:
      sarif_file: pit.sarif
```

The file has one run, the list of all rules, and one result for each finding. File paths are relative to the repository root and use `/`. Each result has a fingerprint that does not change when the line moves.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | No finding at or above the `--fail-on` level. |
| 1 | One finding or more at or above the `--fail-on` level, or a file that cannot be read or parsed. |
| 2 | Usage error: a bad flag, a `PATH` that does not exist, or an unknown rule ID. |

A finding message names the key and the pattern. It never has the text of a `run:` script or a value of `env:` or `with:`.

## Rules

Rule IDs are stable. A rule that is removed later keeps its ID reserved.

### pit000

Name: `parse-error`. Level: error.

The file is not valid YAML, has no `jobs` map, has more than one YAML document, is not a regular file, or is larger than 4 MiB. The other files are still checked. `PIT000` cannot be turned off.

### pit001

Name: `privileged-container`. Level: error or warning, see below.

The level is error for a public repository when the runner is self-hosted or not known (an expression, a group or a label that is not a GitHub-hosted label). It is warning in other cases, because a GitHub-hosted runner gives root to the job already.

It finds `--privileged` in `jobs.*.container.options` or in `jobs.*.services.*.options`. It finds an image whose name has `dind`. It finds `--privileged` in a `run:` line that has `docker run` or `docker create`.

A privileged container gives the job root access to the runner. Remove the option, or use a rootless tool.

```yaml
# Bad
services:
  docker:
    image: docker:29-dind
    options: --privileged
```

```yaml
# Good
steps:
  - run: docker build .
```

### pit002

Name: `docker-socket`. Level: error or warning, as for `PIT001`.

It finds `/var/run/docker.sock` in `container.volumes`, in `services.*.volumes`, in an `options` string, or in a `run:` line with `docker run`.

The Docker socket gives the job root access to the runner. Use a service container or a rootless build.

```yaml
# Bad
container:
  image: alpine:3
  volumes:
    - /var/run/docker.sock:/var/run/docker.sock
```

```yaml
# Good
container:
  image: alpine:3
```

### pit003

Name: `shared-cache`. Level: warning.

A cache is written in the pull-request zone and read in the release zone.

- A workflow is in the pull-request zone when it has the trigger `pull_request` or `pull_request_target`.
- A workflow is in the release zone when it has the trigger `release`, or `push` with a `tags` filter, or `push` with a branch pattern that starts with `release`.
- For `actions/cache`, `actions/cache/save` and `actions/cache/restore`, the cache identity is the `key` text with each `${{ ... }}` expression replaced by `*`. For `docker/build-push-action` and `docker buildx build`, it is the `ref=` value of a `type=registry` cache, or the bucket and name of a `type=s3` cache.

For `actions/cache`, the rule fires only when the writing workflow has the trigger `pull_request_target`. The GitHub documentation says that a cache that a `pull_request` run creates is made for the merge ref (`refs/pull/N/merge`). Only re-runs of that pull request can restore it. A `pull_request_target` run uses the base branch, so its cache is shared with other runs of the base branch. Registry and S3 caches have no branch scope, so the rule always fires for them.

A key is not shared when an expression in it has `github.event_name`, `github.ref`, `github.ref_name`, `github.head_ref` or `github.event.pull_request.number`. In a `pull_request_target` run, `github.ref` and `github.ref_name` are the base branch, so they do not count there. A reader that has `github.ref` in its key is still found for a `pull_request_target` writer. Add one of them to the key or the cache reference, or do not read the cache in the release workflow.

```yaml
# Bad: one registry cache for pull requests and releases
cache-to: type=registry,ref=ghcr.io/o/r:cache
```

```yaml
# Good: the reference has the event name
cache-to: type=registry,ref=ghcr.io/o/r:cache-${{ github.event_name }}
```

### pit004

Name: `pr-target-checkout`. Level: error.

A workflow with the trigger `pull_request_target`, `workflow_run` or `issue_comment` gets code from the pull request. The rule finds these forms:

- A step `uses: actions/checkout@...` whose `with.ref` has `github.event.pull_request.head`, `github.event.pull_request.merge_commit_sha`, `github.head_ref`, `github.event.workflow_run.head` or `refs/pull/`. The rule ignores case, spaces, quotes and brackets (`github['event']['pull_request']`).
- A `with.ref` that names `env.X`, when `X` holds one of these patterns in the `env` of the step, the job or the workflow.
- A `run:` line that starts `gh pr checkout`, or starts a git command that gets code (`fetch`, `pull`, `checkout`, `switch`, `clone`, `worktree add`, `reset`, `merge`, `cherry-pick`) and has `pull/<number>/head`, `pull/<number>/merge` or one of the patterns. A command start is the line start, or the place after `&&`, `||`, `;`, `|`, `sudo` or an environment assignment. A line that only names the head SHA (a status, a comment, `git log`) is not a finding. A script line that starts with `#` is skipped.

These triggers run with secrets and a write token. The trigger `issue_comment` runs on the default branch, so `refs/pull/...` there is code from a pull request. Code from the pull request can then steal them. Check out the base branch, or run the code in a workflow without secrets.

```yaml
# Bad
on: pull_request_target
steps:
  - uses: actions/checkout@v7
    with:
      ref: ${{ github.event.pull_request.head.sha }}
```

```yaml
# Good
on: pull_request
steps:
  - uses: actions/checkout@v7
```

### pit005

Name: `unpinned-action`. Level: warning.

A step `uses:` or a job `uses:` (a reusable workflow) has an owner that is not trusted, and a ref that is not 40 hexadecimal characters. Paths that start with `./` are not checked. A `docker://` image needs `@sha256:`.

A tag or a branch can move. Pin the action to a full commit SHA, and write the tag in a comment.

```yaml
# Bad
- uses: some/action@v1
```

```yaml
# Good
- uses: some/action@0123456789abcdef0123456789abcdef01234567 # v1
```

### pit006

Name: `missing-timeout`. Level: note.

A job with `steps` has no `timeout-minutes`. A job that hangs runs for 360 minutes by default. This rule is also a speed check.

```yaml
# Bad
jobs:
  test:
    runs-on: ubuntu-latest
```

```yaml
# Good
jobs:
  test:
    runs-on: ubuntu-latest
    timeout-minutes: 15
```

### pit007

Name: `missing-concurrency`. Level: note.

A workflow with the trigger `pull_request` or `pull_request_target` has no `concurrency` key at the workflow level, and not in every job. A new push does not cancel the old run. This rule is also a speed check.

```yaml
# Good
concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true
```

### pit008

Name: `duplicate-run`. Level: note.

A workflow has the triggers `push` and `pull_request`, and the `push` trigger has no `branches` filter (or the filter is `**`). A pull request from a branch of the same repository then runs the workflow twice for the same commit.

```yaml
# Bad
on:
  push:
  pull_request:
```

```yaml
# Good
on:
  push:
    branches: [main]
  pull_request:
```

### pit009

Name: `missing-path-filter`. Level: note.

The `pull_request` trigger has no `paths` and no `paths-ignore`. A change in docs only runs the full workflow.

Do not use a path filter on a workflow that a required status check needs. A skipped workflow leaves the check pending and blocks the merge.

```yaml
# Good
on:
  pull_request:
    paths-ignore: ["**.md", "docs/**"]
```

### pit010

Name: `full-matrix`. Level: note.

A job has a matrix of four jobs or more, in a workflow that runs for every pull request or for every push. The rule counts the lists in `strategy.matrix` and the `include` entries. It does not count a matrix that comes from an expression.

Run a smaller matrix on pull requests. Run the full matrix on the default branch or on a schedule.

### pit011

Name: `workflow-run-artifact`. Level: warning.

A workflow with the trigger `workflow_run` downloads an artifact of another run. The rule finds `actions/download-artifact` with `run-id` or `github-token`, `dawidd6/action-download-artifact`, and a `run:` line with `gh run download`.

A `workflow_run` workflow has secrets. The artifact of the first run can come from code of a pull request. Treat it as data that is not trusted. Do not run it, and do not read it into a shell or an expression.

## Suppression

Write a comment `# pit-ignore: PIT005` after the text on the line of the finding. That comment covers its own line only. A comment alone on a line covers that line and the next line. Use commas for more than one ID: `# pit-ignore: PIT005, PIT006`. Text after the IDs is not read. `--disable ID` removes a rule for all files.

The command finds the comments with a text scan of the file. A shell comment in a `run:` block also works. A finding in a `run:` block has the line of the script, so the comment must be on that line or alone on the line before it. For a command with `\` line ends, the finding is on the first line of the command.

## Limits

- The rules read text patterns. They do not evaluate expressions, matrix values, composite actions, or reusable workflows in other repositories. A finding can be wrong, and a real problem can be missed.
- `PIT003` reads `restore-keys` and `docker build --cache-to` (without `buildx`) not at all. It uses a simple model of zones. A release that runs from a push to `main` is not in the release zone.
- `PIT001` finds `run:` lines only in the forms `docker run` and `docker create`. `PIT002` finds the socket in `run:` lines only in the form `docker run`. Docker Compose files are not read.
- `PIT004` does not follow a pull request ref that comes from a step output, a matrix value, a composite action or a reusable workflow in another repository. It reads text, not values.
- `PIT001` and `PIT002` treat a runner label such as `ubuntu-22.04-custom` as GitHub-hosted, because it has the form of a hosted label.
- `PIT005` trusts an owner by name. An owner can still move a tag.
- The loader does not follow YAML merge keys (`<<`). A double key is not reported.
- `--public auto` knows the visibility only in GitHub Actions.
- GitHub code scanning has limits for a SARIF file. The command does not check them.
- `PIT006`, `PIT007`, `PIT008`, `PIT009` and `PIT010` can make many notes in a large repository. They are notes, so they do not change the exit code by default.
