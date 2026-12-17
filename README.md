# SiliconLab — Zero to VLSI Engineer

**From Zero Knowledge to Silicon Engineering.**

SiliconLab is an English-only, beginner-friendly semiconductor and VLSI engineering platform combining real RTL synthesis (**Yosys**), static timing analysis (**OpenSTA**), physical design (**OpenROAD**), GDSII verification (**KLayout**), HDL simulation (**Icarus Verilog**, **Verilator**, **GHDL**), a full-width Monaco SDC Constraint Studio, interactive laboratories, a 16-level academy, interview preparation, SQLite user persistence, and an RBAC admin console.

## Key Capabilities (Phases 1–5)
- **Redesigned SDC Constraint Studio (`/labs/sdc` & `/api/eda/sdc-sta` & `/api/v1/sdc-sta`)**:
  - Full-width stacked engineering workspace (with optional Split View, draggable editor height, fullscreen mode, word wrap, inline error markers, `Ctrl+Enter`, `Run Code`, `Stop` cancellation, `Copy`, `Download .sdc`, `Upload .sdc`, `Clear`, `Reset`, `Format`, `Undo`, `Redo`, `Auto-parse`, `Auto-scroll`, and `Results Outdated` change detection).
  - **Design-Aware Validation & Real OpenSTA Semantics**: Extracts valid hardware ports from the selected Verilog design, rejects nonexistent ports (`STA-0366`) and empty collections (`[get_ports ]`), blocks unsafe Tcl commands (`exec`, `open`, `file`, `socket`, `source`), enforces strict `> 0` period and monotonic `-waveform` validation, and implements OpenSTA duplicate clock replacement alongside intentional `-add` multi-clock analysis.
  - **Edge-Aligned Orthogonal Waveform & Visualizations**: Pixel-accurate rising/falling edge ticks, logic `1 (HIGH)` / `0 (LOW)` markers, `T`, `HIGH`, and `LOW` measurement arrows, hover crosshair tooltip, zoom/pan/play/pause/slow-mo/step/reset, SVG & PNG export, plus **Timing Path Visualization (real OpenSTA)**, **Flip-Flop Setup & Hold**, **Clock Network Diagram (Educational)**, and **Multi-Clock & Offsets** tabs.
- **Live Code-to-Chip Studio (`/labs/workflow`)**:
  - Separate `Run Simulation`, `Synthesize`, `Analyze Timing`, and `Generate Chip` buttons + 10-tab EDA workspace with real Yosys + OpenSTA + OpenROAD + KLayout (`Nangate45` PDK) via the Docker worker, plus YoWASP Yosys WebAssembly fallback.
  - 10 complete verified sample chip projects (Logic Gates through a 4-bit Mini CPU).
- **Beginner-Friendly Navigation & My Projects (`/`, `/projects`)**:
  - Clean sidebar with expandable **Engineering Calculators** and **VLSI Laboratories** sections, plain-English descriptions, **Continue Learning** progress card, and a clickable **10-Stage Beginner-to-Silicon Roadmap**.
  - Dedicated **My Projects (`/projects`)** workspace backed by permanent SQLite tables (`users`, `user_state`, `saved_projects`, `generated_chips`, `execution_history`) with persistent `.auth_secret` sessions across server & Docker restarts and strict multi-user privacy isolation.
- **Coding Playground (`/playground`)**:
  - Multi-file Monaco IDE supporting Verilog (Icarus Verilog / browser fallback), SystemVerilog (Verilator), VHDL (GHDL), Tcl (`tclsh` / browser), SDC, Python (Docker Python 3 / Pyodide), C (GCC), C++ (G++), and Shell (`bash -r`) with `Run Code`, `Stop` (AbortController), `Clear`, `Reset`, `Save`, `Download`, and `Upload`.
- **Personalized Bento Dashboard (`/dashboard`)**:
  - Live clock waveform preview, float-free unit conversion (`1 ns = 1000 ps`), readable tool names, real EDA backend connection status, and recent chip design shortcuts.
- **Zero-Knowledge Academy & Interactive Labs**:
  - Levels 0–15 in `Beginner`, `Intermediate`, and `Advanced` modes in plain English across Clock & Oscilloscope Lab, Electronics Calculators, Math & Unit Converter, Digital Electronics + Circuit Builder, STA Lab, CMOS Lab, Physical Design Lab, Coding Playground, VCD Waveform Viewer, File Explorer, Interview Prep, User Control Centre, and Admin Console.

## Running Locally

### 1. Start the Isolated Docker EDA & Compiler Worker
```powershell
copy .env.example .env
docker compose up --build -d
```

### 2. Start the SiliconLab Frontend
```powershell
npm.cmd install
npm.cmd run build
npm.cmd run start -- -p 3002
```
Open `http://localhost:3002` (or default `http://localhost:3000` if port `3000` is available).

## Render Cloud Deployment (`render.yaml`)

`render.yaml` configures a production Blueprint with zero Docker setup required by end users:
1. **`siliconlab-eda-worker` (`type: pserv`, Docker runtime)**: Private FastAPI worker built from `backend/Dockerfile` (`openroad/orfs:latest` + Icarus Verilog, Verilator, GHDL, KLayout, Tcl, GCC/G++), protected by auto-generated `EDA_BACKEND_TOKEN`, concurrency limiting (`EDA_MAX_CONCURRENCY=4`), rate limiting (`EDA_RATE_LIMIT=30/min`), and non-root execution (`siliconworker`).
2. **`siliconlab-web` (`type: web`, Node runtime)**: Public Next.js application with `/api/health` health checks, `SILICONLAB_AUTH_SECRET`, private internal service discovery (`EDA_BACKEND_URL` via `hostport`), and a persistent SQLite disk mounted at `/var/data` (`SILICONLAB_DATA_DIR=/var/data`).

### Step-by-Step Render Deployment
1. Push this repository to GitHub (`https://github.com/saiboddu00/SiliconLab.git`).
2. Sign in to [Render](https://dashboard.render.com) → **New +** → **Blueprint**.
3. Connect the `saiboddu00/SiliconLab` GitHub repository (`main` branch). Render automatically detects `render.yaml`.
4. Review the two services (`siliconlab-web` + `siliconlab-eda-worker`) and click **Apply** when ready to deploy.
5. Wait for the first Docker build + Next.js build to complete, then open your `.onrender.com` URL and verify `/api/health` returns `{"status":"ok","db":true,"edaConfigured":true}`.

### Required Environment Variables (Auto-wired via `render.yaml`)
- `EDA_BACKEND_URL`: Private internal host:port of `siliconlab-eda-worker` (or `https://<worker-url>`).
- `EDA_BACKEND_TOKEN`: Auto-generated shared secret authenticating `siliconlab-web` → `siliconlab-eda-worker`.
- `SILICONLAB_AUTH_SECRET`: Auto-generated HMAC key for session cookies.
- `SILICONLAB_DATA_DIR`: `/var/data` (Render Persistent Disk mount path for SQLite).
- `EDA_MAX_CONCURRENCY` / `EDA_RATE_LIMIT`: Execution concurrency (`4`) and per-IP rate limit (`30`/min).

### Estimated Monthly Render Hosting Costs
- `siliconlab-web` (**Starter**, 512 MB RAM, no spin-down): **\$7/month**
- Persistent Disk (**2 GB** @ \$0.25/GB/month): **\$0.50/month**
- `siliconlab-eda-worker` (**Standard**, 2 GB RAM, 1 CPU for OpenROAD/Yosys/OpenSTA): **\$25/month**
- **Full Real-EDA Production Total**: **~\$32.50/month**

#### Cheaper Alternatives & Limitations
- **Minimal Real-STA / Small HDL Tier (~\$14.50/month)**: Web Starter (\$7) + Disk (\$0.50) + Worker Starter (\$7, 512 MB RAM). *Limitation*: 512 MB RAM is enough for `OpenSTA`, `Icarus Verilog`, `Yosys` on small modules, and `gcc`, but large OpenROAD global/detailed routing jobs can hit out-of-memory limits.
- **Educational / Browser-Only Free Tier (\$0/month)**: Free Web Service + client-side WASM/educational engines (`YoWASP Yosys`, `Pyodide`, `verilog-lite`, `sdc`). *Limitation*: Free Render services spin down after inactivity, offer no persistent `/var/data` SQLite disk, and disable live OpenROAD/OpenSTA/GCC execution.

### Cloud Public Security Note
- In cloud deployments (`render.yaml`), `ALLOW_PUBLIC_SHELL=false` disables raw bash execution on the backend worker, `RLIMIT_AS` caps process memory, and `Stop` cancels active backend `Popen` process groups via `/api/v1/cancel/{job_id}`. Note that running arbitrary untrusted C/C++/Python/Tcl still executes inside the single Docker worker container unless per-job microVM / Ephemeral Container sandboxing is added.

### SQLite Database Backup & Recovery
All permanent user accounts, saved code, quiz results, generated GDSII metadata, and execution logs live in `$SILICONLAB_DATA_DIR/siliconlab.db` (plus `.auth_secret`).

**Backup (safe online snapshot via SQLite WAL checkpoint/copy):**
```powershell
# Local Windows
Copy-Item ".\data\siliconlab.db" ".\backups\siliconlab_$(Get-Date -Format yyyyMMdd_HHmmss).db"

# On Render Shell (via SQLite .backup or Python sqlite3 backup API)
python3 -c "import sqlite3; src=sqlite3.connect('/var/data/siliconlab.db'); dst=sqlite3.connect('/var/data/siliconlab.bak.db'); src.backup(dst); dst.close(); src.close()"
```

**Recovery:**
Stop the web service or put it in maintenance mode, copy the `.bak.db` snapshot back to `$SILICONLAB_DATA_DIR/siliconlab.db` (remove stale `-wal`/`-shm` files if restoring from a cold copy), and restart `siliconlab-web`.

## Verification Commands
```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
$env:PYTHONPATH="backend"; .\backend\.venv\Scripts\pytest.exe backend\tests\test_api.py
npm.cmd run build
$env:PLAYWRIGHT_BASE_URL="http://127.0.0.1:3002"; npx.cmd playwright test
```
