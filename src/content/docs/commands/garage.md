---
title: pit garage
description: CI-safe settings for data stores.
---

:::note
v0.1, not released yet. The release files do not exist yet.
:::

`pit garage` gives CI-safe settings for data stores.

```
pit garage list
pit garage preset NAME [--version V] [--format docker-args|compose|env]
```

Formats: `docker-args`, `compose` (a `services:` fragment) and `env`. The default format is `docker-args`.

:::caution
For CI only. Never use these settings in production. Every preset carries this note.
:::

## Presets

### postgres

- Args: `-c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=2GB -c checkpoint_timeout=30min -c random_page_cost=1.1`
- Env: `POSTGRES_INITDB_ARGS=--no-sync`
- tmpfs: `/var/lib/postgresql/data`. The `docker-args` output uses `--tmpfs`, which is a tmpfs in the container.
- Run `ANALYZE` after seeding when autovacuum is off.
- PostgreSQL 18: template cloning with `file_copy_method=clone` on XFS.

### mysql and mariadb

- Args: `--skip-log-bin --innodb-flush-log-at-trx-commit=0 --innodb-doublewrite=0 --performance-schema=OFF`
- tmpfs: `/var/lib/mysql`
- Never use `O_DIRECT` on tmpfs.
- MySQL 8.0.21 and later: `ALTER INSTANCE DISABLE INNODB REDO_LOG`.
- MariaDB 11 and later: do not set `innodb_flush_method`. Use `innodb_data_file_buffering=ON`.

### redis and valkey

- Args: `--save "" --appendonly no`
- Set `--maxmemory`.

### mongodb

- Args: `--wiredTigerCacheSizeGB 0.5`
- tmpfs: `/data/db`
- `storage.journal.enabled: false` was removed in 6.1 and later.
- `ephemeralForTest` was removed in 7.0.

### elasticsearch and opensearch

- Env: `discovery.type=single-node`, `ingest.geoip.downloader.enabled=false`, `ES_JAVA_OPTS=-Xms512m -Xmx512m -XX:TieredStopAtLevel=1` (for opensearch the variable is `OPENSEARCH_JAVA_OPTS`, with the same value)
- Index settings: `index.translog.durability=async`, `index.number_of_replicas=0`, `index.refresh_interval=-1`.
- The host needs `vm.max_map_count>=262144`.

## Reported speedups

Third-party case studies, collected in our research notes, report that data store settings like these make disk-bound database test suites 6x to 59x faster. We have no public link for these case studies yet. PitCrew did not measure this. These numbers are not PitCrew results.

## Later, not in v0.1

- Linker setup (mold, lld)
- sccache
- Allocator preload (mimalloc)

See [Safety](/safety/).
