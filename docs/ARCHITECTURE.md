# SiliconLab Architecture

## Modular Layering
1. **UI Design System (`src/components/ui`, `src/components/layout`)**: Midnight Black (`#0B0F19`), Deep Navy (`#111827`), Electric Green (`#22C55E`), Sky Blue (`#38BDF8`), Electric Purple (`#8B5CF6`), Orange (`#F59E0B`), Soft White (`#F8FAFC`). Supports Dark/Light/System, reduced motion, collapsible/resizable sidebar, and `Ctrl+K` command palette.
2. **Pure TypeScript Calculation & Simulation Engines (`src/engines/*`)**: Zero-DOM pure modules independently tested via Vitest:
   - `units.ts`: 14 categories + SI prefixes (femto to tera).
   - `clock.ts`: Clock/period/duty/skew/jitter/SDC `create_clock`.
   - `electronics.ts`: Ohm's law, power, R/C networks, dividers, RC/RL/RLC, LED, ADC/DAC/dB.
   - `digital.ts`: Number systems, 1's/2's complement, truth tables, Quine-McCluskey K-map solver, 4-state topological circuit simulator.
   - `sdc.ts`: SDC command tokenizer, clock extractor, and safety diagnostics.
   - `sta.ts`: Path-based Setup, Hold, WNS, TNS, OCV derates, CPPR, Recovery/Removal, MPW.
   - `cmos.ts`: Square-law MOSFET, dynamic/leakage/short-circuit power, Elmore RC delay.
   - `physical.ts`: Core/die area, utilization, wire RC delay, IR drop, EM risk, repeater estimation.
   - `vcd.ts`: IEEE-1364 VCD parser and serializer.
   - `tcl-lite.ts` & `verilog-lite.ts`: Safe client-side interpreters for Tcl subsets and educational Verilog testbenches.
   - `calculator-registry.ts`: Schema-driven calculator metadata and compute kernel dispatcher.
3. **Educational Data Engine (`src/data/*`)**: Reviewed English & Telugu glossary, 16-level academy curriculum, 26 SDC command references, 11 runnable RTL examples, 14 file format specs, and interview bank.
4. **Isolated Execution Backend (`backend/`)**: FastAPI service dispatching HDL/compiler jobs (`iverilog`, `verilator`, `ghdl`, `yosys`, `tclsh`, `gcc`, `g++`, restricted `sh`) inside ephemeral non-root temporary directories with timeouts and memory/CPU caps via Docker Compose.
5. **Persistence (`src/store/useAppStore.tsx` & `db/migrations/001_init.sql`)**: Instant browser `localStorage` persistence for offline-first learning, paired with PostgreSQL/Supabase relational schema for multi-user cloud persistence and RBAC admin workflows.
