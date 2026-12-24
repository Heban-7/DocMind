#!/usr/bin/env bash
# Brings the server to the newest version on main. A timer runs it every 15
# minutes (setup.sh); by hand:  sudo bash deploy/update.sh
#
# GitHub builds and tests an image for each change on main. When there is a new
# one, this backs up, switches to it, and goes back to the old one if DocMind
# does not come up within three minutes.
set -euo pipefail

log() { echo "[docmind-update] $*"; }

# the timer runs as root, and the folder may belong to another user
repo() { git -c "safe.directory=$(dirname "$PWD")" "$@"; }

healthy() {
    for _ in $(seq 36); do
        if docker compose exec -T api python -c \
            "import urllib.request as u; u.urlopen('http://127.0.0.1:8000/health/ready', timeout=5)" >/dev/null 2>&1; then
            return 0
        fi
        sleep 5
    done
    return 1
}

main() {
    cd "$(dirname "$0")"
    exec 9>.update.lock
    flock -n 9 || { log "another update is running"; exit 0; }

    local image old new commit back=""
    image=$(docker compose config --images | grep docmind | head -1)
    old=$(docker inspect -f '{{.Image}}' "$(docker compose ps -q api)" 2>/dev/null || true) # the one that runs now
    # named before the download takes its name away: Docker may drop an image without one
    if [ -n "$old" ] && docker tag "$old" docmind:previous 2>/dev/null; then back=docmind:previous; fi
    if ! docker compose pull -q api 2>/dev/null; then
        log "$image cannot be downloaded, so nothing was updated. To build it here instead:"
        log "cd $PWD && sudo git pull && sudo docker compose build api && sudo docker compose up -d"
        exit 0
    fi
    new=$(docker image inspect -f '{{.Id}}' "$image")
    [ "$new" != "$old" ] || exit 0
    if [ "$new" = "$(cat .bad-image 2>/dev/null || true)" ]; then
        [ -z "$back" ] || docker tag "$back" "$image" # it failed before: wait for the next one
        exit 0
    fi

    log "new version: $new"
    docker compose exec -T backup sh /backup.sh now
    # the settings in deploy/ belong to the same commit as the image
    commit=$(docker image inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image")
    if [ -n "$commit" ]; then
        repo fetch -q origin main
        repo merge -q --ff-only "$commit" || log "the files here were changed by hand, so they stay as they are"
    fi
    if docker compose up -d --remove-orphans && healthy; then
        rm -f .bad-image
        docker image prune -f >/dev/null
        log "updated"
        return
    fi
    docker compose logs --tail 40 api worker || true
    echo "$new" >.bad-image
    if [ -n "$back" ]; then
        docker tag "$back" "$image"
        docker compose up -d
        log "the new version did not come up; went back to the one before"
    fi
    exit 1
}

main "$@"
exit
