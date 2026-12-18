"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Editor, { type OnMount } from "@monaco-editor/react";
import type * as MonacoType from "monaco-editor";
import {
  CheckCircle2,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Maximize2,
  Minimize2,
  Play,
  Redo2,
  RotateCcw,
  Save,
  Server,
  Square,
  Trash2,
  Undo2,
  Upload,
  Wand2,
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
  const { user, settings, edaStatus, savedProjects, saveProject, recordExecution, setRecentSimResult } = useAppStore();
  const [files, setFiles] = useState<PlaygroundFile[]>(DEFAULT_FILES);
  const [activeId, setActiveId] = useState<string>(DEFAULT_FILES[0].id);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const [redoStack, setRedoStack] = useState<string[]>([]);
  const [consoleLines, setConsoleLines] = useState<string[]>([
    "Ready. Select any language file, write code, and click 'Run Code' (or press Ctrl+Enter).",
  ]);
  const [vcdOutput, setVcdOutput] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [newFileName, setNewFileName] = useState("");
  const [engineBadge, setEngineBadge] = useState("Ready");
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [fullScreen, setFullScreen] = useState(false);
  const [editorHeight, setEditorHeight] = useState(320);

  const abortRef = useRef<AbortController | null>(null);
  const activeJobIdRef = useRef<string | null>(null);
  const editorRef = useRef<MonacoType.editor.IStandaloneCodeEditor | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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
    setUndoStack([]);
    setRedoStack([]);
  }, [activeId]);

  const setFileCode = useCallback(
    (nextCode: string, pushUndo = true) => {
      if (pushUndo) {
        setUndoStack((u) => [...u.slice(-24), activeFile.code]);
        setRedoStack([]);
      }
      setFiles((prev) => prev.map((f) => (f.id === activeFile.id ? { ...f, code: nextCode } : f)));
    },
    [activeFile.id, activeFile.code]
  );

  const runCode = useCallback(async () => {
    if (!activeFile.code.trim()) {
      setEngineBadge("Empty Editor");
      setConsoleLines(["[VALIDATION] Code editor is empty. Enter code or click Reset to restore starter templates."]);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const jobId = `pg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    activeJobIdRef.current = jobId;

    setRunning(true);
    setConsoleLines([`Running ${activeFile.name} (${activeFile.language}) [job=${jobId}]...`]);
    setVcdOutput(null);

    try {
      if (activeFile.language === "verilog") {
        if (!edaStatus?.requireAuth || user) {
          try {
            const resp = await fetch("/api/eda/execute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ language: "verilog", code: activeFile.code, filename: activeFile.name, jobId }),
              signal: controller.signal,
            });
            if (resp.ok) {
              const data = await resp.json();
              if (data.executedByBackend) {
                setEngineBadge(`Docker Backend (${data.engine || "Icarus Verilog"})`);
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
        }

        const sim = runEducationalVerilog(activeFile.code);
        setEngineBadge(`Browser Fallback (${sim.engineLabel})`);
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
        if (!edaStatus?.unsafeLangsDisabled) {
          try {
            const resp = await fetch("/api/eda/execute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ language: "tcl", code: activeFile.code, filename: activeFile.name, jobId }),
              signal: controller.signal,
            });
            if (resp.ok) {
              const data = await resp.json();
              if (data.executedByBackend) {
                setEngineBadge(`Docker Backend (${data.engine || "tclsh"})`);
                const out = [...(data.stdout || []), ...(data.stderr || [])];
                setConsoleLines(out.length ? out : ["Tcl script finished cleanly."]);
                void recordExecution({ tool: "playground", language: "tcl", summary: `${activeFile.name} on tclsh`, success: Boolean(data.success) });
                return;
              }
            }
          } catch (err) {
            if ((err as Error).name === "AbortError") throw err;
          }
        }

        const res = runTclSubset(activeFile.code);
        setEngineBadge(`Browser Fallback (${res.engineLabel})`);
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
        setEngineBadge("Browser Fallback (SiliconLab SDC Parser)");
        setConsoleLines([
          `Parsed ${res.commandsFound.length} commands, ${res.clocks.length} effective clock(s).`,
          ...res.clocks.map((c) => `Clock '${c.name}': T=${c.periodNs} ns (${c.frequencyMHz} MHz)`),
          ...res.diagnostics.map((d) => `[${d.severity.toUpperCase()}] ${d.message}`),
          "Tip: Open SDC Constraint Studio (/labs/sdc) to verify against a hardware design with real OpenSTA.",
        ]);
        void recordExecution({ tool: "playground", language: "sdc", summary: `${activeFile.name} parsed`, success: res.valid });
      } else if (activeFile.language === "python") {
        if (!edaStatus?.unsafeLangsDisabled) {
          try {
            const resp = await fetch("/api/eda/execute", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ language: "python", code: activeFile.code, filename: activeFile.name, jobId }),
              signal: controller.signal,
            });
            if (resp.ok) {
              const data = await resp.json();
              if (data.executedByBackend) {
                setEngineBadge(`Docker Backend (${data.engine || "Python 3"})`);
                const out = [...(data.stdout || []), ...(data.stderr || [])];
                setConsoleLines(out.length ? out : ["Python finished cleanly (no stdout)."]);
                void recordExecution({ tool: "playground", language: "python", summary: `${activeFile.name} ran cleanly`, success: Boolean(data.success) });
                return;
              }
            }
          } catch (err) {
            if ((err as Error).name === "AbortError") throw err;
          }
        }

        setEngineBadge("Browser Fallback (Pyodide WASM)");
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
          setEngineBadge("Browser Fallback (Pyodide v0.27 WASM)");
          setConsoleLines(out.length ? out : ["Python executed cleanly (no stdout)."]);
          void recordExecution({ tool: "playground", language: "python", summary: `${activeFile.name} on Pyodide`, success: true });
        } else {
          setConsoleLines([
            "[UNAVAILABLE] Neither Docker Python worker nor Pyodide CDN could be reached.",
            "Start the Docker EDA worker (`docker compose up -d`) for sandboxed Python execution.",
          ]);
        }
      } else {
        if (
          edaStatus?.unsafeLangsDisabled &&
          ["c", "cpp", "shell"].includes(activeFile.language)
        ) {
          setEngineBadge("Policy Guard");
          setConsoleLines([
            `[SECURITY POLICY] Remote execution of '${activeFile.language}' scripts is blocked by strict security policy.`,
            "Only isolated Verilog, SystemVerilog, VHDL, Validated SDC (/labs/sdc), RTL-to-GDSII (/labs/workflow), Browser Tcl, and Pyodide Python run remotely/safely.",
          ]);
          return;
        }
        const resp = await fetch("/api/eda/execute", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ language: activeFile.language, code: activeFile.code, filename: activeFile.name, jobId }),
          signal: controller.signal,
        });
        const data = await resp.json();
        setEngineBadge(
          data.executedByBackend ? `Docker Backend (${data.engine})` : data.engine || "Backend Unavailable"
        );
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
          const prefix = resp.status === 401 || resp.status === 403 || data.engine === "Policy Guard" ? "[SECURITY POLICY]" : "[BACKEND REQUIRED]";
          setConsoleLines([
            `${prefix} ${data.message || data.error || "Execution blocked or worker offline."}`,
            "SiliconLab blocks arbitrary remote C/C++/Shell/Python/Tcl scripts unless authorized and uses Pyodide/browser tools cleanly.",
          ]);
        }
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") {
        setEngineBadge("Stopped");
        setConsoleLines((prev) => [...prev, "[STOPPED] Execution and backend process terminated."]);
      } else {
        setEngineBadge("Error");
        setConsoleLines([`[ERROR] ${err instanceof Error ? err.message : String(err)}`]);
      }
    } finally {
      setRunning(false);
      abortRef.current = null;
      activeJobIdRef.current = null;
    }
  }, [activeFile, edaStatus?.requireAuth, edaStatus?.unsafeLangsDisabled, recordExecution, setRecentSimResult, user]);

  const handleStop = async () => {
    const jobToKill = activeJobIdRef.current;
    abortRef.current?.abort();
    abortRef.current = null;
    activeJobIdRef.current = null;
    setRunning(false);
    setEngineBadge("Stopped");
    if (jobToKill) {
      await fetch("/api/eda/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId: jobToKill }),
      }).catch(() => null);
    }
  };

  const handleFormat = () => {
    const formatted = activeFile.code
      .split(/\r?\n/)
      .map((l) => l.replace(/\s+$/g, ""))
      .join("\n")
      .trimEnd() + "\n";
    setFileCode(formatted);
  };

  const handleClear = () => {
    setFileCode("");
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

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.code);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore headless clipboard refusal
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
    editorRef.current = editor;
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      void runCode();
    });
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = editorHeight;
    const onMove = (ev: MouseEvent) => setEditorHeight(Math.max(200, Math.min(620, startH + (ev.clientY - startY))));
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  return (
    <div className={`space-y-4 ${fullScreen ? "fixed inset-2 z-50 overflow-y-auto rounded-2xl bg-[var(--bg-primary)] p-4 shadow-2xl border border-[#38BDF8]" : ""}`}>
      <SectionHeader
        badge="Full-Width Coding Playground"
        title="SiliconLab Coding Playground"
        subtitle="Write and run Verilog, SystemVerilog, VHDL, Tcl, SDC, Python, C, C++ & Shell with real Docker compilers or honest browser fallbacks."
        actions={
          <div className="flex flex-wrap gap-1.5">
            <Link href="/projects">
              <Button size="sm" variant="outline">
                <FolderOpen className="h-3.5 w-3.5" /> Open Saved
              </Button>
            </Link>
            <Button size="sm" variant="outline" onClick={() => setFullScreen((f) => !f)} title="Toggle Fullscreen">
              {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </div>
        }
      />

      {saveNotice && (
        <Card className="border-[#22C55E]/40 bg-[#22C55E]/10 p-3 text-xs flex items-center gap-2 text-[#22C55E]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{saveNotice}</span>
        </Card>
      )}

      {/* Compact Top File Tabs & Engine Bar */}
      <Card className="p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {files.map((f) => (
              <div
                key={f.id}
                onClick={() => setActiveId(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-mono-tech cursor-pointer ${
                  f.id === activeId
                    ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8] font-semibold"
                    : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                <span>{f.name}</span>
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

          <div className="flex flex-wrap items-center gap-1.5">
            <input
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="new_mod.v"
              className="w-28 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs font-mono-tech"
            />
            <Button size="sm" variant="secondary" onClick={addNewFile} title="Create file">
              <FilePlus2 className="h-3.5 w-3.5" />
            </Button>
            <select
              value={activeFile.language}
              onChange={(e) =>
                setFiles((prev) =>
                  prev.map((f) => (f.id === activeFile.id ? { ...f, language: e.target.value as LangId } : f))
                )
              }
              aria-label="Language Engine"
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 text-xs"
            >
              <option value="verilog">Verilog (Icarus / Browser)</option>
              <option value="systemverilog">SystemVerilog (Verilator)</option>
              <option value="vhdl">VHDL (GHDL)</option>
              <option value="tcl">Tcl (tclsh / Browser)</option>
              <option value="sdc">SDC Constraints</option>
              <option value="python">Python (Docker / Pyodide)</option>
              <option value="c">C (GCC)</option>
              <option value="cpp">C++ (G++)</option>
              <option value="shell">Shell (Restricted Bash)</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Full-Width Monaco Editor */}
      <Card className="p-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <Button size="sm" variant="primary" onClick={runCode} disabled={running}>
              <Play className="h-3.5 w-3.5" /> {running ? "Running..." : "Run Code"}
            </Button>
            <Button size="sm" variant="danger" onClick={handleStop} disabled={!running}>
              <Square className="h-3.5 w-3.5" /> Stop
            </Button>
            <Button size="sm" variant="outline" onClick={handleFormat} title="Format">
              <Wand2 className="h-3.5 w-3.5" /> Format
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!undoStack.length) return;
                const prev = undoStack[undoStack.length - 1];
                setRedoStack((r) => [activeFile.code, ...r]);
                setUndoStack((u) => u.slice(0, -1));
                setFileCode(prev, false);
              }}
              disabled={!undoStack.length}
              title="Undo"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                if (!redoStack.length) return;
                const nxt = redoStack[0];
                setUndoStack((u) => [...u, activeFile.code]);
                setRedoStack((r) => r.slice(1));
                setFileCode(nxt, false);
              }}
              disabled={!redoStack.length}
              title="Redo"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="sm" variant="ghost" onClick={copyCode} title="Copy">
              <Copy className="h-3.5 w-3.5" /> {copiedCode ? "Copied" : "Copy"}
            </Button>
            <Button size="sm" variant="ghost" onClick={handleClear}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </Button>
            <Button size="sm" variant="ghost" onClick={handleReset}>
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

          <Badge variant={engineBadge.startsWith("Docker") ? "green" : "purple"}>
            <Server className="h-3 w-3" /> {engineBadge}
          </Badge>
        </div>

        <div style={{ height: `${editorHeight}px` }}>
          <Editor
            height="100%"
            language={MONACO_LANG_MAP[activeFile.language]}
            theme={settings.editorTheme}
            value={activeFile.code}
            onChange={(val) => val !== undefined && setFileCode(val)}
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

        <div
          onMouseDown={startResize}
          title="Drag vertically to resize editor height"
          className="border-t border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1 text-[11px] text-[var(--text-muted)] cursor-ns-resize select-none"
        >
          Shortcut: Ctrl+Enter to Run Code • Drag bottom border to resize ({editorHeight}px)
        </div>
      </Card>

      {/* Output Console Directly Below Editor */}
      <Card className="bg-[#0B0F19] border-slate-800 p-4">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold text-[#38BDF8]">Execution Console &amp; Output ({activeFile.name})</span>
          {running && <span className="text-[#22C55E] animate-pulse">Running on isolated engine...</span>}
        </div>
        <pre className="max-h-64 overflow-y-auto font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
          {consoleLines.join("\n")}
        </pre>
      </Card>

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
