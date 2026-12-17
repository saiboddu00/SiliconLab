"use client";

import React, { useMemo, useState } from "react";
import { Cpu, Play, Server } from "lucide-react";
import { RTL_EXAMPLES } from "@/data/rtl-examples";
import { runEducationalVerilog } from "@/engines/verilog-lite";
import { VcdWaveformViewer } from "@/components/waveform/VcdWaveformViewer";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function RtlStudioPage() {
  const [selectedId, setSelectedId] = useState(RTL_EXAMPLES[0].id);
  const example = RTL_EXAMPLES.find((e) => e.id === selectedId) ?? RTL_EXAMPLES[0];
  const [code, setCode] = useState(example.code);
  const [simResult, setSimResult] = useState<ReturnType<typeof runEducationalVerilog> | null>(null);
  const [synthMsg, setSynthMsg] = useState<string | null>(null);
  const [conceptTab, setConceptTab] = useState<"blocking" | "comb-seq" | "sva-uvm">("blocking");

  const selectExample = (id: string) => {
    const found = RTL_EXAMPLES.find((e) => e.id === id);
    if (!found) return;
    setSelectedId(id);
    setCode(found.code);
    setSimResult(null);
    setSynthMsg(null);
  };

  const runSim = () => {
    setSimResult(runEducationalVerilog(code));
  };

  const runYosysSynth = async () => {
    setSynthMsg("Running YoWASP Yosys synthesis against pdk/edu_45nm/edu_45nm.lib...");
    try {
      const r = await fetch("/api/eda/chip-flow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ verilog: code }),
      });
      const data = await r.json();
      if (data.success) {
        const counts = Object.entries(data.netlist.cellCounts || {})
          .map(([k, v]) => `${k}: ${v}`)
          .join(", ");
        setSynthMsg(
          `[${data.synthesisEngine}]\nTop Module: ${data.netlist.topModule}\nCells: ${data.netlist.cells.length} (${counts})\nTotal Silicon Area: ${Number(data.netlist.totalAreaUm2).toFixed(3)} μm²\n\n${data.gateVerilog}`
        );
      } else {
        setSynthMsg(`[Yosys Error] ${data.error || "Synthesis failed"}`);
      }
    } catch {
      setSynthMsg("Could not reach YoWASP Yosys synthesis endpoint.");
    }
  };

  const parsedPreview = useMemo(() => runEducationalVerilog(code), [code]);

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="RTL Design & Verification Studio"
        title="Verilog, SystemVerilog, Testbenches & Synthesis"
        subtitle="Study 11 classic hardware designs line-by-line, run real testbench simulations, inspect VCD waveforms, and preview synthesized gate structures."
      />

      {/* Core RTL & Verification Concepts */}
      <Card className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={conceptTab === "blocking" ? "primary" : "outline"} onClick={() => setConceptTab("blocking")}>
            Blocking (=) vs Non-Blocking (&lt;=)
          </Button>
          <Button size="sm" variant={conceptTab === "comb-seq" ? "primary" : "outline"} onClick={() => setConceptTab("comb-seq")}>
            Combinational vs Sequential
          </Button>
          <Button size="sm" variant={conceptTab === "sva-uvm" ? "primary" : "outline"} onClick={() => setConceptTab("sva-uvm")}>
            SVA Assertions, Coverage & UVM
          </Button>
        </div>
        <div className="rounded-xl bg-[var(--bg-primary)] p-4 text-xs text-[var(--text-secondary)]">
          {conceptTab === "blocking" && (
            <p>
              <strong>Blocking (`=`)</strong> executes immediately in order — use ONLY in combinational `always @(*)` / `always_comb`. <strong>Non-blocking (`&lt;=`)</strong> schedules all right-hand sides concurrently at the clock edge — ALWAYS use in `always @(posedge clk)` / `always_ff` to prevent flip-flop race conditions.
            </p>
          )}
          {conceptTab === "comb-seq" && (
            <p>
              <strong>Combinational logic</strong> (`assign`, `always @(*)`) reacts immediately to input changes with no memory. <strong>Sequential logic</strong> (`always @(posedge clk)`) captures inputs on the clock edge into flip-flops. Missing an `else` in combinational `always` accidentally infers a latch!
            </p>
          )}
          {conceptTab === "sva-uvm" && (
            <p>
              <strong>SVA</strong> (`assert property`) checks protocol invariants continuously. <strong>Functional coverage</strong> tracks whether test vectors exercised all corner cases. <strong>UVM</strong> organizes reusable verification components: Sequencer → Driver → DUT → Monitor → Scoreboard.
            </p>
          )}
        </div>
      </Card>

      {/* 11 Runnable RTL Examples */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-4 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            11 Runnable RTL Examples
          </div>
          <div className="space-y-1">
            {RTL_EXAMPLES.map((ex) => (
              <button
                key={ex.id}
                onClick={() => selectExample(ex.id)}
                className={`w-full rounded-lg px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                  ex.id === selectedId
                    ? "bg-[#22C55E]/15 text-[#22C55E] border border-[#22C55E]/30"
                    : "bg-[var(--bg-primary)] hover:bg-[var(--bg-tertiary)]"
                }`}
              >
                <div className="font-semibold">{ex.title}</div>
                <div className="text-[10px] opacity-75">{ex.category} • {ex.difficulty}</div>
              </button>
            ))}
          </div>
        </Card>

        <div className="lg:col-span-8 space-y-4">
          <Card className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold">{example.title}</h2>
                <p className="text-xs text-[var(--text-muted)]">{example.description}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="primary" onClick={runSim}>
                  <Play className="h-3.5 w-3.5" /> Simulate RTL
                </Button>
                <Button size="sm" variant="secondary" onClick={runYosysSynth}>
                  <Server className="h-3.5 w-3.5" /> Synthesize (Yosys)
                </Button>
              </div>
            </div>

            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              rows={15}
              spellCheck={false}
              className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#0B0F19] p-3 font-mono-tech text-xs text-[#F8FAFC] outline-none focus:border-[#22C55E]"
            />

            {/* Line-by-line Explanation */}
            <div className="space-y-1.5">
              <div className="text-xs font-semibold text-[#38BDF8]">Key Lines Explained</div>
              {example.lineByLine.map((l, i) => (
                <div key={i} className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-xs">
                  <code className="font-mono-tech text-[#22C55E]">{l.lineHint}</code> — {l.explanation}
                </div>
              ))}
            </div>
          </Card>

          {/* Structure / Netlist Summary */}
          <Card className="space-y-2 text-xs">
            <div className="flex items-center gap-2 font-bold">
              <Cpu className="h-4 w-4 text-[#8B5CF6]" />
              Parsed Module Structure ({parsedPreview.parsedModules.length} module(s))
            </div>
            <div className="flex flex-wrap gap-2">
              {parsedPreview.parsedModules.map((m) => (
                <Badge key={m.name} variant="purple">
                  {m.name}: {m.ports.length} ports, {m.assigns.length} assigns, {m.alwaysBlocks} always
                </Badge>
              ))}
            </div>
            {synthMsg && (
              <pre className="mt-2 rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
                {synthMsg}
              </pre>
            )}
          </Card>

          {simResult && (
            <Card className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#22C55E]">Simulation Console Output</span>
                <Badge variant="blue">{simResult.engineLabel}</Badge>
              </div>
              <pre className="rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
                {[...simResult.errors, ...simResult.warnings, ...simResult.stdout].join("\n") || "Simulation finished."}
              </pre>
              {simResult.vcdText && <VcdWaveformViewer initialVcd={simResult.vcdText} />}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
