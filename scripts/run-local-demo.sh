#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

echo "[1/1] Starting Next.js dashboard on :3000"
cd "$ROOT_DIR/web"
rm -rf .next
npm run dev -- --hostname 127.0.0.1
