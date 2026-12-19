#!/bin/sh
set -eu

if [ -z "${VAULT:-}" ]; then
  echo "Set VAULT in .env or pass it to make sync." >&2
  exit 1
fi

if [ ! -d "$VAULT" ]; then
  echo "The configured vault folder does not exist." >&2
  exit 1
fi

plugin_dir="$VAULT/.obsidian/plugins/kanbase"
mkdir -p "$plugin_dir"
cp main.js manifest.json styles.css "$plugin_dir/"
