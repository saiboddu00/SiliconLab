# SiliconLab Phase 7 — Complete Feature Status Audit

Last Audited: 2026-12-17

---

## 1. Implemented and Verified (Phase 1–7)
- **Supabase SSR Integration & Schema Ready (`src/lib/supabase/*`, `src/middleware.ts`, `supabase/schema.sql`)**:
  - `@supabase/supabase-js` and `@supabase/ssr` wired for Auth (`signUp`, `signInWithPassword`, `signOut`), PostgreSQL tables (`profiles`, `user_state`, `saved_projects`, `generated_chips`, `execution_history`), strict `auth.uid()` RLS policies, private Storage bucket `chip-artifacts` download route (`/api/chips/[id]/download`), and safe non-destructive SQLite-to-Supabase migration (`/api/migrate/sqlite-to-supabase`).
  - **Honest Live Probe Status**: Live HTTP probe to `https://jmkhelvqsxefgdmyihcx.supabase.co/auth/v1/settings` returned **200 OK**. PostgreSQL tables & private Storage bucket require the one-time execution of `supabase/schema.sql` in Supabase Dashboard → SQL Editor before cloud table CRUD activates; local SQLite persistence seamlessly remains active and tested until `schema.sql` is executed.
- **100% Free Hosting Blueprint (`render.yaml`, `EDA_REQUIRE_AUTH`, `EDA_ALLOW_PLAYGROUND_UNSAFE_LANGS`, `EDA_ALLOWED_EMAILS`)**:
  - `render.yaml` uses Render `plan: free` web service + Supabase Free (**\$0/month, zero credit card required**), removing all paid disks and paid backend plans.
  - Added authorization & unsafe-language policy gates (`authorizeEdaExecution`) blocking unauthenticated visitors and remote `bash`/`python`/`c`/`cpp` execution when public free-hosting env flags are enabled, plus live top-bar `EDA: Online` / `EDA: Offline` indicator.
- **All Phase 1–6 Engineering Features Preserved & Verified**:
  - Zero-knowledge Homepage, 16-Level Learning Academy + persistent quizzes, Full-Width Coding Playground + backend `SIGKILL` cancellation, Real OpenSTA SDC Constraint Studio, 15-Step Guided Counter Code-to-Chip Studio + 10 sample projects + KLayout GDSII (`42600 B`), and My Projects workspace.

---

## 2. Educational Mode Only
- **Standalone Browser Calculators & Labs** (`/labs/sta`, `/labs/cmos`, `/labs/physical`): Clearly labeled educational estimators; real Yosys/OpenSTA/OpenROAD/KLayout runs execute via the connected Docker worker.

---

## 3. Cloud / Database Limitations
- **Supabase DDL Execution Required by User**: `supabase/schema.sql` must be pasted and run once inside Supabase SQL Editor (only the publishable key was provided, which cannot execute SQL DDL remotely).
- **PC Offline Behavior**: When your local PC Docker worker tunnel is offline, Academy, Calculators, Supabase Login, Saved Projects, Browser Verilog, Educational SDC, and Pyodide Python work normally; real OpenROAD/OpenSTA/KLayout flows report offline instead of generating fake chip outputs.
