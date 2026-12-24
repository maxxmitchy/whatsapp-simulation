# PostgreSQL local development

Motion Studio's local PostgreSQL service is isolated from the existing application until the PostgreSQL repository adapters are selected explicitly. It does not change Firestore data or touch existing production jobs.

## Start

```bash
docker compose -f docker-compose.postgres.yml up -d
docker compose -f docker-compose.postgres.yml ps
```

Default local connection:

- Host: `127.0.0.1`
- Port: `5433`
- Database: `motion_studio`
- User: `motion_studio`
- Password: `local_motion_studio_change_me`

Override these values with `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. The default password is for a local development machine only and must never be reused outside it.

## Verify

```bash
docker compose -f docker-compose.postgres.yml exec motion-studio-postgres \
  pg_isready -U motion_studio -d motion_studio

docker compose -f docker-compose.postgres.yml exec motion-studio-postgres \
  psql -U motion_studio -d motion_studio -c '\\dt'
```

The named volume `motion-studio-postgres-data` persists across container recreation. Do not run `docker compose down -v` unless intentionally deleting the local database.

## Resource budget

The service is capped at 1.5 CPU and 768 MiB memory. It publishes port 5433 to avoid colliding with a system PostgreSQL server on 5432.

## Current migration boundary

The initial schema establishes durable tables for production jobs, scene tasks, run checkpoints, artifact metadata and audit events. Application adapters and transaction/concurrency tests are added separately before PostgreSQL is used by a production worker. Until that wiring is complete, keep the worker on its current configured backend.

## Application connection (after adapter verification)

The local connection string is:

```bash
DATABASE_URL=postgresql://motion_studio:local_motion_studio_change_me@127.0.0.1:5433/motion_studio
```

The coordinator adapter can be selected explicitly with:

```bash
PRODUCTION_COORDINATOR_BACKEND=postgres
```

Do not enable this selector in the production worker yet. The coordinator adapter is in place, but the durable PostgreSQL checkpoint repository and end-to-end integration tests are still required before the full production lifecycle can safely use PostgreSQL.
