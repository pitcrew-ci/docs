---
title: pit garage pg-template
description: A migrated PostgreSQL template database and a fast clone for each test file.
---

`pit garage pg-template` makes one migrated PostgreSQL template database. It gives each test file or test worker a clone of it.

:::caution
For CI only. The `url` and `env` outputs hold the database password. Keep them out of the job log.
:::

```
pit garage pg-template create --template NAME (--migrate 'CMD' | --source DB)
        [--fingerprint-files GLOB]... [--force]
pit garage pg-template clone  --template NAME (--name N | --key TEXT | --count N)
        [--if-exists error|reuse|replace] [--format url|env|json]
pit garage pg-template drop   --template NAME [--clones-only]
pit garage pg-template helper jest|pytest|go
Common: [--dsn URL] [--maintenance-db postgres]
        [--strategy auto|clone|file_copy|wal_log|legacy] [--reflink auto|yes|no]
```

The connection comes from `--dsn`, then `DATABASE_URL`, then the libpq variables (`PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD`, `PGDATABASE`). `pit` connects over TCP or a Unix socket. It never runs `docker exec`. The exit code is 0 on success, 1 for a connection, SQL or migration failure, and 2 for a usage error.

## Quick start with a service container

1. Start PostgreSQL as a service container of the job.
2. Run `pit garage pg-template create --template app_tpl --migrate 'npm run migrate' --fingerprint-files 'migrations/*.sql' --dsn postgres://postgres:pit@127.0.0.1:5432/postgres`.
3. Run `pit garage pg-template clone --template app_tpl --count 4 --format env`.

The migrate command gets `PGDATABASE`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` and `DATABASE_URL`. They point to the template.

## Quick start with a local server

Run the same commands with the DSN of the local server. When the server runs on the same host, `pit` reads the data directory and checks the file system.

## Strategy

`--strategy auto` reads `SHOW fsync` and the server version. It follows the measured times below. `pit` prints the chosen strategy and the reason on stderr.

| Server | `fsync` | Strategy with `auto` | What the server does |
| --- | --- | --- | --- |
| before 15 | any | `legacy` | `CREATE DATABASE ... TEMPLATE`, with a checkpoint |
| 15 and later | `off` | `file_copy` | copies the files, with a checkpoint |
| 15 and later | `on` or unknown | `wal_log` | copies the blocks through the WAL |

`auto` never picks `clone`. Use `--strategy clone` (PostgreSQL 18 and later) to set `file_copy_method = clone`. In our measurement it was not faster than `file_copy`.

When the server refuses the strategy, `pit` retries one time without the clause, writes a warning and exits 0. The same happens with SQLSTATE `55006` (the template is in use): `pit` waits 200 ms and retries, up to 5 times.

## Measured times

The numbers come from one run of the integration test on one host. They are not a general result.

- Host: p1, Btrfs, Docker; not a GitHub runner. PostgreSQL in a Docker container (`postgres:17` and `postgres:18`), data directory in a Docker volume. The test passed `--reflink yes` for `clone`, because `pit` cannot see the file system of a container. The file system of the volume itself was not read (the check was denied), so Btrfs is an assumption from the Docker data root.
- Template: 50 tables with a primary key and an index. 30 clones for each strategy. Each time includes the connection. The numbers are p50 and p95 in milliseconds.
- Migration: a new database and the 50 tables, made by SQL statements from a Go process. A real migration tool is slower.

| Case | legacy | wal_log | file_copy | clone | migration |
| --- | --- | --- | --- | --- | --- |
| PG 18, `fsync=off`, empty tables (10 MB) | 195 / 296 | 179 / 224 | 108 / 120 | 115 / 132 | 566 / 676 |
| PG 18, `fsync=off`, 2000 rows each (26 MB) | 355 / 427 | 330 / 389 | 145 / 328 | 136 / 389 | 2858 / 3421 |
| PG 18, `fsync=on`, 2000 rows each (26 MB) | 536 / 634 | 486 / 671 | 4069 / 6851 | 5667 / 7199 | 5593 / 5954 |
| PG 17, `fsync=off`, empty tables (10 MB) | 182 / 227 | 181 / 268 | 119 / 173 | n/a | 473 / 649 |
| PG 17, `fsync=off`, 2000 rows each (26 MB) | 283 / 311 | 255 / 281 | 123 / 183 | n/a | 2630 / 2845 |

What the numbers show:

- With `fsync=off`, a clone is faster than a migration in all cases that we ran. With 2000 rows in each table it is about 20 times faster for `clone` and `file_copy`.
- With `fsync=off`, `clone` is not measurably faster than `file_copy` on this host. The p50 values are inside the noise of the p95 values.
- With `fsync=on`, `file_copy` and `clone` are slower than `wal_log` by a factor of about 8 to 12, and not faster than the migration. `auto` uses `wal_log` when fsync is on.
- A tmpfs data directory (the `pit garage` preset) is not a reflink file system. We did not measure it.

## Containers and `--reflink`

`pit` reads the file system only when the host of the DSN is local, and only when the data directory path exists on the host. For a container, the path does not exist on the host, so the result is `unknown`. The reflink value is only recorded in the results file. `auto` does not use it.

## A clone for each test file and for each worker

- `--count N` makes `<template>_1` to `<template>_N` (1 to 256). Use it for worker pools (`JEST_WORKER_ID`, `TEST_ENV_NUMBER`, `PYTEST_XDIST_WORKER`).
- `--key TEXT` makes a stable name from the text, for example a test file path.
- `pit garage pg-template helper jest|pytest|go` prints a file that makes a clone for each test file, sets `DATABASE_URL` for the file, and drops the clone at the end. The helper sends the SQL itself. The helper for Jest needs the `pg` package and ESM. The helper for pytest needs `psycopg` 3. The helper for Go needs `pgx`.

## Fingerprint

`--fingerprint-files` takes a file, a directory or a glob (no `**`). It can repeat. `pit` hashes the sorted file paths and the file contents. When the template has the same fingerprint, `create` does nothing. Without the flag, `create` makes the template again each time.

## Cleanup

`pit` sets the database comment `pit-template:<fingerprint>` on a template and `pit-clone:<template>` on a clone. `drop` removes only databases with these comments. `drop --clones-only` keeps the template.

## Attributes

Each operation writes one span, named `pit garage pg-template create`, `clone` or `drop`, with the attributes `pitcrew.garage.pg.operation`, `pitcrew.garage.pg.strategy`, `pitcrew.garage.pg.reflink`, `pitcrew.garage.pg.server_version_num` and `pitcrew.garage.pg.database_count`. A refused strategy writes the log record `pitcrew.garage.pg.fallback`. The results file has no DSN, password, user name or host name.

## Limits

- No session can be connected to the template during a clone. The template has `ALLOW_CONNECTIONS false`. With `--source`, use `--force` to end the sessions of the source.
- A database name has 1 to 63 characters from `a-z`, `0-9` and `_`, and does not start with a digit.
- `create` stops with an error when a database with the name of the template exists and has no `pit-template` comment.
