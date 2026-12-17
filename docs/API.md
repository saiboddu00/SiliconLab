# SiliconLab API Documentation

## Frontend Next.js API Routes
- `GET /api/eda/status`
  - Checks whether `EDA_BACKEND_URL` is configured and reachable.
  - Returns `{ connected: boolean, message: string, backend?: { status, tools } }`.
- `POST /api/eda/execute`
  - Body: `{ language: string, code: string, filename?: string }` (100 KB limit).
  - Proxies securely to FastAPI worker using `X-Worker-Token`. Returns `{ executedByBackend: false, message }` cleanly if no worker is configured.

## FastAPI Worker Endpoints (`backend/app/main.py`)
- `GET /health`: Returns `{ status: "ok", tools: { iverilog, vvp, verilator, ghdl, yosys, opensta, tclsh, gcc, g++, python3 } }`.
- `POST /api/v1/execute`:
  - Headers: `X-Worker-Token` (required if `EDA_BACKEND_TOKEN` is set).
  - Rate limited: 30 requests / 60s per client IP.
  - Runs inside ephemeral temporary directories with 8s timeout and non-root `siliconworker` user.
