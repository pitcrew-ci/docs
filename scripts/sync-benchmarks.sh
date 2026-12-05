#!/usr/bin/env bash
# SPDX-License-Identifier: Apache-2.0
# Copy docs/generated/benchmarks/*.md of the bench repo, unchanged.
# campaign.md is written by hand. This script does not touch it.
# Usage: scripts/sync-benchmarks.sh BENCH_REPO
set -euo pipefail

if [ $# -ne 1 ]; then
  echo "usage: $0 BENCH_REPO" >&2
  exit 2
fi
src="$1/docs/generated/benchmarks"
if [ ! -d "$src" ]; then
  echo "not found: $src" >&2
  exit 1
fi
dst="$(cd "$(dirname "$0")/.." && pwd)/src/content/docs/benchmarks"
mkdir -p "$dst"
for f in "$src"/*.md; do
  cp "$f" "$dst/$(basename "$f")"
  echo "wrote $dst/$(basename "$f")"
done
