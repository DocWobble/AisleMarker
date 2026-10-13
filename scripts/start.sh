#!/bin/sh
set -eu
/app/.venv/bin/alembic upgrade head
exec /app/.venv/bin/uvicorn aislemarker.main:app --host 0.0.0.0 --port 8080 --workers 1 --no-access-log
