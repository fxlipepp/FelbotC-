#!/usr/bin/env bash
set -euo pipefail

BGUTIL_ROOT="${BGUTIL_ROOT:-/home/container/bgutil-provider}"
SERVER_DIR="$BGUTIL_ROOT/server"
PLUGIN_DIR="${YTDLP_PLUGIN_DIR:-/home/container/yt-dlp-plugins/bgutil-ytdlp-pot-provider}"
REPOSITORY="https://github.com/Brainicism/bgutil-ytdlp-pot-provider.git"

if [ ! -d "$BGUTIL_ROOT/.git" ]; then
  if [ -e "$BGUTIL_ROOT" ]; then
    echo "[BGUTIL] $BGUTIL_ROOT exists but is not a Git checkout; refusing to overwrite it."
    exit 1
  fi
  git clone --depth 1 "$REPOSITORY" "$BGUTIL_ROOT"
fi

if [ ! -f "$SERVER_DIR/package.json" ] || [ ! -d "$BGUTIL_ROOT/plugin" ]; then
  echo "[BGUTIL] Provider checkout is incomplete: $BGUTIL_ROOT"
  exit 1
fi

cd "$SERVER_DIR"
if [ ! -d node_modules ] || [ ! -x node_modules/.bin/tsc ]; then
  npm ci
fi
npx tsc

mkdir -p "$PLUGIN_DIR"
cp -R "$BGUTIL_ROOT/plugin/." "$PLUGIN_DIR/"

if [ ! -f "$SERVER_DIR/build/main.js" ] || [ ! -f "$PLUGIN_DIR/yt_dlp_plugins/extractor/getpot_bgutil.py" ]; then
  echo "[BGUTIL] Server build or yt-dlp plugin is missing."
  exit 1
fi

echo "[BGUTIL] Server and yt-dlp HTTP plugin are ready."
echo "[BGUTIL] Server directory: $SERVER_DIR"
echo "[BGUTIL] Plugin directory: $PLUGIN_DIR"
