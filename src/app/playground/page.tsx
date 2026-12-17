"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Editor, { type OnMount } from "@monaco-editor/react";
import {
  CheckCircle2,
  Download,
  FilePlus2,
  Play,
  RotateCcw,
  Save,
  Server,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { runEducationalVerilog } from "@/engines/verilog-lite";
import { runTclSubset } from "@/engines/tcl-lite";
import { parseSdc } from "@/engines/sdc";
import { VcdWaveformViewer } from "@/components/waveform/VcdWaveformViewer";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

type LangId = "verilog" | "systemverilog" | "vhdl" | "tcl" | "sdc" | "python" | "c" | "cpp" | "shell";

interface PlaygroundFile {
  id: string;
  name: string;
  language: LangId;
  code: string;
}

const DEFAULT_FILES: PlaygroundFile[] = [
  {
    id: "f-verilog",
    name: "half_adder_tb.v",
    language: "verilog",
    code: `module half_adder(input a, input b, output sum, output carry);
  assign sum = a ^ b;
  assign carry = a & b;
endmodule

module tb;
  reg a, b;
  wire sum, carry;
  assign sum = a ^ b;
  assign carry = a & b;

  initial begin
    #0  a = 0; b = 0;
    #5  $display("t=%d a=%b b=%b -> sum=%b carry=%b", $time, a, b, sum, carry);
    #5  a = 0; b = 1;
    #5  $display("t=%d a=%b b=%b -> sum=%b carry=%b", $time, a, b, sum, carry);
    #5  a = 1; b = 1;
    #5  $display("t=%d a=%b b=%b -> sum=%b carry=%b", $time, a, b, sum, carry);
  end
endmodule`,
  },
  {
    id: "f-tcl",
    name: "clock_sweep.tcl",
    language: "tcl",
    code: `# Tcl script to compute period for VLSI clock frequencies
set freqs {100 250 500 1000}
foreach f $freqs {
  set period [expr {1000.0 / $f}]
  puts "Frequency: $f MHz -> Period: $period ns"
}`,
  },
  {
    id: "f-sdc",
    name: "constraints.sdc",
    language: "sdc",
    code: `create_clock -name sys_clk -period 2 [get_ports clk]
set_clock_uncertainty -setup 0.15 [get_clocks sys_clk]
set_input_delay -clock sys_clk -max 0.4 [get_ports data_in]`,
  },
  {
    id: "f-python",
    name: "sta_check.py",
    language: "python",
    code: `# Executed on Docker Python 3 (-I isolated) or Pyodide WASM in browser
period_ns = 2.0
t_cq = 0.22
t_comb = 1.45
t_setup = 0.18
slack = period_ns - (t_cq + t_comb + t_setup)
print(f"500 MHz Setup Slack = {slack:.3f} ns")`,
  },
  {
    id: "f-c",
    name: "rc_delay.c",
    language: "c",
    code: `#include <stdio.h>
int main() {
    double r = 1000.0, c = 1e-12;
    printf("Elmore 50%% delay = %.3f ns\\n", 0.69 * r * c * 1e9);
    return 0;
}`,
  },
  {
    id: "f-cpp",
    name: "wire_cap.cpp",
    language: "cpp",
    code: `#include <iostream>
int main() {
    double c_per_um_ff = 0.2;
    double length_um = 250.0;
    std::cout << "Total wire capacitance = " << (c_per_um_ff * length_um) << " fF\\n";
    return 0;
}`,
  },
  {
    id: "f-sv",
    name: "parity_sv.sv",
    language: "systemverilog",
    code: `module parity_check (
  input  logic [3:0] data_in,
  output logic       parity_bit
);
  assign parity_bit = ^data_in;
endmodule`,
  },
  {
    id: "f-vhdl",
    name: "inv_gate.vhd",
    language: "vhdl",
    code: `library ieee;
use ieee.std_logic_1164.all;

entity inv_gate is
  port (a : in std_logic; y : out std_logic);
end entity;

architecture rtl of inv_gate is
begin
  y <= not a;
end architecture;`,
  },
  {
    id: "f-sh",
    name: "list_check.sh",
    language: "shell",
    code: `echo "SiliconLab isolated sandbox check"
ls -la`,
  },
];

const MONACO_LANG_MAP: Record<LangId, string> = {
  verilog: "verilog",
  systemverilog: "systemverilog",
  vhdl: "vhdl",
  tcl: "tcl",
  sdc: "tcl",
  python: "python",
  c: "c",
  cpp: "cpp",
  shell: "shell",
};

function PlaygroundContent() {
  const searchParams = useSearchParams();
  const { user, settings, savedProjects, saveProject, recordExecution, setRecentSimResult } = useAppStore();
  const [files, setFiles] = useState<PlaygroundFile[]>(DEFAULT_FILES);
  const [activeId, setActiveId] = useState<string>(DEFAULT_FILES[0].id);
  const [consoleLines, setConsoleLines] = useState<string[]>([
    "Ready. Select any language file, write code, and click 'Run Code' (or press Ctrl+Enter).",
  ]);
  const [vcdOutput, setVcdOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [engineBadge, setEngineBadge] = useState("Ready");
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Load requested saved project from My Projects (?load=filename) cleanly
  useEffect(() => {
    const loadName = searchParams.get("load");
    if (!loadName) return;
    const found = savedProjects.find((p) => p.name === loadName);
    if (!found) return;
    const safeLang = (
      ["verilog", "systemverilog", "vhdl", "tcl", "sdc", "python", "c", "cpp", "shell"].includes(found.language)
        ? found.language
        : "verilog"
    ) as LangId;
    setFiles((prev) => {
      const idx = prev.findIndex((f) => f.name === found.name);
      if (idx !== -1) {
        const updated = prev.map((f, i) => (i === idx ? { ...f, language: safeLang, code: found.code } : f));
        setActiveId(updated[idx].id);
        return updated;
      }
      const added: PlaygroundFile = {
        id: `saved-${found.id}`,
        name: found.name,
        language: safeLang,
        code: found.code,
      };
      setActiveId(added.id);
      return [added, ...prev];
    });
  }, [searchParams, savedProjects]);

  const activeFile = files.find((f) => f.id === activeId) ?? files[0];

  useEffect(() => {
    setVcdOutput(null);
  }, [activeId]);

  const updateCode = (val: string | undefined) => {
    if (val === undefined) return;
    setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, code: val } : f)));
  };

  const runCode = useCallback(async () => {
    if (!activeFile.code.trim()) {
      setEngineBadge("Empty Editor");
      setConsoleLines(["[VALIDATION] Code editor is empty. Enter code or click Reset Workspace before running."]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setRunning(true);
    setConsoleLines([`Running ${activeFile.name} (${activeFile.language})...`]);
    setVcdOutput(null);

    try {
      if (activeFile.language === "verilog") {
        try {
          const resp = await fetch("/api/eda/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: "verilog", code: activeFile.code, filename: activeFile.name }),
            signal: controller.signal,
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.executedByBackend) {
              setEngineBadge(data.engine || "Icarus Verilog");
              const out = [...(data.stdout || []), ...(data.stderr || [])];
              setConsoleLines(out.length ? out : ["Compilation/simulation finished with 0 console messages."]);
              if (data.vcd) setVcdOutput(data.vcd);
              const summary = `${activeFile.name} ran cleanly on ${data.engine}`;
              setRecentSimResult(summary);
              void recordExecution({ tool: "playground", language: "verilog", summary, success: Boolean(data.success) });
              return;
            }
          }
        } catch (err) {
          if ((err as Error).name === "AbortError") throw err;
        }

        const sim = runEducationalVerilog(activeFile.code);
        setEngineBadge(sim.engineLabel);
        const lines: string[] = [];
        if (sim.errors.length) lines.push(...sim.errors.map((e) => `[ERROR] ${e}`));
        if (sim.warnings.length) lines.push(...sim.warnings.map((w) => `[WARN] ${w}`));
        if (sim.stdout.length) lines.push(...sim.stdout);
        else if (sim.success) lines.push("Simulation finished (0 $display messages). Inspect VCD waveform below.");
        setConsoleLines(lines);
        if (sim.vcdText) setVcdOutput(sim.vcdText);
        const summary = `${activeFile.name}: ${sim.parsedModules.map((m) => m.name).join(", ") || "module"} simulated`;
        setRecentSimResult(summary);
        void recordExecution({ tool: "playground", language: "verilog", summary, success: sim.success });
      } else if (activeFile.language === "tcl") {
        // Prefer isolated Docker tclsh when available; fall back cleanly to browser Tcl subset
        try {
          const resp = await fetch("/api/eda/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: "tcl", code: activeFile.code, filename: activeFile.name }),
            signal: controller.signal,
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.executedByBackend) {
              setEngineBadge(data.engine || "tclsh");
              const out = [...(data.stdout || []), ...(data.stderr || [])];
              setConsoleLines(out.length ? out : ["Tcl script finished cleanly."]);
              void recordExecution({ tool: "playground", language: "tcl", summary: `${activeFile.name} on tclsh`, success: Boolean(data.success) });
              return;
            }
          }
        } catch (err) {
          if ((err as Error).name === "AbortError") throw err;
        }

        const res = runTclSubset(activeFile.code);
        setEngineBadge(res.engineLabel);
        setConsoleLines(
          res.success
            ? res.stdout.length
              ? res.stdout
              : ["Tcl script completed (0 puts outputs)."]
            : res.errors.map((e) => `[ERROR] ${e}`)
        );
        void recordExecution({
          tool: "playground",
          language: "tcl",
          summary: `${activeFile.name} (${res.stdout.length} lines)`,
          success: res.success,
        });
      } else if (activeFile.language === "sdc") {
        const res = parseSdc(activeFile.code);
        setEngineBadge("SiliconLab SDC Constraint Analyzer");
        setConsoleLines([
          `Parsed ${res.commandsFound.length} commands, ${res.clocks.length} effective clock(s).`,
          ...res.clocks.map((c) => `Clock '${c.name}': T=${c.periodNs} ns (${c.frequencyMHz} MHz)`),
          ...res.diagnostics.map((d) => `[${d.severity.toUpperCase()}] ${d.message}`),
          "Tip: Open SDC Constraint Studio (/labs/sdc) to verify against a hardware design with real OpenSTA.",
        ]);
        void recordExecution({ tool: "playground", language: "sdc", summary: `${activeFile.name} parsed`, success: res.valid });
      } else if (activeFile.language === "python") {
        // First try isolated Docker Python 3 (works completely offline!); if unreachable, try Pyodide WASM
        try {
          const resp = await fetch("/api/eda/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: "python", code: activeFile.code, filename: activeFile.name }),
            signal: controller.signal,
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.executedByBackend) {
              setEngineBadge(data.engine || "Python 3 (-I isolated)");
              const out = [...(data.stdout || []), ...(data.stderr || [])];
              setConsoleLines(out.length ? out : ["Python finished cleanly (no stdout)."]);
              void recordExecution({ tool: "playground", language: "python", summary: `${activeFile.name} ran cleanly`, success: Boolean(data.success) });
              return;
            }
          }
        } catch (err) {
          if ((err as Error).name === "AbortError") throw err;
        }

        setEngineBadge("Pyodide Browser Python");
        const win = window as unknown as {
          loadPyodide?: () => Promise<{
            runPythonAsync: (s: string) => Promise<unknown>;
            setStdout: (cb: { batched: (s: string) => void }) => void;
          }>;
        };
        if (!win.loadPyodide) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Pyodide CDN unreachable"));
            document.head.appendChild(script);
          }).catch(() => null);
        }
        if (win.loadPyodide) {
          const py = await win.loadPyodide();
          const out: string[] = [];
          py.setStdout({ batched: (line: string) => out.push(line) });
          await py.runPythonAsync(activeFile.code);
          setEngineBadge("Pyodide v0.27 WebAssembly Python");
          setConsoleLines(out.length ? out : ["Python executed cleanly (no stdout)."]);
          void recordExecution({ tool: "playground", language: "python", summary: `${activeFile.name} on Pyodide`, success: true });
        } else {
          setConsoleLines([
            "[UNAVAILABLE] Neither Docker Python worker nor Pyodide CDN could be reached.",
            "Start the Docker EDA worker (`docker compose up -d`) for offline sandboxed Python execution.",
          ]);
        }
      } else {
        const resp = await fetch("/api/eda/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: activeFile.language, code: activeFile.code, filename: activeFile.name }),
          signal: controller.signal,
        });
        const data = await resp.json();
        setEngineBadge(data.engine || "Isolated Execution Backend");
        if (data.executedByBackend) {
          const out = [...(data.stdout || []), ...(data.stderr || [])];
          setConsoleLines(out.length ? out : ["Execution finished with exit status 0."]);
          void recordExecution({
            tool: "playground",
            language: activeFile.language,
            summary: `${activeFile.name} on ${data.engine}`,
            success: Boolean(data.success),
          });
        } else {
          setConsoleLines([
            `[BACKEND REQUIRED] ${data.message}`,
            "SiliconLab never fakes C/C++/VHDL/SystemVerilog/Shell outputs. Connect the Docker execution worker.",
          ]);
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setEngineBadge("Stopped");
        setConsoleLines((prev) => [...prev, "[STOPPED] Execution cancelled cleanly by user."]);
      } else {
        setEngineBadge("Error");
        setConsoleLines([`[ERROR] ${err instanceof Error ? err.message : String(err)}`]);
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
    }
  }, [activeFile, recordExecution, setRecentSimResult]);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setRunning(false);
    setEngineBadge("Stopped");
  };

  const handleClear = () => {
    updateCode("");
    setConsoleLines(["Editor and console cleared. Write code or click Reset to restore starter templates."]);
    setVcdOutput(null);
    setEngineBadge("Cleared");
  };

  const handleReset = () => {
    setFiles(DEFAULT_FILES);
    setActiveId(DEFAULT_FILES[0].id);
    setConsoleLines(["Workspace reset to default engineering starter files."]);
    setVcdOutput(null);
    setEngineBadge("Ready");
  };

  const handleSave = async () => {
    await saveProject({ name: activeFile.name, language: activeFile.language, code: activeFile.code });
    setSaveNotice(
      user
        ? `Saved '${activeFile.name}' permanently to your SQLite account (${user.email}).`
        : `Saved '${activeFile.name}' to temporary guest storage. Sign in to persist permanently in SQLite.`
    );
    setTimeout(() => setSaveNotice(null), 4000);
  };

  const addNewFile = () => {
    const clean = newFileName.trim();
    if (!clean) return;
    const ext = clean.split(".").pop()?.toLowerCase();
    const lang: LangId =
      ext === "sv"
        ? "systemverilog"
        : ext === "vhd"
        ? "vhdl"
        : ext === "tcl"
        ? "tcl"
        : ext === "sdc"
        ? "sdc"
        : ext === "py"
        ? "python"
        : ext === "c"
        ? "c"
        : ext === "cpp"
        ? "cpp"
        : ext === "sh"
        ? "shell"
        : "verilog";
    const f: PlaygroundFile = { id: `f-${Date.now()}`, name: clean, language: lang, code: `// ${clean}\n` };
    setFiles((prev) => [...prev, f]);
    setActiveId(f.id);
    setNewFileName("");
  };

  const downloadActiveFile = () => {
    const blob = new Blob([activeFile.code], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = activeFile.name;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const uploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const ext = file.name.split(".").pop()?.toLowerCase();
        const lang: LangId =
          ext === "py" ? "python" : ext === "tcl" ? "tcl" : ext === "sdc" ? "sdc" : ext === "c" ? "c" : ext === "cpp" ? "cpp" : "verilog";
        const nf: PlaygroundFile = { id: `f-${Date.now()}`, name: file.name, language: lang, code: reader.result };
        setFiles((prev) => [...prev, nf]);
        setActiveId(nf.id);
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const handleMonacoMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      void runCode();
    });
  };

  return (
    <div className="space-y-5">
      <SectionHeader
        badge="Browser IDE & Execution Studio"
        title="SiliconLab Coding Playground"
        subtitle="Write and run Verilog, SystemVerilog, VHDL, Tcl, SDC, Python, C, C++ & Shell with real compiler and simulator output."
        actions={
          <div className="flex flex-wrap gap-1.5">
            <Button size="sm" variant="primary" onClick={runCode} disabled={running}>
              <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Run Code"}
            </Button>
            <Button size="sm" variant="danger" onClick={handleStop} disabled={!running}>
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
            <Button size="sm" variant="outline" onClick={handleClear}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
            <Button size="sm" variant="outline" onClick={handleReset}>
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </Button>
            <Button size="sm" variant="secondary" onClick={handleSave}>
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
            <Button size="sm" variant="outline" onClick={downloadActiveFile}>
              <Download className="h-3.5 w-3.5" /> Download
            </Button>
            <Button size="sm" variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Upload
            </Button>
            <input ref={fileInputRef} type="file" onChange={uploadFile} className="hidden" />
          </div>
        }
      />

      {saveNotice && (
        <Card className="border-[#22C55E]/40 bg-[#22C55E]/10 p-3 text-xs flex items-center gap-2 text-[#22C55E]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveNotice}</span>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Project Explorer */}
        <Card className="lg:col-span-3 p-3 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Project Explorer</div>
          <div className="space-y-1 max-h-72 overflow-y-auto">
            {files.map((f) => (
              <div
                key={f.id}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs cursor-pointer ${
                  f.id === activeId ? "bg-[#38BDF8]/15 text-[#38BDF8]" : "hover:bg-[var(--bg-tertiary)]"
                }`}
                onClick={() => setActiveId(f.id)}
              >
                <span className="font-mono-tech truncate">{f.name}</span>
                {files.length > 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      const rest = files.filter((x) => x.id !== f.id);
                      setFiles(rest);
                      if (f.id === activeId && rest[0]) setActiveId(rest[0].id);
                    }}
                    className="text-[var(--text-muted)] hover:text-red-400"
                    title="Delete file"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex gap-1.5">
            <input
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="new_mod.v"
              className="flex-1 min-w-0 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs font-mono-tech"
            />
            <Button size="sm" variant="secondary" onClick={addNewFile} title="Create file">
              <FilePlus2 className="h-3.5 w-3.5" />
            </Button>
          </div>

          <div className="space-y-1 pt-2 border-t border-[var(--border-subtle)] text-xs">
            <label className="text-[var(--text-muted)]">Language Engine</label>
            <select
              value={activeFile.language}
              onChange={(e) =>
                setFiles((prev) =>
                  prev.map((f) => (f.id === activeFile.id ? { ...f, language: e.target.value as LangId } : f))
                )
              }
              aria-label="Language Engine"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1.5"
            >
              <option value="verilog">Verilog (Icarus Verilog / Browser)</option>
              <option value="systemverilog">SystemVerilog (Verilator)</option>
              <option value="vhdl">VHDL (GHDL)</option>
              <option value="tcl">Tcl (tclsh / Browser)</option>
              <option value="sdc">SDC Constraints</option>
              <option value="python">Python (Docker Python3 / Pyodide)</option>
              <option value="c">C (GCC Sandbox)</option>
              <option value="cpp">C++ (G++ Sandbox)</option>
              <option value="shell">Shell (Restricted Bash)</option>
            </select>
          </div>
        </Card>

        {/* Monaco Editor + Output Terminal */}
        <div className="lg:col-span-9 space-y-4 min-w-0">
          <Card className="p-0 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-4 py-2 text-xs">
              <span className="font-mono-tech font-semibold">{activeFile.name}</span>
              <Badge variant="purple">
                <Server className="h-3 w-3" /> {engineBadge}
              </Badge>
            </div>
            <div className="h-[340px]">
              <Editor
                height="100%"
                language={MONACO_LANG_MAP[activeFile.language]}
                theme={settings.editorTheme}
                value={activeFile.code}
                onChange={updateCode}
                onMount={handleMonacoMount}
                loading={
                  <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                    Loading Monaco Editor...
                  </div>
                }
                options={{
                  fontSize: settings.editorFontSize,
                  minimap: { enabled: false },
                  automaticLayout: true,
                  wordWrap: "on",
                  tabSize: 2,
                }}
              />
            </div>
          </Card>

          <Card className="bg-[#0B0F19] border-slate-800 p-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#38BDF8]">Output Console / Terminal</span>
              {running && <span className="text-[#22C55E] animate-pulse">Executing...</span>}
            </div>
            <pre className="max-h-56 overflow-y-auto font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
              {consoleLines.join("\n")}
            </pre>
          </Card>
        </div>
      </div>

      {vcdOutput && (
        <div className="space-y-2">
          <h2 className="text-base font-bold text-[#22C55E]">Simulated VCD Waveform Output</h2>
          <VcdWaveformViewer initialVcd={vcdOutput} />
        </div>
      )}
    </div>
  );
}

export default function CodingPlaygroundPage() {
  return (
    <Suspense
      fallback={
        <Card className="p-6 text-xs text-[var(--text-muted)]">
          Loading SiliconLab Coding Playground...
        </Card>
      }
    >
      <PlaygroundContent />
    </Suspense>
  );
}
