#!/usr/bin/env bash
# Turns a fresh Ubuntu server into a running DocMind:
#
#   git clone https://github.com/Heban-7/DocMind.git
#   sudo bash DocMind/deploy/setup.sh
#
# It installs Docker, asks three questions, writes deploy/.env, starts
# everything and turns on automatic updates. Running it again is safe: it
# keeps the answers, the secrets and the data.
set -euo pipefail

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
die() { printf '\n\033[31m%s\033[0m\n' "$*" >&2; exit 1; }

value_of() { [ -f .env ] && sed -n "s/^$1=//p" .env | tail -1 || true; }

ask() { # ask NAME "question" [hidden]
    local name=$1 answer
    answer=$(value_of "$name")
    if [ -n "$answer" ]; then
        printf '%s: keeping the answer from last time\n' "$name"
    elif [ "${3:-}" = hidden ]; then
        read -r -s -p "$2: " answer </dev/tty && echo
    else
        read -r -p "$2: " answer </dev/tty
    fi
    answer=${answer//[[:space:]]/}
    printf -v "$name" '%s' "$answer"
}

set_value() { # set_value NAME value: change the line in .env, or add it
    if grep -q "^$1=" .env; then
        python3 - "$1" "$2" <<'PY'
import pathlib, sys
name, value = sys.argv[1:]
path = pathlib.Path(".env")
path.write_text("".join(f"{name}={value}\n" if line.startswith(f"{name}=") else line for line in path.read_text().splitlines(True)))
PY
    else
        printf '%s=%s\n' "$1" "$2" >>.env
    fi
}

main() {
    [ "$(id -u)" = 0 ] || die "Run this with sudo: sudo bash deploy/setup.sh"
    cd "$(dirname "$0")"

    say "1 of 5  Docker"
    if ! docker compose version >/dev/null 2>&1; then
        export DEBIAN_FRONTEND=noninteractive
        apt-get update -q
        apt-get install -y -q docker.io docker-compose-v2 docker-buildx curl git python3 openssl
    fi
    systemctl enable --now docker >/dev/null 2>&1 || true
    docker info >/dev/null 2>&1 || die "Docker did not start. See: journalctl -u docker"

    say "2 of 5  Settings"
    ask DOCMIND_API_DOMAIN "The API's address, without https:// (such as docmind-api.duckdns.org)"
    ask DOCMIND_SITE_URL "The website's address on Vercel (such as https://docmind.vercel.app)"
    ask OPENAI_API_KEY "Your OpenAI key (it is not shown while you paste it)" hidden
    DOCMIND_API_DOMAIN=${DOCMIND_API_DOMAIN#http*://}
    DOCMIND_API_DOMAIN=${DOCMIND_API_DOMAIN%%/*}
    DOCMIND_SITE_URL=${DOCMIND_SITE_URL%/}
    case $DOCMIND_API_DOMAIN in *.*) ;; localhost) ;; *) die "The API's address looks wrong: '$DOCMIND_API_DOMAIN'" ;; esac
    case $DOCMIND_SITE_URL in http://* | https://*) ;; *) DOCMIND_SITE_URL=https://$DOCMIND_SITE_URL ;; esac
    [ -n "$OPENAI_API_KEY" ] || die "DocMind needs an OpenAI key: search and answers use it."

    umask 077
    [ -f .env ] || cp .env.example .env
    chmod 600 .env
    set_value DOCMIND_API_DOMAIN "$DOCMIND_API_DOMAIN"
    set_value DOCMIND_SITE_URL "$DOCMIND_SITE_URL"
    set_value OPENAI_API_KEY "$OPENAI_API_KEY"
    [ -n "$(value_of JWT_SECRET_KEY)" ] || set_value JWT_SECRET_KEY "$(openssl rand -hex 32)"
    [ -n "$(value_of DB_PASSWORD)" ] || set_value DB_PASSWORD "$(openssl rand -hex 24)"
    mkdir -p backups
    echo "Saved in $PWD/.env"

    say "3 of 5  The address"
    if [ "$DOCMIND_API_DOMAIN" != localhost ]; then
        local mine theirs
        mine=$(curl -4 -fsS --max-time 10 https://api.ipify.org || true)
        theirs=$(getent ahostsv4 "$DOCMIND_API_DOMAIN" | awk 'NR==1{print $1}' || true)
        if [ -n "$mine" ] && [ "$mine" != "$theirs" ]; then
            die "$DOCMIND_API_DOMAIN points at '${theirs:-nothing}', but this server is $mine.
Set its address to $mine (at DuckDNS: the 'current ip' box), wait a minute, and run this again.
If the name itself is wrong, correct it first: sudo nano $PWD/.env"
        fi
        echo "$DOCMIND_API_DOMAIN points at this server."
    fi

    say "4 of 5  DocMind"
    if docker compose pull -q api 2>/dev/null; then
        echo "Downloaded the ready-made image."
    else
        echo "No ready-made image could be downloaded, so this server builds it (10 to 20 minutes)."
        docker compose build api
    fi
    docker compose pull -q --ignore-buildable
    docker compose up -d --remove-orphans
    docker compose restart caddy # asks for the certificate again now, if it failed before

    say "5 of 5  Checking (up to five minutes)"
    # Asked on this machine, because not every network lets a server call its own
    # public address. The certificate still proves that the ports are open: it is
    # only given out after a visit from outside.
    local url=https://$DOCMIND_API_DOMAIN/health/ready insecure=()
    local here=(--resolve "$DOCMIND_API_DOMAIN:443:127.0.0.1")
    [ "$DOCMIND_API_DOMAIN" != localhost ] || insecure=(-k)
    for _ in $(seq 60); do
        if curl -fsS "${insecure[@]}" "${here[@]}" --max-time 5 "$url" >/dev/null 2>&1; then
            install_updates
            say "DocMind is running: https://$DOCMIND_API_DOMAIN/health/ready"
            echo "Next: put NEXT_PUBLIC_API_URL=https://$DOCMIND_API_DOMAIN in the Vercel project if it is not there yet, then go on with step 5 of deploy/README.md."
            return
        fi
        sleep 5
    done
    docker compose ps
    die "DocMind started, but $url does not answer.
Most often ports 80 and 443 are still closed in the server's network rules (deploy/README.md, step 3).
Otherwise look at: cd $PWD && sudo docker compose logs --tail 50"
}

install_updates() {
    command -v systemctl >/dev/null || return 0
    [ -d /run/systemd/system ] || return 0
    cat >/etc/systemd/system/docmind-update.service <<UNIT
[Unit]
Description=Bring DocMind up to date
After=docker.service network-online.target
[Service]
Type=oneshot
ExecStart=/usr/bin/env bash $PWD/update.sh
UNIT
    cat >/etc/systemd/system/docmind-update.timer <<UNIT
[Unit]
Description=Look for a new version of DocMind every 15 minutes
[Timer]
OnBootSec=5min
OnUnitActiveSec=15min
[Install]
WantedBy=timers.target
UNIT
    systemctl daemon-reload
    systemctl enable --now docmind-update.timer >/dev/null 2>&1
    echo "Automatic updates are on. To turn them off: sudo systemctl disable --now docmind-update.timer"
}

main "$@"
