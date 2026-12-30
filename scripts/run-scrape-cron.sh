#!/usr/bin/env bash
set -euo pipefail

state_dir="${XDG_STATE_HOME:-$HOME/.local/state}/oposaketia"
mkdir -p "$state_dir"
exec >>"$state_dir/scrape-cron.log" 2>&1
exec 9>"$state_dir/scrape-cron.lock"

if ! flock -n 9; then
  printf '[%s] Scrape skipped: previous run is still active\n' "$(date --iso-8601=seconds)"
  exit 0
fi

printf '[%s] Scrape started\n' "$(date --iso-8601=seconds)"
if podman exec oposaketia_scraper_1 npm run scrape; then
  printf '[%s] Scrape finished successfully\n' "$(date --iso-8601=seconds)"
else
  status=$?
  printf '[%s] Scrape failed with status %s\n' "$(date --iso-8601=seconds)" "$status"
  exit "$status"
fi
