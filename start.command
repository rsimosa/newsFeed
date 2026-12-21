#!/usr/bin/env bash
# Double-click this file on macOS to start the API and the web app.
cd "$(dirname "$0")" || exit 1
node scripts/start.mjs
read -r -p "Press Enter to close."
