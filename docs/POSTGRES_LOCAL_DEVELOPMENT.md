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

The initial schema establishes durable tables for production jobs, scene tasks, run checkpoints, artifact metadata and audit events. The checkpoint payload migration adds a canonical JSONB record while retaining indexed lifecycle columns. New databases receive it from the init directory; existing databases must apply it explicitly before selecting the PostgreSQL checkpoint backend. Keep Firestore as the default until the local PostgreSQL integration suite and CI pass.

## Application connection (after adapter verification)

The local connection string is:

```bash
DATABASE_URL=postgresql://motion_studio:local_motion_studio_change_me@127.0.0.1:5433/motion_studio
```

The coordinator adapter can be selected explicitly with:

```bash
PRODUCTION_COORDINATOR_BACKEND=postgres
```

Do not enable either selector in the production worker until the migration has been applied and integration tests cover atomic submission, concurrent claims, lease recovery, cancellation, checkpoint durability, artifact metadata and restart recovery. Firestore remains the default and rollback path.

## Apply the checkpoint payload migration to an existing local database

The Docker entrypoint only runs init scripts when the data volume is first initialized. Because your volume already exists, apply the new migration explicitly:

```bash
docker compose -f docker-compose.postgres.yml exec -T motion-studio-postgres \
  psql -U motion_studio -d motion_studio < database/postgres/migrations/002_production_run_payload.sql
```

Verify:

```bash
docker compose -f docker-compose.postgres.yml exec motion-studio-postgres \
  psql -U motion_studio -d motion_studio -c "SELECT column_name FROM information_schema.columns WHERE table_name='production_runs' AND column_name='payload';"
```

Only after the migration and tests pass should you set both `PRODUCTION_COORDINATOR_BACKEND=postgres` and `PRODUCTION_CHECKPOINT_BACKEND=postgres` in a local test process. Do not set them in the hosted production worker yet.


## Run the live PostgreSQL integration suite

After applying the schema and checkpoint payload migration, run the same integration suite used by CI:

```bash
DATABASE_URL=postgresql://motion_studio:local_motion_studio_change_me@127.0.0.1:5433/motion_studio \
  node --import tsx --test server/postgres.integration.test.ts
```

The suite verifies transactional submission rollback, competing CAS writers, expired lease recovery, reconnect durability, export-lease exclusivity and expiry, lease-owner-only export attachment, QA-gated approval, approved-output immutability, and targeted scene rerender invalidation.

The PostgreSQL checkpoint backend remains opt-in. Do not switch the hosted worker until local verification, the complete CI workflow, and a read-only production-data audit have all passed.
