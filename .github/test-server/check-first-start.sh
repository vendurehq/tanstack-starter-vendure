#!/usr/bin/env bash
# Starts the dev server of a checkout without generated files, as a new project does,
# and checks that the first page it serves is not an error. Run it from the root of the
# storefront, with VENDURE_SHOP_API_URL pointing at a running Shop API.
set -euo pipefail

port="${1:-3002}"
log="$(mktemp)"

if [ -e src/paraglide ]; then
  echo "src/paraglide exists already, so this is not a first start" >&2
  exit 1
fi

# `setsid` gives the dev server its own process group, so all of it can be stopped.
# `vite dev` is called directly: create-vendure replaces the `dev` script with it.
setsid npx vite dev --port "$port" --strictPort > "$log" 2>&1 &
pid=$!
trap 'kill -- -"$pid" 2>/dev/null || true' EXIT

# Waits for the port without sending a request, because the first page must work.
timeout 60 bash -c "until (exec 3<>/dev/tcp/localhost/$port) 2>/dev/null; do sleep 1; done" \
  || { echo "The dev server did not start" >&2; cat "$log" >&2; exit 1; }
status="$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 60 "http://localhost:$port/en")" || true

if [ "$status" != 200 ]; then
  echo "The first page answered with status $status" >&2
  cat "$log" >&2
  exit 1
fi
echo "The first page answered with status 200"
