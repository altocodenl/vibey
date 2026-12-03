#!/usr/bin/env bash
set -euo pipefail

HOST="acprod"
BASE_URL="https://app.hivibey.com"

if [[ "${1:-}" != "prod" ]]; then
   echo "Must specify environment (prod)"
   exit 1
fi

if [[ "${2:-}" != "confirm" && "${3:-}" != "confirm" && "${4:-}" != "confirm" ]]; then
   echo "Must add 'confirm' to deploy to prod"
   exit 1
fi

TARGET_FOLDER="/root/vibey"
REBUILD=0
CLIENT=0
CLIENT2=0
for arg in "$@"; do
   [[ "$arg" != "rebuild" ]] || REBUILD=1
   [[ "$arg" != "client" ]] || CLIENT=1
   [[ "$arg" != "client2" ]] || CLIENT2=1
done

cd "$(dirname "${BASH_SOURCE[0]}")"

if [[ "$CLIENT" == "1" ]]; then
   ssh "$HOST" "tee '$TARGET_FOLDER/client.js' | docker exec -i vibey-host sh -c 'cat > /app/client.js'" < client.js
   exit 0
fi
if [[ "$CLIENT2" == "1" ]]; then
   ssh "$HOST" "tee '$TARGET_FOLDER/client.js' | docker exec -i vibey-host sh -c 'cat > /app/client.js'" < client2.js
   exit 0
fi
rsync -av --exclude node_modules --exclude .git ./ "$HOST:$TARGET_FOLDER/"
rsync -av --delete-after .git/ "$HOST:$TARGET_FOLDER/.git/"

ssh "$HOST" "bash -s -- '$TARGET_FOLDER' '$REBUILD' '$BASE_URL'" <<'REMOTE'
set -euo pipefail
cd "$1"

# Only change the remote configuration; keep local development settings intact.
BASE_URL="$3" node <<'NODE'
var fs = require ('fs');
var config = fs.readFileSync ('config.4tx', 'utf8');
if (! /^email enable [01][ \t]*$/m.test (config) || ! /^baseURL .+$/m.test (config) || ! /^cloud [01]$/m.test (config)) {
   throw new Error ('Expected email enable, baseURL and cloud entries in config.4tx');
}
config = config.replace (/^email enable [01][ \t]*$/m, 'email enable 1');
config = config.replace (/^cloud 0$/m, 'cloud 1');
config = config.replace (/^baseURL .+$/m, 'baseURL ' + process.env.BASE_URL);
fs.writeFileSync ('config.4tx', config);
NODE

# Build the project image explicitly, even though its service has zero replicas.
docker compose build vibey-host vibey-project
rebuild="$2" docker compose up -d
REMOTE
