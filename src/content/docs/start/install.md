---
title: Install the pit CLI
description: Install pit on Linux or macOS with Homebrew, Go, a release archive or a container image. pit is free and open source. SHA-256 sums are in each release.
lastUpdated: 2027-01-02
---

`pit` is one static binary. It is free and open source. The licence is Apache-2.0.

## Release archives

A release has these files:

- `pit_<version>_<linux|darwin|windows>_<amd64|arm64>.tar.gz`. Windows uses `.zip`.
- `checksums.txt` in `sha256sum` format.

The version has no `v`. Linux and macOS (pit v0.3.0 and later) are supported. The Windows archive is not tested yet. See [macOS](/start/macos/). Download the archive for your system. Check it against `checksums.txt`. Put `pit` on your `PATH`.

## Other ways

- Go: `go install github.com/pitcrew-ci/pit/cmd/pit@latest`
- Container image: `ghcr.io/pitcrew-ci/pit:<version>` and `:latest`. It supports linux/amd64 and linux/arm64.
- Homebrew (macOS and Linux): `brew install --cask pitcrew-ci/tap/pit`

Use the image on other CI systems and on your laptop. It runs read and analysis commands only. Host tuning does not use the image.

Each release has archives for Linux, macOS and Windows. Each system has an archive for amd64 and for arm64.

`pit` runs in any CI system and in a shell. In GitHub Actions, `pit` writes its variables to `GITHUB_ENV`. Elsewhere, `pit` prints `export` lines for the shell. See [Other CI systems](/start/other-ci/).

The numbers in [Benchmarks](/benchmarks/) come from GitHub-hosted runners.

## Check the install

Run `pit version`. It prints `pit <version>`.

## Downloads that pit makes

`pit` downloads tool releases (libnosync and the probe) by a pinned version. It checks each file against `SHA256SUMS`.

If the sum does not match, `pit` deletes the file and never loads it. It writes an ERROR log record. It exits with 0. With `--strict` it exits with 1.

## Exit codes

| Code | Meaning |
| --- | --- |
| 0 | Success. This includes an optional action that `pit` skipped. |
| 1 | A failure with `--strict`, or a failure of `export`. |
| 2 | A usage error. |

Next: [GitHub Action](/start/action/) or [pit undercut](/commands/undercut/).
