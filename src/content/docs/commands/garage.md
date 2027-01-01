---
title: pit garage
description: CI-safe settings for data stores.
---

`pit garage` gives CI-safe settings for data stores.

```
pit garage list
pit garage preset NAME [--version V] [--format docker-args|compose|env|services|args|conf|brew]
    [--tmpfs-size 1g] [--no-tmpfs] [--host-port N] [--no-ports] [--db-user U] [--no-command]
pit garage apply SERVICE [--container NAME] [--restart] [--wait 60s] [--db-user U] [--strict]
```

Formats: `docker-args`, `compose` (a Docker Compose fragment), `env` and `services` (a GitHub `services:` entry). The default format is `docker-args`.

In pit v0.3.0 and later there are three more formats. They need no Docker, so they fit macOS:

- `args`: the server arguments on one line, with no image. Example: `postgres -D "$PGDATA" $(pit garage preset postgres --format args)`.
- `conf`: lines for the config file of the service. Append them to `postgresql.conf`, `my.cnf` or `redis.conf`.
- `brew`: a shell script that installs the Homebrew formula, writes the settings and starts the service. It exists for `postgres`, `mysql`, `mariadb`, `redis` and `valkey`. `--version` selects the formula version.

See [macOS](/start/macos/).

:::caution
For CI only. Never use these settings in production. Every preset carries this note.
:::

## Presets

### postgres

- Args: `-c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=512MB -c checkpoint_timeout=30min`
- Env: `POSTGRES_INITDB_ARGS=--no-sync`
- tmpfs: `/var/lib/postgresql/data` for PostgreSQL 17 and earlier. `/var/lib/postgresql` for 18 and later, and for no version or `latest`. Every format uses this rule. The `docker-args` output uses `--tmpfs`, which is a tmpfs in the container.
- Run `ANALYZE` after seeding when autovacuum is off.
- Template databases for tests: see [pit garage pg-template](/commands/garage-pg-template/).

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

A `services:` entry in a GitHub workflow has `image`, `env`, `ports`, `volumes`, `options`, `credentials`, `command` and `entrypoint`. The GitHub.com workflow syntax page documents `command` and `entrypoint`. We did not find them on a GitHub Enterprise Server page, so the format has a switch for that case.

The `services` format prints `image`, `command`, `env`, `ports` and `options`. The `command` key holds the server flags of the preset. The `options` string holds a sized `--tmpfs`, a health check and the label `pit.garage=NAME`. With the `command` key, the service needs no further step.

```
pit garage preset postgres --version 19 --format services --tmpfs-size 1g
```

```yaml
services:
  postgres:
    image: postgres:19
    command: -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=512MB -c checkpoint_timeout=30min
    env:
      POSTGRES_INITDB_ARGS: --no-sync
      POSTGRES_PASSWORD: postgres
    ports:
      - "5432:5432"
    options: --tmpfs /var/lib/postgresql:rw,size=1g --health-cmd "pg_isready -U postgres -h 127.0.0.1" --health-interval 2s --health-timeout 5s --health-retries 30 --health-start-period 60s --health-start-interval 200ms --label pit.garage=postgres
```

The command prints the comment lines before the `services:` line. They are not shown here.

How the runner splits the `command` string into arguments is not documented. The Redis and Valkey flags have an empty value (`--save ""`). Check the first workflow run, or run `pit garage apply` after the start. It sets the same values.

### GitHub Enterprise Server

Use `--no-command` when the server has no `command` key. The entry then has `env` and `options` only. A comment names the server flags that are not in the entry. After the container starts, run `pit garage apply NAME`. It sets them (see below). PostgreSQL `wal_level` and `max_wal_senders` then need `--restart`, which is not possible with a tmpfs.

### Ports, user and options

- `--host-port N` sets the host port. The default is the port of the container (for example `5432:5432`). Two jobs on one self-hosted runner can clash on a fixed host port, so set a different port for each.
- `--no-ports` leaves out `ports`. Use it when the job runs in a container.
- `--db-user U` sets the user in the PostgreSQL health check and sets `POSTGRES_USER`. The default is `postgres`.
- The flags `--tmpfs-size`, `--no-tmpfs`, `--host-port`, `--no-ports`, `--db-user` and `--no-command` act in the `services` format only. In another format, `pit` prints a warning.
- `--version` takes an image tag: the characters `A-Z a-z 0-9 . _ -`, at most 128. The tag must not start with `.` or `-`.

The tmpfs size is a flag: `--tmpfs-size` takes a number with `k`, `m` or `g`. The default is `1g`. The tmpfs uses RAM, so keep it smaller than the free memory of the runner. Use `--no-tmpfs` to leave it out. The tmpfs folder depends on the version. The PostgreSQL images declare a volume at the data path. For 17 and earlier it is `/var/lib/postgresql/data`. For 18 and later, and for no `--version` or `latest`, it is `/var/lib/postgresql`, because these images keep the data in a versioned folder below it. A tmpfs on the parent folder of a 17 image would be hidden by the volume.

### Example workflow

```yaml
jobs:
  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:19
        command: -c fsync=off -c synchronous_commit=off -c full_page_writes=off -c wal_level=minimal -c max_wal_senders=0 -c max_wal_size=512MB -c checkpoint_timeout=30min
        env:
          POSTGRES_INITDB_ARGS: --no-sync
          POSTGRES_PASSWORD: postgres
        ports:
          - "5432:5432"
        options: --tmpfs /var/lib/postgresql:rw,size=1g --health-cmd "pg_isready -U postgres -h 127.0.0.1" --health-interval 2s --health-timeout 5s --health-retries 30 --health-start-period 60s --health-start-interval 200ms --label pit.garage=postgres
    steps:
      - uses: actions/checkout@v7
      - uses: pitcrew-ci/action@v0
      - run: go test ./...
```

### pit garage apply

`pit garage apply SERVICE` changes a running container. Use it with `--no-command`, or when a setting is not in the `command` key. It finds the container by the label `pit.garage=SERVICE`, then by the image name. Use `--container` with a name or an ID when no container, or more than one, matches.

| Service | Method |
| --- | --- |
| `postgres` | `ALTER SYSTEM SET`, then `SELECT pg_reload_conf()` |
| `mysql`, `mariadb` | `SET GLOBAL` |
| `redis`, `valkey` | `CONFIG SET` |

`mongodb`, `elasticsearch` and `opensearch` are not supported. The MongoDB flag is a start option. The other two get all settings from `env`.

PostgreSQL settings:

- A reload changes `fsync`, `synchronous_commit`, `full_page_writes`, `max_wal_size` and `checkpoint_timeout`.
- pit v0.3.0 and later do not set `random_page_cost`. The bench measured that this setting changes the order of rows that a query returns without `ORDER BY`. Some test suites expect one order, and their tests then fail. On the Keystone cell of the bench, the run time was the same with and without it.
- `max_wal_size` is 512MB in pit v0.3.0 and later, so the WAL fits in the 1g tmpfs.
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
Tested: PostgreSQL 17 (reload, restart and `SHOW` of the values), PostgreSQL 18 with a tmpfs (reload, and the refused restart), and PostgreSQL 17 started with the same flags as the `command` key (`docker run`, then `SHOW`). The [bench](/benchmarks/services/) runs `pit garage apply` in GitHub Actions on service containers of PostgreSQL 19, MySQL 9.7, MariaDB 12, Redis 8 and Valkey 9. The bench takes its `services:` entries from `pit garage preset` with `--no-command`, so the `command` text is not proven on GitHub.
:::

## Start in the background

`pit garage start` starts a PostgreSQL container with the preset in a separate process and returns at once. It needs pit 0.4.6 or later.

```bash
pit garage start postgres:19   # first step: returns at once
pip install -r requirements.txt
pit garage start --wait        # before the tests
pytest
```

- `--wait` waits until the database is healthy, at most `--timeout` (default 5 minutes). When the database does not start, it exits with 1 and prints the reason and the last log lines.
- `--db-user`, `--password` and `--host-port` change the defaults (`postgres`, `postgres`, 5432). A second database needs `--name` and `--host-port`.
- The image can have a digest: `postgres:19@sha256:...`.
- `--stop` removes the containers that `pit garage start` started. Use it at the end of a job on a self-hosted runner.
- The command supports `postgres` only. The recipe [Start service containers in a step](/recipes/service-containers-in-step/) shows the script for other databases and the MySQL measurement.

In GitHub Actions, the input `start` of the action runs the first command.

## Reported speedups

Third-party case studies, collected in our research notes, report that data store settings like these make disk-bound database test suites 6x to 59x faster. We have no public link for these case studies yet. PitCrew did not measure this. These numbers are not PitCrew results.

## Later, not in v0.1

- Linker setup (mold, lld)
- sccache
- Allocator preload (mimalloc)

See [Safety](/safety/).
