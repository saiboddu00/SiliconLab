# Changelog

## v1.0.0 (2026-12-17)
- Initial full release of SiliconLab — Zero to VLSI Engineer.
- Implemented core engines: `units`, `clock`, `electronics`, `digital`, `sdc`, `sta`, `cmos`, `physical`, `vcd`, `tcl-lite`, `verilog-lite`, and `calculator-registry`.
- Built Landing Page, Asymmetric Bento Dashboard, Command Palette (`Ctrl+K`), Bilingual (English/Telugu) Learning Academy (Levels 0–15), and Contextual Learning Assistant.
- Built specialized interactive labs: Clock & Oscilloscope, Electronics, Math & Units, Digital Electronics & Circuit Builder, SDC Studio, STA Timing Lab, CMOS Lab, Physical Design & Floorplanner, RTL Studio (11 examples), VCD Waveform Viewer, RTL-to-GDSII Workflow Simulator, File Explorer, Coding Playground, Interview Prep, User Control Centre, and Admin Console.
- Added FastAPI + Docker non-root isolated EDA/compiler worker (`backend/`), PostgreSQL/Supabase migration (`db/migrations/001_init.sql`), sample 45nm Liberty/Verilog/SDC project, documentation, and unit + E2E test suites.
