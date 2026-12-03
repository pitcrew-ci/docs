---
title: pit garage
description: CI-safe settings for data stores.
---

`pit garage` gives CI-safe settings for data stores.

```
pit garage list
pit garage preset NAME [--version V] [--format docker-args|compose|env|services] [--tmpfs-size 1g] [--no-tmpfs]
pit garage apply SERVICE [--container NAME] [--restart] [--strict]
```

Formats: `docker-args`, `compose` (a Docker Compose fragment), `env` and `services` (a GitHub `services:` entry). The default format is `docker-args`.

:::caution
For CI only. Never use these settings in production. Every preset carries this note.
:::

## Presets

### postgres

- Args: `-c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=2GB -c checkpoint_timeout=30min -c random_page_cost=1.1`
- Env: `POSTGRES_INITDB_ARGS=--no-sync`
- tmpfs: `/var/lib/postgresql/data` for PostgreSQL 17 and earlier. `/var/lib/postgresql` for 18 and later, and for no version or `latest`. Every format uses this rule. The `docker-args` output uses `--tmpfs`, which is a tmpfs in the container.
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

## Service containers in GitHub Actions

A `services:` entry in a GitHub workflow has `image`, `env`, `ports`, `volumes`, `options` and `credentials`. It has no `command` and no `entrypoint`. Thus the server flags of a preset cannot go in the entry.

Use two steps:

1. Print the entry with `pit garage preset NAME --format services`. Copy it into the workflow.
2. After the container starts, run `pit garage apply NAME`. It sets the flags that the entry cannot hold.

The `services` format prints `image`, `env`, `ports` and `options`. The `options` string holds a sized `--tmpfs`, a health check and the label `pit.garage=NAME`. A comment names the flags that need `apply`.

```
pit garage preset postgres --version 17 --format services --tmpfs-size 1g
```

```yaml
services:
  postgres:
    image: postgres:17
    env:
      POSTGRES_INITDB_ARGS: --no-sync
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    options: --tmpfs /var/lib/postgresql/data:rw,size=1g --health-cmd "pg_isready -U postgres" --health-interval 2s --health-timeout 5s --health-retries 30 --label pit.garage=postgres
```

The command prints the comment lines before the `services:` line. They are not shown here.

The tmpfs size is a flag: `--tmpfs-size` takes a number with `k`, `m` or `g`. The default is `1g`. The tmpfs uses RAM, so keep it smaller than the free memory of the runner. Use `--no-tmpfs` to leave it out. The tmpfs folder depends on the version. The PostgreSQL images declare a volume at the data path. For 17 and earlier it is `/var/lib/postgresql/data`. For 18 and later, and for no `--version` or `latest`, it is `/var/lib/postgresql`, because these images keep the data in a versioned folder below it. A tmpfs on the parent folder of a 17 image would be hidden by the volume.

### Example workflow

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:17
        env:
          POSTGRES_INITDB_ARGS: --no-sync
          POSTGRES_PASSWORD: postgres
        ports:
          - "5432:5432"
        options: --tmpfs /var/lib/postgresql/data:rw,size=1g --health-cmd "pg_isready -U postgres" --health-interval 2s --health-timeout 5s --health-retries 30 --label pit.garage=postgres
    steps:
      - uses: actions/checkout@v4
      - uses: pitcrew-ci/action@v0
      - run: pit garage apply postgres
      - run: go test ./...
```

### pit garage apply

`pit garage apply SERVICE` changes a running container. It finds the container by the label `pit.garage=SERVICE`, then by the image name. Use `--container` with a name or an ID when no container, or more than one, matches.

| Service | Method |
| --- | --- |
| `postgres` | `ALTER SYSTEM SET`, then `SELECT pg_reload_conf()` |
| `mysql`, `mariadb` | `SET GLOBAL` |
| `redis`, `valkey` | `CONFIG SET` |

`mongodb`, `elasticsearch` and `opensearch` are not supported. The MongoDB flag is a start option. The other two get all settings from `env`.

PostgreSQL settings:

- A reload changes `fsync`, `synchronous_commit`, `full_page_writes`, `max_wal_size`, `checkpoint_timeout` and `random_page_cost`.
- `wal_level` and `max_wal_senders` need a restart. Without `--restart`, `apply` skips them and says why.
- With `--restart`, `apply` runs `docker restart` and waits until `pg_isready` answers. The wait limit is `--wait` (default 60 s).
- `apply` does not restart a container that has a tmpfs. A restart removes the data and the file that `ALTER SYSTEM` wrote. The two settings stay skipped. The reload settings stay in effect.
- `--db-user` sets the PostgreSQL user (default `postgres`).

MySQL and MariaDB settings:

- `SET GLOBAL` changes `innodb_flush_log_at_trx_commit`.
- `innodb_doublewrite` is dynamic only in MySQL 8.0.30 and later. Other servers: `apply` skips it.
- `log_bin` and `performance_schema` are read-only at run time. `apply` skips them.

Redis and Valkey: `CONFIG SET save ""` and `CONFIG SET appendonly no`.

Exit codes: 0 when no setting fails, 1 when a setting or a docker command fails, 2 for a usage error (an unknown service, or no container found). With `--strict`, a skipped setting gives exit 1. `apply` records each setting as a `pitcrew.garage.apply` event. The job summary shows them in a "Garage" table.

:::note
Tested: PostgreSQL 17 (reload, restart and `SHOW` of the values) and PostgreSQL 18 with a tmpfs (reload, and the refused restart). The MySQL, MariaDB, Redis and Valkey paths have unit tests with a fake docker only. They did not run against a real server.
:::

## Reported speedups

Third-party case studies, collected in our research notes, report that data store settings like these make disk-bound database test suites 6x to 59x faster. We have no public link for these case studies yet. PitCrew did not measure this. These numbers are not PitCrew results.

## Later, not in v0.1

- Linker setup (mold, lld)
- sccache
- Allocator preload (mimalloc)

See [Safety](/safety/).
