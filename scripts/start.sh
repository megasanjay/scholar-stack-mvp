#!/bin/sh
set -e

if [ -z "$DATABASE_URL" ]; then
  echo "DATABASE_URL is not set"
  exit 1
fi

cd /app

# Wait until Postgres accepts an authenticated session and answers a query.
# An open TCP port isn't enough: Postgres listens before it's ready ("the
# database system is starting up"). Prisma connects with the full
# DATABASE_URL, so any host form (IPv6, sockets, query params) works.
echo "Waiting for Postgres to accept queries..."
RETRIES=30
until DB_ERROR=$(echo "SELECT 1" | ./node_modules/.bin/prisma db execute --stdin 2>&1); do
  RETRIES=$((RETRIES - 1))
  if [ "$RETRIES" -le 0 ]; then
    echo "Postgres did not become ready in time. Last error:"
    echo "$DB_ERROR"
    exit 1
  fi
  sleep 2
done
echo "Postgres is ready"

# This project has no prisma/migrations yet (schema changes use `db push`),
# so only run migrations once that folder exists.
if [ -d prisma/migrations ]; then
  echo "Running database migrations..."
  ./node_modules/.bin/prisma migrate deploy
else
  echo "No prisma/migrations folder: skipping migrations"
fi

echo "Starting server..."
exec node /app/server/index.mjs
