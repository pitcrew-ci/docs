---
title: Other CI systems
description: How to use pit in a CI system that is not GitHub Actions, and in a shell.
---

`pit` is one static binary. It works in any CI system and in a shell. The GitHub Action is one integration. This page shows how to use `pit` without the action.

The facts on this page come from the [README of pit](https://github.com/pitcrew-ci/pit#readme). The options are those of pit v0.4.4.

## Install pit

Install `pit` in the job with one of the ways in [Install](/start/install/). Then run `pit version`. It prints `pit <version>`.

## Set the variables in the shell

In GitHub Actions, `pit undercut` writes its variables to `GITHUB_ENV`. Elsewhere, `pit` prints `export` lines for the shell. Use `eval` to set them in your shell:

```sh
eval "$(pit undercut --nosync skip)"
```

With `--nosync`, `pit` downloads libnosync. On Linux, it sets `LD_PRELOAD`, `NOSYNC_MODE`, `NOSYNC_DIR` and `PIT_NOSYNC_LIB`. `PIT_NOSYNC_LIB` is the path of the library.

The other options print their variables in the same way. For example, `--seccomp file` sets `PIT_SECCOMP_PROFILE` and `PIT_SECCOMP`. It needs this line:

```sh
eval "$(pit undercut --seccomp file)"
```

See [pit undercut](/commands/undercut/) for all options. Read [Safety](/safety/) before you use the profile `fast`.

## Persistent runners

`pit` treats a runner as persistent when it is not in GitHub Actions. Thus each runner of a different CI system is a persistent runner for `pit`, unless you tell `pit` that it is not.

Host changes stay after the job. On Linux, these are the `--tmpfs` mounts and the `--hygiene` stop and mask of units. On a runner that lives after the job, they change all later jobs.

On a persistent runner and without `--allow-persistent`, `pit` does this:

- It skips `--tmpfs` and `--hygiene`. It records a skipped action with the reason.
- It uses the `--nosync` mode `count` in place of `skip`. The nosync library changes only the environment of the job, so it stays on.
- It gives no seccomp permit and writes no seccomp profile file. This holds also for `--seccomp file`.

You have two options to change this:

- `--allow-persistent` allows host changes on a persistent runner.
- `--ephemeral` or `PIT_RUNNER_EPHEMERAL=1` is for a runner that ends with the job, for example an ARC pod. Use it in place of `--allow-persistent`. It has the same effect.

```sh
eval "$(pit undercut --nosync skip --ephemeral)"
```

## Revert the changes

`pit` records each host change and each npm variable in `undercut-revert.json` before it makes the change. On a persistent runner, the file is in the state folder. The state folder is `$XDG_STATE_HOME/pitcrew`, else `~/.local/state/pitcrew`.

Run the revert at the end of the job, or by hand:

```sh
eval "$(pit undercut --revert)"
```

- The revert unmounts the tmpfs directories. It unmasks the units and starts them again.
- Outside GitHub Actions, the revert prints `unset` lines for the npm variables of `--npm-env quiet`. The `eval` applies them to your shell.
- It is safe to run the revert more than once.
- `--revert` does not combine with `--tmpfs`, `--hygiene` or `--allow-persistent`.

## Results

`pit` appends results to the file `results.otlp.jsonl` in the results folder. The results folder is the first of these that is set: `$PIT_DIR`, `$RUNNER_TEMP/pitcrew`, `$XDG_STATE_HOME/pitcrew`, `~/.local/state/pitcrew`.

Outside GitHub Actions, the results file lives after the job, and each `pit undercut` call adds to it. Each call writes a run id. `pit summary` shows only the Undercut rows of the latest call.

`pit summary` writes a Markdown summary. Outside GitHub Actions, the summary goes to stdout.

```sh
pit summary
pit export --format json --out results.json
```

`pit export` can also send the results to an OTLP endpoint. See [Results](/results/) and [pit summary and export](/commands/export/).
