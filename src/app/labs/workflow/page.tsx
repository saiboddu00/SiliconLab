"use client";

import React, { useState } from "react";
import Editor from "@monaco-editor/react";
import { Cpu, Maximize2, Minimize2, Play, Save, Sparkles } from "lucide-react";
import { CHIP_PROJECTS, type ChipProjectTemplate } from "@/data/chip-projects";
import { runEducationalVerilog, type VerilogSimResult } from "@/engines/verilog-lite";
import { runTclSubset } from "@/engines/tcl-lite";
import { parseSdc } from "@/engines/sdc";
import type { NetlistGraph, PhysicalLayoutResult, TimingPathReport } from "@/engines/yosys-synth";
import { VcdWaveformViewer } from "@/components/waveform/VcdWaveformViewer";
import {
  CircuitDesignSchematic,
  GdsiiLayoutViewer,
  PhysicalChipViewer,
  RtlSchematicViewer,
} from "@/components/chip/ChipVisualizers";
import { GuidedCounterSteps } from "@/components/chip/GuidedCounterSteps";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

type StudioTab =
  | "editor"
  | "console"
  | "output"
  | "waveform"
  | "circuit"
  | "rtl-schematic"
  | "timing"
  | "physical"
  | "gdsii"
  | "explanation";

interface ChipFlowApiResponse {
  success: boolean;
  error?: string;
  realBackendUsed?: boolean;
  synthesisEngine: string;
  timingEngine: string;
  physicalEngine: string;
  gateVerilog: string;
  netlist: NetlistGraph;
  timing: {
    sdcClocks: ReturnType<typeof parseSdc>["clocks"];
    sdcDiagnostics: ReturnType<typeof parseSdc>["diagnostics"];
    paths: TimingPathReport[];
    wnsNs: number;
    tnsNs: number;
    maxFreqMHz: number;
  };
  physical: PhysicalLayoutResult;
  staReport?: string;
  drcReport?: string;
  klayoutLog?: string;
  routedDef?: string;
  yosysLog: string;
}

export default function WorkflowStudioPage() {
  const { settings, updateSettings, saveProject, recordChipGeneration, recordExecution, setRecentSimResult } = useAppStore();
  const [savedBanner, setSavedBanner] = useState(false);
  const [project, setProject] = useState<ChipProjectTemplate>(CHIP_PROJECTS[4]); // 4-bit Counter default
  const [verilogCode, setVerilogCode] = useState(project.verilog);
  const [sdcCode, setSdcCode] = useState(project.sdc);
  const [tclCode, setTclCode] = useState(project.tcl);
  const [activeCodeFile, setActiveCodeFile] = useState<"verilog" | "sdc" | "tcl">("verilog");
  const [activeTab, setActiveTab] = useState<StudioTab>("editor");

  const [running, setRunning] = useState(false);
  const [simResult, setSimResult] = useState<VerilogSimResult | null>(null);
  const [chipFlow, setChipFlow] = useState<ChipFlowApiResponse | null>(null);
  const [consoleLogs, setConsoleLogs] = useState<string[]>([
    "Select any of the 10 sample projects or write your own Verilog + SDC + Tcl, then click 'Run Complete Code-to-Chip Flow'.",
  ]);

  const loadProject = (id: string) => {
    const found = CHIP_PROJECTS.find((p) => p.id === id);
    if (!found) return;
    setProject(found);
    setVerilogCode(found.verilog);
    setSdcCode(found.sdc);
    setTclCode(found.tcl);
    setSimResult(null);
    setChipFlow(null);
    setConsoleLogs([`Loaded project: ${found.title}. Click 'Run Complete Code-to-Chip Flow' to simulate & synthesize.`]);
  };

  const runSimulationOnly = () => {
    const sim = runEducationalVerilog(verilogCode);
    const tcl = runTclSubset(tclCode);
    setSimResult(sim);
    setConsoleLogs([
      `=== Simulation Engine: ${sim.engineLabel} ===`,
      ...sim.errors.map((e) => `[ERROR] ${e}`),
      ...sim.warnings.map((w) => `[WARN] ${w}`),
      ...sim.stdout,
      `=== Tcl Output (${tcl.engineLabel}) ===`,
      ...tcl.stdout,
      ...tcl.errors.map((e) => `[TCL ERROR] ${e}`),
    ]);
    setRecentSimResult(`${project.topModule} simulated (${sim.stdout.length} logs)`);
    setActiveTab("waveform");
  };

  const runChipStage = async (stage: "synthesize" | "timing" | "chip") => {
    setRunning(true);
    const sim = runEducationalVerilog(verilogCode);
    const tcl = runTclSubset(tclCode);
    const sdcParsed = parseSdc(sdcCode);
    setSimResult(sim);

    const logs: string[] = [
      `[1/4] Functional Simulation (${sim.engineLabel}):`,
      ...(sim.stdout.length ? sim.stdout : ["Simulation completed."]),
      `[2/4] Tcl & SDC Constraint Validation (${sdcParsed.commandsFound.length} SDC cmds, ${sdcParsed.clocks.length} clock(s)):`,
      ...tcl.stdout,
      ...sdcParsed.diagnostics.map((d) => `[SDC ${d.severity.toUpperCase()}] ${d.message}`),
      `[3/4] Running stage='${stage}' (YoWASP Yosys / OpenROAD Backend if connected)...`,
    ];
    setConsoleLogs(logs);

    try {
      const resp = await fetch("/api/eda/chip-flow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          verilog: verilogCode,
          sdc: sdcCode,
          topModule: project.topModule,
          stage,
        }),
      });
      const data = (await resp.json()) as ChipFlowApiResponse & { realBackendUsed?: boolean; staReport?: string };
      if (!data.success) {
        setConsoleLogs([...logs, `[SYNTH ERROR] ${data.error || "Synthesis failed"}`]);
        setActiveTab("console");
        return;
      }
      setChipFlow(data);
      setConsoleLogs([
        ...logs,
        `Synthesis Engine: ${data.synthesisEngine}`,
        `Synthesized Top Module: ${data.netlist.topModule} | Cells: ${data.netlist.cells.length} | Area: ${data.netlist.totalAreaUm2.toFixed(3)} μm²`,
        `Timing Engine: ${data.timingEngine} | WNS: ${data.timing.wnsNs.toFixed(3)} ns | F_max: ${data.timing.maxFreqMHz.toFixed(1)} MHz`,
        `Physical Layout: ${data.physicalEngine}`,
        ...(data.staReport ? ["=== Real OpenSTA Report ===", data.staReport] : []),
        `GDSII Generated: ${data.physical.gdsByteLength} bytes ready for download in GDSII Layout tab.`,
      ]);
      setRecentSimResult(`${data.netlist.topModule} (${stage}): ${data.netlist.cells.length} cells, GDSII ${data.physical.gdsByteLength}B`);
      void recordExecution({
        tool: "code-to-chip",
        language: "verilog",
        summary: `${data.netlist.topModule} ${stage}: ${data.netlist.cells.length} cells, WNS ${data.timing.wnsNs.toFixed(3)} ns`,
        success: true,
      });
      if (stage === "chip") {
        void recordChipGeneration({
          topModule: data.netlist.topModule,
          engine: `${data.synthesisEngine} + ${data.physicalEngine}`,
          cellCount: data.netlist.cells.length,
          areaUm2: data.netlist.totalAreaUm2,
          wnsNs: data.timing.wnsNs,
          gdsBytes: data.physical.gdsByteLength,
          gdsBase64: data.physical.gdsBase64,
          staReport: data.staReport || "",
        });
      }
      setActiveTab(stage === "synthesize" ? "output" : stage === "timing" ? "timing" : "circuit");
    } catch (err) {
      setConsoleLogs([...logs, `[ERROR] ${err instanceof Error ? err.message : String(err)}`]);
      setActiveTab("console");
    } finally {
      setRunning(false);
    }
  };

  const TABS: { id: StudioTab; label: string }[] = [
    { id: "editor", label: "Code Editor" },
    { id: "console", label: "Console" },
    { id: "output", label: "Output" },
    { id: "waveform", label: "Waveform" },
    { id: "circuit", label: "Circuit Design" },
    { id: "rtl-schematic", label: "RTL Schematic" },
    { id: "timing", label: "Timing Analysis" },
    { id: "physical", label: "Physical Chip Design" },
    { id: "gdsii", label: "GDSII Layout" },
    { id: "explanation", label: "Explanation" },
  ];

  return (
    <div className="space-y-5">
      <SectionHeader
        badge="Phase 2: Live Code-to-Chip Studio"
        title="Interactive RTL-to-GDSII Design & Execution Workspace"
        subtitle="Write Verilog, SDC, and Tcl; simulate waveforms; run real YoWASP Yosys synthesis with edu_45nm.lib; inspect timing, standard-cell layout, and download GDSII."
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={runSimulationOnly}>
              <Play className="h-3.5 w-3.5" /> Run Simulation
            </Button>
            <Button size="sm" variant="outline" onClick={() => runChipStage("synthesize")} disabled={running}>
              Synthesize
            </Button>
            <Button size="sm" variant="outline" onClick={() => runChipStage("timing")} disabled={running}>
              Analyze Timing
            </Button>
            <Button size="sm" variant="primary" onClick={() => runChipStage("chip")} disabled={running}>
              <Sparkles className="h-3.5 w-3.5" /> {running ? "Running..." : "Generate Chip"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                await saveProject({
                  name: `${project.topModule}.v`,
                  language: "verilog",
                  code: verilogCode,
                  sdcCode,
                  tclCode,
                });
                setSavedBanner(true);
                setTimeout(() => setSavedBanner(false), 2500);
              }}
            >
              <Save className="h-3.5 w-3.5" /> {savedBanner ? "Saved!" : "Save Design"}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => updateSettings({ fullScreenLab: !settings.fullScreenLab })}
              title="Toggle Full-Screen EDA Workspace"
            >
              {settings.fullScreenLab ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            </Button>
          </>
        }
      />

      {/* Project Selector */}
      <Card className="p-3">
        <div className="mb-2 text-xs font-semibold text-[var(--text-muted)]">
          10 Complete Sample Chip Projects (Gates → Adder → Mux → DFF → Counter → Shift Reg → ALU → FIFO → FSM → 4-Bit CPU):
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CHIP_PROJECTS.map((p) => (
            <button
              key={p.id}
              onClick={() => loadProject(p.id)}
              className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                project.id === p.id
                  ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E] font-semibold"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"
              }`}
            >
              {p.title}
            </button>
          ))}
        </div>
      </Card>

      {/* Guided 15-Step Build Your First Chip Workflow */}
      <GuidedCounterSteps
        topModule={project.topModule}
        running={running}
        hasSimulated={Boolean(simResult)}
        hasSynthesized={Boolean(chipFlow)}
        hasTiming={Boolean(chipFlow?.timing)}
        hasPhysical={Boolean(chipFlow?.physical)}
        realBackendUsed={chipFlow?.realBackendUsed}
        synthesisEngine={chipFlow?.synthesisEngine}
        timingEngine={chipFlow?.timingEngine}
        physicalEngine={chipFlow?.physicalEngine}
        wnsNs={chipFlow?.timing?.wnsNs}
        drcReport={chipFlow?.drcReport}
        gdsBytes={chipFlow?.physical?.gdsByteLength}
        onRunSim={runSimulationOnly}
        onSynthesize={() => void runChipStage("synthesize")}
        onAnalyzeTiming={() => void runChipStage("timing")}
        onGenerateChip={() => void runChipStage("chip")}
        onFocusTab={setActiveTab}
        onSelectFile={setActiveCodeFile}
      />

      {/* 10-Tab Professional EDA Viewer */}
      <div className="flex flex-wrap gap-1 border-b border-[var(--border-subtle)] pb-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === t.id
                ? "bg-[#38BDF8] text-[#0B0F19]"
                : "bg-[var(--bg-secondary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "editor" && (
        <Card className="p-0 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between border-b border-[var(--border-subtle)] px-4 py-2 text-xs">
            <div className="flex gap-1.5">
              {(
                [
                  { id: "verilog", label: `${project.topModule}.v (Verilog + TB)` },
                  { id: "sdc", label: "constraints.sdc" },
                  { id: "tcl", label: "flow.tcl" },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setActiveCodeFile(f.id)}
                  className={`rounded px-2.5 py-1 font-mono-tech cursor-pointer ${
                    activeCodeFile === f.id ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              Note: SDC applies timing constraints only; Verilog defines physical hardware.
            </span>
          </div>
          <div className="h-[420px]">
            <Editor
              height="100%"
              language={activeCodeFile === "verilog" ? "verilog" : "tcl"}
              theme={settings.editorTheme}
              value={activeCodeFile === "verilog" ? verilogCode : activeCodeFile === "sdc" ? sdcCode : tclCode}
              onChange={(val) => {
                if (val === undefined) return;
                if (activeCodeFile === "verilog") setVerilogCode(val);
                else if (activeCodeFile === "sdc") setSdcCode(val);
                else setTclCode(val);
              }}
              options={{ fontSize: settings.editorFontSize, minimap: { enabled: false }, automaticLayout: true, wordWrap: "on" }}
            />
          </div>
        </Card>
      )}

      {activeTab === "console" && (
        <Card className="bg-[#0B0F19] border-slate-800 space-y-3">
          <div className="text-xs font-bold text-[#38BDF8]">Execution Console & Synthesis Log</div>
          <pre className="max-h-72 overflow-y-auto font-mono-tech text-xs text-slate-200 whitespace-pre-wrap">
            {consoleLogs.join("\n")}
          </pre>
          {chipFlow?.yosysLog && (
            <details className="text-xs">
              <summary className="cursor-pointer text-[#22C55E]">View Raw YoWASP Yosys Log</summary>
              <pre className="mt-2 max-h-64 overflow-y-auto rounded bg-black/50 p-3 font-mono-tech text-[11px] text-slate-300">
                {chipFlow.yosysLog}
              </pre>
            </details>
          )}
        </Card>
      )}

      {activeTab === "output" && (
        <Card className="space-y-4">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Click &quot;Run Complete Code-to-Chip Flow&quot; to generate gate-level Verilog and standard-cell reports.</p>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                <Badge variant="green">{chipFlow.synthesisEngine}</Badge>
                <Badge variant="blue">Top: {chipFlow.netlist.topModule}</Badge>
                <Badge variant="purple">Cells: {chipFlow.netlist.cells.length}</Badge>
                <Badge variant="orange">Area: {chipFlow.netlist.totalAreaUm2.toFixed(3)} μm²</Badge>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-mono-tech">
                {Object.entries(chipFlow.netlist.cellCounts).map(([cell, cnt]) => (
                  <span key={cell} className="rounded bg-[var(--bg-primary)] px-2.5 py-1">
                    {cell}: {cnt}
                  </span>
                ))}
              </div>
              <pre className="max-h-96 overflow-auto rounded-xl bg-[#0B0F19] p-4 font-mono-tech text-xs text-[#22C55E]">
                {chipFlow.gateVerilog}
              </pre>
            </>
          )}
        </Card>
      )}

      {activeTab === "waveform" && (
        simResult?.vcdText ? (
          <VcdWaveformViewer initialVcd={simResult.vcdText} />
        ) : (
          <Card className="p-6 text-xs text-[var(--text-muted)]">
            Run &quot;Simulate Only&quot; or &quot;Run Complete Code-to-Chip Flow&quot; to generate genuine VCD waveforms from your Verilog testbench.
          </Card>
        )
      )}

      {activeTab === "circuit" && (
        <Card className="space-y-3">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Run &quot;Run Complete Code-to-Chip Flow&quot; to view the synthesized standard-cell circuit schematic.</p>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Synthesized Gate & Flip-Flop Schematic ({chipFlow.netlist.cells.length} instances)</h2>
                <Badge variant="green">Generated from Real Yosys JSON</Badge>
              </div>
              <CircuitDesignSchematic netlist={chipFlow.netlist} />
            </>
          )}
        </Card>
      )}

      {activeTab === "rtl-schematic" && (
        <Card className="space-y-3">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Run &quot;Run Complete Code-to-Chip Flow&quot; to view the RTL module architecture.</p>
          ) : (
            <>
              <h2 className="text-sm font-bold">RTL Hierarchy & Combinational/Sequential Partition</h2>
              <RtlSchematicViewer netlist={chipFlow.netlist} />
            </>
          )}
        </Card>
      )}

      {activeTab === "timing" && (
        <Card className="space-y-4">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Run &quot;Run Complete Code-to-Chip Flow&quot; to analyze synthesized path timing against your SDC constraints.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="blue">{chipFlow.timingEngine}</Badge>
                <div className="flex gap-2 font-mono-tech text-xs">
                  <Badge variant={chipFlow.timing.wnsNs >= 0 ? "green" : "red"}>
                    WNS: {chipFlow.timing.wnsNs.toFixed(3)} ns
                  </Badge>
                  <Badge variant="purple">Max Freq: {chipFlow.timing.maxFreqMHz.toFixed(1)} MHz</Badge>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono-tech text-xs border border-[var(--border-subtle)]">
                  <thead className="bg-[var(--bg-primary)]">
                    <tr>
                      <th className="p-2">Startpoint</th>
                      <th className="p-2">Endpoint</th>
                      <th className="p-2">Levels</th>
                      <th className="p-2">Arrival (ns)</th>
                      <th className="p-2">Required (ns)</th>
                      <th className="p-2">Slack (ns)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chipFlow.timing.paths.map((p, idx) => (
                      <tr key={idx} className="border-t border-[var(--border-subtle)]">
                        <td className="p-2">{p.startpoint}</td>
                        <td className="p-2">{p.endpoint}</td>
                        <td className="p-2">{p.logicLevels}</td>
                        <td className="p-2">{p.arrivalNs.toFixed(3)}</td>
                        <td className="p-2">{p.requiredNs.toFixed(3)}</td>
                        <td className={`p-2 font-bold ${p.met ? "text-[#22C55E]" : "text-red-400"}`}>
                          {p.slackNs.toFixed(3)} ({p.met ? "MET" : "VIOLATED"})
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {chipFlow.staReport && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-[#22C55E]">Real OpenSTA Sign-off Timing Report</div>
                  <pre className="max-h-72 overflow-auto rounded-xl bg-[#0B0F19] p-3 font-mono-tech text-xs text-slate-200 border border-slate-800">
                    {chipFlow.staReport}
                  </pre>
                </div>
              )}
            </>
          )}
        </Card>
      )}

      {activeTab === "physical" && (
        <Card className="space-y-3">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Run &quot;Run Complete Code-to-Chip Flow&quot; to inspect placement, CTS, and metal routing.</p>
          ) : (
            <>
              <Badge variant={chipFlow.realBackendUsed ? "green" : "orange"}>{chipFlow.physicalEngine}</Badge>
              <PhysicalChipViewer layout={chipFlow.physical} />
              {chipFlow.drcReport && (
                <details className="text-xs">
                  <summary className="cursor-pointer font-semibold text-[#F59E0B]">OpenROAD Detailed Route DRC Report</summary>
                  <pre className="mt-2 max-h-48 overflow-auto rounded bg-[#0B0F19] p-3 font-mono-tech text-[11px] text-slate-200">
                    {chipFlow.drcReport}
                  </pre>
                </details>
              )}
            </>
          )}
        </Card>
      )}

      {activeTab === "gdsii" && (
        <Card className="space-y-3">
          {!chipFlow ? (
            <p className="text-xs text-[var(--text-muted)]">Run &quot;Run Complete Code-to-Chip Flow&quot; to inspect polygon layers and download a binary `.gds` file.</p>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="text-sm font-bold">GDSII Polygon Layers & Calma Binary Stream</h2>
                <Badge variant="green">
                  <Cpu className="h-3 w-3" /> {chipFlow.realBackendUsed ? "Real KLayout + Nangate45 GDSII (.gds)" : "Real IEEE/Calma Binary Stream (.gds)"}
                </Badge>
              </div>
              <GdsiiLayoutViewer layout={chipFlow.physical} topModule={chipFlow.netlist.topModule} />
              {chipFlow.klayoutLog && (
                <pre className="max-h-40 overflow-auto rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-[11px] text-[#38BDF8]">
                  {chipFlow.klayoutLog}
                </pre>
              )}
            </>
          )}
        </Card>
      )}

      {activeTab === "explanation" && (
        <Card className="space-y-4 text-xs">
          <h2 className="text-base font-bold">{project.title} — Zero-Knowledge Guide</h2>
          <p className="text-sm text-[var(--text-primary)]">{project.summaryEn}</p>
          <ul className="space-y-2">
            {project.beginnerWalkthroughEn.map((line, i) => (
              <li key={i} className="rounded-lg bg-[var(--bg-primary)] p-3 text-[var(--text-secondary)]">
                {i + 1}. {line}
              </li>
            ))}
          </ul>
          <div className="rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/5 p-3">
            <strong>Honest Tool Attribution:</strong> When Docker is connected, synthesis, timing, PnR, and GDSII execute via{" "}
            <strong>Yosys + OpenSTA + OpenROAD + KLayout</strong> against Nangate45. In browser fallback mode, YoWASP Yosys
            and deterministic educational layout tools run locally.
          </div>
        </Card>
      )}
    </div>
  );
}
