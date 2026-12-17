# Troubleshooting Guide

- **`npm` PowerShell Execution Policy Error on Windows**: Use `npm.cmd` and `npx.cmd` instead of `npm.ps1`, or run inside Command Prompt / Git Bash.
- **"Backend execution container offline" in Coding Playground**: Browser-native Verilog subset, Tcl subset, SDC parser, and Pyodide Python run locally in browser. C, C++, VHDL, SystemVerilog, Yosys, and OpenSTA require `docker compose up` with `EDA_BACKEND_URL` configured.
- **Pyodide Python fails offline**: Pyodide loads WebAssembly from jsDelivr CDN on first run; internet access is required once for Pyodide unless self-hosted under `public/`.
- **Negative Setup Slack in STA Lab**: Either increase `Clock Period T`, reduce `Comb Max Delay`, or increase `Capture Latency` (positive useful skew).
