# Deployment, Infrastructure & Cost Guide

## 1. Frontend Deployment (Vercel / Node.js)
1. Push repository to GitHub.
2. Connect repository in Vercel (Root directory: `.`).
3. Configure environment variables (see `.env.example`):
   - `SILICONLAB_AUTH_SECRET`: 32+ byte random secret for signing `HttpOnly` session cookies.
   - `EDA_BACKEND_URL`: HTTPS URL of your container-hosted FastAPI EDA worker.
   - `EDA_BACKEND_TOKEN`: Shared secret matching the worker's `EDA_BACKEND_TOKEN`.
4. Build command: `npm run build`.

## 2. Backend EDA Worker Deployment (Docker / Cloud VM / Fly.io / ECS)
The `backend/Dockerfile` bundles **OpenROAD, OpenSTA, Yosys, Icarus Verilog, Verilator, GHDL, KLayout, GCC, G++, and Tcl** inside an isolated non-root container (`siliconworker`, `uid 10001`).
```bash
cp .env.example .env
docker compose up --build -d
```
Security controls in `docker-compose.yml`:
- `cap_drop: ALL`, `no-new-privileges: true`
- `mem_limit: 512m` (increase to `2g–4g` for larger OpenROAD Sky130 PnR designs)
- `cpus: 1.0`
- Ephemeral temp directories cleaned automatically after every request.

## 3. Database Migration
- **Local / Single-Node**: Automatic SQLite (`data/siliconlab.db`) via Node.js `node:sqlite` (`src/lib/db.ts`).
- **Multi-Node Cloud (PostgreSQL / Supabase)**: Run `db/migrations/001_init.sql` in Supabase/PostgreSQL SQL Editor.

## 4. Infrastructure Requirements & Estimated Monthly Hosting Costs
| Deployment Tier | Recommended Specs | Estimated Cost (USD/mo) |
|---|---|---|
| **Free / Hobby (Frontend + WASM Yosys + SQLite)** | Vercel Hobby + local Docker worker | \$0/mo (Vercel free tier) |
| **Small Classroom (10–50 students)** | Vercel Pro (\$20) or 1× 2 vCPU / 4 GB RAM VPS (\$12–\$24) + Managed Postgres (\$0–\$15) | ~\$15–\$40/mo |
| **Production University / Bootcamp (100+ concurrent EDA jobs)** | Frontend CDN + 2× 4 vCPU / 8 GB RAM EDA worker nodes + Redis queue + Managed Postgres/Supabase | ~\$100–\$180/mo |

*Note: OpenROAD placement/routing for multi-thousand-cell Sky130 designs requires at least 2–4 GB RAM per worker.*
