#!/usr/bin/env bash
#
# Deploys this app on the VPS: fetch, install, build beside the live site,
# swap the new build in, restart, check it answers — and roll back if not.
#
# Run by GitHub Actions over SSH after CI passes (.github/workflows/deploy.yml),
# through a key that may run nothing but this script. It can also be run by
# hand on the VPS:  bash /var/www/medicproject/scripts/deploy-vps.sh [commit]
#
# Building into .next-build while the site keeps serving .next means visitors
# never meet a half-built site, and a failed build changes nothing live.

set -euo pipefail

APP_DIR=/var/www/medicproject
SERVICE=medicproject
BRANCH=main
LOG=/var/log/medicproject-deploy.log

# Everything happens inside main(), which bash reads in full before running:
# `git reset` below rewrites this very file, and bash would otherwise go on
# reading the new version halfway through.
main() {
  exec > >(tee -a "$LOG") 2>&1

  # One deploy at a time; a second waits for the first.
  exec 9>/tmp/"$SERVICE"-deploy.lock
  flock 9

  # The same Node the service runs with.
  local service_path
  service_path=$(systemctl show "$SERVICE" -p Environment | grep -oE 'PATH=[^ ]+' | cut -d= -f2- || true)
  [ -n "$service_path" ] && export PATH="$service_path"

  # The commit to deploy: the one CI tested, when the caller names it.
  local target="${1:-${SSH_ORIGINAL_COMMAND:-}}"
  target="${target#deploy }"
  if [ -n "$target" ] && [ "$target" != deploy ] && ! [[ "$target" =~ ^[0-9a-f]{7,40}$ ]]; then
    echo "Refusing to deploy '$target': not a commit id"
    exit 2
  fi

  cd "$APP_DIR"
  echo "=== $(date -Is) deploy started"
  git fetch --quiet origin "$BRANCH"
  if [ -n "$target" ] && [ "$target" != deploy ]; then
    git merge-base --is-ancestor "$target" "origin/$BRANCH" || { echo "$target is not on $BRANCH"; exit 2; }
    git reset --hard --quiet "$target"
  else
    git reset --hard --quiet "origin/$BRANCH"
  fi
  local commit
  commit=$(git rev-parse --short HEAD)
  echo "--- commit $commit: $(git log -1 --format=%s)"

  npm ci --no-audit --no-fund --loglevel=error

  rm -rf .next-build
  NODE_OPTIONS=--max-old-space-size=768 NEXT_DIST_DIR=.next-build npm run build
  # The build adds .next-build to tsconfig's includes; keep the checkout clean.
  git checkout --quiet -- tsconfig.json 2>/dev/null || true

  rm -rf .next-previous
  [ -d .next ] && mv .next .next-previous
  mv .next-build .next
  systemctl restart "$SERVICE"

  if healthy; then
    echo "=== $(date -Is) deployed $commit"
    return 0
  fi

  echo "!!! $commit did not come up — putting the previous build back"
  if [ -d .next-previous ]; then
    rm -rf .next
    mv .next-previous .next
    systemctl restart "$SERVICE"
  fi
  exit 1
}

# Up and answering on its port within about a minute.
healthy() {
  local port
  port=$(systemctl show "$SERVICE" -p Environment | grep -oE 'PORT=[0-9]+' | cut -d= -f2 || true)
  for _ in $(seq 1 30); do
    sleep 2
    systemctl is-active --quiet "$SERVICE" || continue
    curl -fsS -o /dev/null --max-time 10 "http://127.0.0.1:${port:-3000}/" && return 0
  done
  return 1
}

main "$@"
exit
