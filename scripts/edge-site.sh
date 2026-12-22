#!/usr/bin/env bash
# Puts the app behind the server's shared edge, or takes it away.
#
#   scripts/edge-site.sh install   fill DOMAIN from .env into
#                                  docker/edge/blood-checker.caddy, write it to the
#                                  edge's drop-in directory, validate, reload (run
#                                  after every change to the template or .env)
#   scripts/edge-site.sh remove    delete the drop-in and reload: the domain stops
#                                  being served, the container keeps running
#
# The edge is the Caddy container of the Fitak repository on the same host: it
# alone publishes 80/443, and imports every *.caddy file in its drop-in
# directory. A broken drop-in would stop its next reload for every site on the
# server, so `install` validates inside the running edge first and puts the
# previous file back (or removes the new one) when validation fails.
#
# Overridable from the shell, not from .env:
#   EDGE_SITES_DIR   the drop-in directory on the host   (default /srv/edge-sites)
#   EDGE_CONTAINER   the edge's container name            (default fitak-proxy)
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEMPLATE="$ROOT_DIR/docker/edge/blood-checker.caddy"
ENV_FILE="$ROOT_DIR/.env"
SITES_DIR="${EDGE_SITES_DIR:-/srv/edge-sites}"
CONTAINER="${EDGE_CONTAINER:-fitak-proxy}"
TARGET="$SITES_DIR/blood-checker.caddy"
CADDYFILE=/etc/caddy/Caddyfile

die() { printf 'edge-site: %s\n' "$*" >&2; exit 1; }
info() { printf 'edge-site: %s\n' "$*" >&2; }

# The last `KEY=value` line of .env, quotes and CR stripped.
env_value() {
  grep -E "^[[:space:]]*$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | sed -e 's/\r$//' -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'\$/\1/" || true
}

edge_running() {
  [[ "$(docker inspect -f '{{.State.Running}}' "$CONTAINER" 2>/dev/null)" == true ]] ||
    die "the edge container '$CONTAINER' is not running — start it from the Fitak checkout: ./devops.sh deploy edge"
}

reload() {
  local out
  out="$(docker exec "$CONTAINER" caddy reload --config "$CADDYFILE" 2>&1)" ||
    { printf '%s\n' "$out" >&2; die "the edge refused the reload — it keeps serving its previous configuration"; }
  info "edge reloaded"
}

install_site() {
  [[ -f "$ENV_FILE" ]] || die "$ENV_FILE is missing (copy .env.example)"
  local domain backup=""
  domain="$(env_value DOMAIN)"
  # It goes verbatim into a Caddyfile, so only a plain hostname is accepted.
  [[ "$domain" =~ ^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$ ]] ||
    die "DOMAIN in .env must be a public hostname like krew.example.pl (got '$domain')"

  [[ -d "$SITES_DIR" ]] ||
    die "$SITES_DIR does not exist — './devops.sh deploy edge' in the Fitak checkout creates it"
  [[ -w "$SITES_DIR" ]] ||
    die "$SITES_DIR is not writable — sudo chown \"\$USER\": $SITES_DIR"
  edge_running

  if [[ -f "$TARGET" ]]; then
    backup="$(mktemp)"
    cp "$TARGET" "$backup"
  fi

  # Written next to the target and moved: the edge never sees half a file.
  sed "s/__DOMAIN__/$domain/g" "$TEMPLATE" > "$TARGET.tmp"
  chmod 644 "$TARGET.tmp"
  mv "$TARGET.tmp" "$TARGET"

  if ! docker exec "$CONTAINER" caddy validate --config "$CADDYFILE" >/dev/null 2>&1; then
    # The reason is read while the rejected file is still in place.
    docker exec "$CONTAINER" caddy validate --config "$CADDYFILE" 2>&1 | grep -iv '"level":"info"' >&2 || true
    if [[ -n "$backup" ]]; then
      chmod 644 "$backup"
      mv "$backup" "$TARGET"
    else
      rm -f "$TARGET"
    fi
    die "the edge rejected the new site block — the previous state is back, nothing was reloaded"
  fi
  [[ -z "$backup" ]] || rm -f "$backup"

  reload
  info "https://$domain → blood-checker:80"
}

remove_site() {
  [[ -f "$TARGET" ]] || { info "$TARGET does not exist — nothing to remove"; return 0; }
  edge_running
  rm -f "$TARGET"
  reload
  info "removed $TARGET — the domain is no longer served"
}

case "${1:-}" in
  install) install_site ;;
  remove) remove_site ;;
  *) die "usage: scripts/edge-site.sh install|remove" ;;
esac
