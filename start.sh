#!/usr/bin/env bash
set -e

# StudentPulse AI Startup Script
# Automatically discovers Python and Node/pnpm runtimes and starts the server.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Include local codex/system runtimes if present
export PATH="/Users/manavkumar/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin:/Users/manavkumar/.cache/codex-runtimes/codex-primary-runtime/dependencies/bin/fallback:/Users/manavkumar/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin:$PATH"
export PYTHONPATH="$SCRIPT_DIR/backend:$PYTHONPATH"

PORT="${PORT:-8000}"
HOST="${HOST:-0.0.0.0}"

echo "========================================================"
echo "          StudentPulse AI — College Career Hub          "
echo "========================================================"
echo "Backend:  FastAPI + SQLite (Grounded Rubric Analytics)"
echo "Frontend: React + Vite + Google Stitch Design System"
echo "Demo URL: http://localhost:$PORT"
echo "API Docs: http://localhost:$PORT/docs"
echo "========================================================"

cd "$SCRIPT_DIR/backend"
python3 -m uvicorn app.main:app --host "$HOST" --port "$PORT"
