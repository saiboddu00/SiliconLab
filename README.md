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

## 100% Free Hosting (`render.yaml` + Supabase Free + Local Docker Tunnel)

`render.yaml` deploys **SiliconLab completely free (\$0/month, no credit card required)**:
1. **`siliconlab-web` (`type: web`, `plan: free`)**: Public Next.js application on Render Free. Friends access all lessons, calculators, interactive labs, saved projects, and downloaded chip designs from any device without installing Docker.
2. **Supabase Free**: Handles permanent Authentication (`@supabase/ssr`), PostgreSQL tables with strict Row-Level Security (`profiles`, `user_state`, `saved_projects`, `generated_chips`, `execution_history`), and private Storage (`chip-artifacts`) for generated `.gds` files.
3. **Optional Local Docker Worker (Cloudflare Tunnel)**: When your PC is online, open a private authenticated tunnel so authorized users can run real Yosys, OpenSTA, OpenROAD, KLayout, Icarus Verilog, Verilator, and GHDL jobs. When your PC is offline, the website clearly shows `EDA: Offline` and keeps all learning, calculators, login, and saved Supabase data active.

### Step 1: Initialize Supabase Free (One-Time Manual SQL Setup)
1. Open your Supabase Dashboard → **SQL Editor** → **New Query**.
2. Paste the entire contents of [supabase/schema.sql](file:///c:/Users/SAI%20KUMAR/Desktop/VLSI%20PROJECT/supabase/schema.sql) and click **Run**.
3. Under **Authentication → Providers → Email**, optionally toggle **Confirm email** OFF if you want instant registration without clicking email confirmation links (keep ON for production email verification).

### Step 2: Deploy Free on Render
1. Push this repository to GitHub (`https://github.com/saiboddu00/SiliconLab.git`, branch `main`).
2. Sign in to [Render](https://dashboard.render.com) → **New +** → **Blueprint** → select `saiboddu00/SiliconLab` (`plan: free`, no credit card needed).
3. Enter these environment variables in Render Dashboard:
   - `NEXT_PUBLIC_SUPABASE_URL` = `https://jmkhelvqsxefgdmyihcx.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = *(your Supabase publishable key)*
   - `EDA_REQUIRE_AUTH` = `true` *(blocks unauthenticated public access to remote Docker tools)*
   - `EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS` = `false` *(blocks remote `bash`/`python`/`c`/`cpp`; browser Pyodide still runs Python)*
   - `EDA_ALLOWED_EMAILS` = *(optional comma-separated list of authorized user emails)*
   - `EDA_BACKEND_URL` / `EDA_BACKEND_TOKEN` = *(optional, add when connecting your PC Docker tunnel)*

### Step 3: Securely Connect Your Local Docker Worker (Optional)
```powershell
# 1. Start the local non-root Docker EDA container
docker compose up -d

# 2. Start a zero-cost HTTPS quick tunnel to port 8000 (keep .env EDA_BACKEND_TOKEN set!)
cloudflared tunnel --url http://127.0.0.1:8000
```
Paste the printed `https://*.trycloudflare.com` URL into Render's `EDA_BACKEND_URL` env var (along with the matching `EDA_BACKEND_TOKEN`) whenever you want remote users in `EDA_ALLOWED_EMAILS` to run live OpenROAD/OpenSTA jobs. Turn off `cloudflared` anytime to take your PC offline immediately.

### Estimated Monthly Hosting Costs
- **Free Cloud Tier**: **\$0/month** (Render Free Web Service + Supabase Free Auth/DB/1GB Storage + optional local PC Docker worker when online). *Limitation*: Render Free spins down after ~15 minutes of inactivity (~30s cold start), and full OpenROAD/OpenSTA requires your local Docker worker to be online with an HTTPS tunnel.

### Local SQLite Backup & Migration
- Local fallback database lives at `$SILICONLAB_DATA_DIR/siliconlab.db`.
- Signed-in Supabase users can click **"Migrate Local SQLite → Supabase"** in `/projects` to copy local projects, chip artifacts, progress, and logs without deleting local data.

## Verification Commands
```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run test
$env:PYTHONPATH="backend"; .\backend\.venv\Scripts\pytest.exe backend\tests\test_api.py
npm.cmd run build
$env:PLAYWRIGHT_BASE_URL="http://127.0.0.1:3002"; npx.cmd playwright test
```
