#!/bin/sh
# Runs in the backup container: every night at 01:30 UTC, the database and the
# stored PDFs go to deploy/backups on the server.
#
#   docker compose exec backup sh /backup.sh now      # one more, right away
#   sh deploy/restore.sh 2027-01-31                   # put one back
#
# Kept: the database of the last 7 days, and the files of the last 2 (they hold
# every file of the days before, except those of deleted reports).
set -eu

one_backup() {
    day=$(date -u +%Y-%m-%d)
    rm -f /backups/*.part
    # the database first: each report in it then has its file in the archive
    pg_dump --format=custom --file="/backups/$day.dump.part"
    tar -C /data/storage -cf "/backups/$day.files.tar.part" .
    mv "/backups/$day.dump.part" "/backups/$day.dump"
    mv "/backups/$day.files.tar.part" "/backups/$day.files.tar"
    ls -1 /backups/20*.dump | sort -r | tail -n +8 | xargs -r rm --
    ls -1 /backups/20*.files.tar | sort -r | tail -n +3 | xargs -r rm --
    echo "backup $day done: $(du -h "/backups/$day.dump" | cut -f1) database, $(du -h "/backups/$day.files.tar" | cut -f1) files"
}

if [ "${1:-}" = now ]; then
    one_backup
    exit
fi

# as a separate process: inside "a || b" the shell would ignore a failed step
nightly() { sh "$0" now || echo "backup FAILED" >&2; }

[ -e "/backups/$(date -u +%Y-%m-%d).dump" ] || nightly
while true; do
    now=$(date -u +%s)
    next=$(date -u -d "today 01:30" +%s)
    [ "$next" -gt "$now" ] || next=$(date -u -d "tomorrow 01:30" +%s)
    sleep $((next - now))
    nightly
done
