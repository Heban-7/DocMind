#!/usr/bin/env bash
# Puts a backup back, on this server or on a new one:
#
#   sudo bash deploy/restore.sh 2027-01-31
#
# It replaces the database and the stored PDFs with those of that day. What is
# there now is backed up first, to deploy/backups/before-restore.*
set -euo pipefail
cd "$(dirname "$0")"

day=${1:-}
dump=backups/$day.dump
files=backups/$day.files.tar
if [ -z "$day" ] || [ ! -f "$dump" ]; then
    echo "Which day? These are here:" && (cd backups && ls -1 -- 20*.dump 2>/dev/null || echo "none")
    exit 1
fi
if [ ! -f "$files" ]; then
    # files are kept for two days; a newer archive holds the older files too
    files=$(ls -1 backups/20*.files.tar | sort | tail -1)
    echo "No files of $day; using $files."
fi

docker compose up -d --wait db
docker compose stop api worker backup
in_db() { docker compose exec -T db "$@"; }
run_backup() { docker compose run --rm -T --no-deps --entrypoint sh backup -c "$1"; }

echo "Keeping what is there now..."
run_backup 'pg_dump --format=custom --file=/backups/before-restore.dump && tar -C /data/storage -cf /backups/before-restore.files.tar .'

echo "Restoring the database of $day..."
in_db psql -q -U docmind -d postgres -v ON_ERROR_STOP=1 \
    -c "DO \$\$ BEGIN CREATE ROLE docmind_app NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END \$\$" \
    -c "DROP DATABASE IF EXISTS docmind WITH (FORCE)" \
    -c "CREATE DATABASE docmind"
run_backup "pg_restore --exit-on-error --dbname=docmind /backups/$(basename "$dump")"

echo "Restoring the files..."
run_backup "find /data/storage -mindepth 1 -delete && tar -C /data/storage --numeric-owner -xpf /backups/$(basename "$files")"

docker compose up -d --wait api
docker compose up -d
echo "Done. DocMind is back as it was on $day."
