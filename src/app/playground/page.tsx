"use client";

import React, { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import {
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
    code: `# Genuine browser Python via Pyodide WebAssembly (or backend Python)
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

export default function CodingPlaygroundPage() {
  const { settings, saveProject, setRecentSimResult } = useAppStore();
  const [files, setFiles] = useState<PlaygroundFile[]>(DEFAULT_FILES);
  const [activeId, setActiveId] = useState<string>(DEFAULT_FILES[0].id);
  const [consoleLines, setConsoleLines] = useState<string[]>(["Ready. Select a file and click Run."]);
  const [vcdOutput, setVcdOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [engineBadge, setEngineBadge] = useState("Ready");

  const activeFile = files.find((f) => f.id === activeId) ?? files[0];

  useEffect(() => {
    setVcdOutput(null);
  }, [activeId]);

  const updateCode = (val: string | undefined) => {
    if (val === undefined) return;
    setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, code: val } : f)));
  };

  const runCode = async () => {
    setRunning(true);
    setConsoleLines([`Executing ${activeFile.name} (${activeFile.language})...`]);
    setVcdOutput(null);

    try {
      if (activeFile.language === "verilog") {
        // First check if backend Icarus Verilog worker is available; otherwise run genuine browser educational evaluator
        try {
          const resp = await fetch("/api/eda/execute", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ language: "verilog", code: activeFile.code, filename: activeFile.name }),
          });
          if (resp.ok) {
            const data = await resp.json();
            if (data.executedByBackend) {
              setEngineBadge(data.engine);
              setConsoleLines(data.stdout?.length ? data.stdout : ["(Completed with no stdout)"]);
              if (data.vcd) setVcdOutput(data.vcd);
              setRecentSimResult(`${activeFile.name} ran on ${data.engine}`);
              return;
            }
          }
        } catch {
          // fall through to browser educational Verilog engine
        }

        const sim = runEducationalVerilog(activeFile.code);
        setEngineBadge(sim.engineLabel);
        const lines: string[] = [];
        if (sim.errors.length) lines.push(...sim.errors.map((e) => `[ERROR] ${e}`));
        if (sim.warnings.length) lines.push(...sim.warnings.map((w) => `[WARN] ${w}`));
        if (sim.stdout.length) lines.push(...sim.stdout);
        else if (sim.success) lines.push("Simulation finished (0 $display messages). Inspect generated VCD waveform below.");
        setConsoleLines(lines);
        if (sim.vcdText) setVcdOutput(sim.vcdText);
        setRecentSimResult(`${activeFile.name}: ${sim.parsedModules.map((m) => m.name).join(", ")} simulated`);
      } else if (activeFile.language === "tcl") {
        const res = runTclSubset(activeFile.code);
        setEngineBadge(res.engineLabel);
        setConsoleLines(
          res.success
            ? res.stdout.length
              ? res.stdout
              : ["Tcl script completed (0 puts outputs)."]
            : res.errors.map((e) => `[ERROR] ${e}`)
        );
        setRecentSimResult(`${activeFile.name} Tcl executed (${res.stdout.length} lines)`);
      } else if (activeFile.language === "sdc") {
        const res = parseSdc(activeFile.code);
        setEngineBadge("SiliconLab SDC Constraint Analyzer");
        setConsoleLines([
          `Parsed ${res.commandsFound.length} commands, ${res.clocks.length} clock(s).`,
          ...res.clocks.map((c) => `Clock '${c.name}': T=${c.periodNs} ns (${c.frequencyMHz.toFixed(2)} MHz)`),
          ...res.diagnostics.map((d) => `[${d.severity.toUpperCase()}] ${d.message}`),
        ]);
      } else if (activeFile.language === "python") {
        setEngineBadge("Pyodide Browser Python / Backend Check");
        // Try genuine browser Pyodide if available on window
        const win = window as unknown as { loadPyodide?: () => Promise<{ runPythonAsync: (s: string) => Promise<unknown>; setStdout: (cb: { batched: (s: string) => void }) => void }> };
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
        } else {
          setConsoleLines([
            "[UNAVAILABLE] Pyodide CDN could not be reached offline and backend Python worker is not connected.",
            "Connect to the internet for Pyodide WebAssembly execution or run `docker compose up` for backend execution.",
          ]);
        }
      } else {
        // SystemVerilog, VHDL, C, C++, Shell require isolated backend container
        const resp = await fetch("/api/eda/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: activeFile.language, code: activeFile.code, filename: activeFile.name }),
        });
        const data = await resp.json();
        setEngineBadge(data.engine || "Isolated Execution Backend");
        if (data.executedByBackend) {
          setConsoleLines([...(data.stdout || []), ...(data.stderr || [])]);
        } else {
          setConsoleLines([
            `[BACKEND REQUIRED] ${data.message}`,
            "SiliconLab never simulates C/C++/VHDL/SystemVerilog/Shell with fake outputs. Start the Docker worker (`docker compose up`) to run this language in a non-root isolated sandbox.",
          ]);
        }
      }
    } catch (err) {
      setConsoleLines([`[ERROR] ${err instanceof Error ? err.message : String(err)}`]);
    } finally {
      setRunning(false);
    }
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

  const downloadProject = () => {
    const blob = new Blob([JSON.stringify(files, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "siliconlab-project.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const uploadFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        const nf: PlaygroundFile = { id: `f-${Date.now()}`, name: file.name, language: "verilog", code: reader.result };
        setFiles((prev) => [...prev, nf]);
        setActiveId(nf.id);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="Browser IDE & Execution Studio"
        title="SiliconLab Coding Playground"
        subtitle="Multi-file Monaco IDE supporting Verilog, SystemVerilog, VHDL, Tcl, SDC, Python, C, C++ & Shell with genuine engines and honest backend diagnostics."
        actions={
          <>
            <Button size="sm" variant="primary" onClick={runCode} disabled={running}>
              <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Run / Compile"}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRunning(false)}>
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => saveProject({ name: activeFile.name, language: activeFile.language, code: activeFile.code })}
            >
              <Save className="h-3.5 w-3.5" /> Save
            </Button>
            <Button size="sm" variant="outline" onClick={downloadProject}>
              <Download className="h-3.5 w-3.5" /> Download
            </Button>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs hover:bg-[var(--bg-tertiary)] cursor-pointer">
              <Upload className="h-3.5 w-3.5" /> Upload
              <input type="file" onChange={uploadFile} className="hidden" />
            </label>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Project Explorer */}
        <Card className="lg:col-span-3 p-3 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">Project Explorer</div>
          <div className="space-y-1">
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
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1.5"
            >
              <option value="verilog">Verilog (Browser + Icarus)</option>
              <option value="tcl">Tcl (Browser + tclsh)</option>
              <option value="sdc">SDC (Parser + OpenSTA)</option>
              <option value="python">Python (Pyodide WASM)</option>
              <option value="systemverilog">SystemVerilog (Backend Verilator/Icarus)</option>
              <option value="vhdl">VHDL (Backend GHDL)</option>
              <option value="c">C (Backend GCC Sandbox)</option>
              <option value="cpp">C++ (Backend G++ Sandbox)</option>
              <option value="shell">Shell (Backend Sandbox)</option>
            </select>
          </div>

          <Button size="sm" variant="ghost" onClick={() => setFiles(DEFAULT_FILES)} className="w-full">
            <RotateCcw className="h-3.5 w-3.5" /> Reset Workspace
          </Button>
        </Card>

        {/* Monaco Editor + Output Terminal */}
        <div className="lg:col-span-9 space-y-4">
          <Card className="p-0 overflow-hidden">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2 text-xs">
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
            <div className="mb-2 text-xs font-semibold text-[#38BDF8]">Output Console / Terminal</div>
            <pre className="max-h-48 overflow-y-auto font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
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
