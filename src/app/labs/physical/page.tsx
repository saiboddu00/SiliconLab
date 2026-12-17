"use client";

import React, { useMemo, useState } from "react";
import { analyzePhysicalDesign, type PhysicalDesignInput } from "@/engines/physical";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

const PD_STAGES = [
  { name: "Specification", what: "Define performance, power, area (PPA), and interfaces.", why: "Prevents costly architectural rework later.", inFiles: "Product requirements", outFiles: "Micro-arch spec (.md/.pdf)", cmd: "N/A (System planning)", tools: "SystemC / Docs", issues: "Unrealistic PPA targets" },
  { name: "Architecture", what: "Partition SoC into CPU, memory, DMA, and clock domains.", why: "Balances bandwidth, latency, and power domains.", inFiles: "Spec", outFiles: "Block diagram, UPF draft", cmd: "N/A", tools: "Gem5 / Python", issues: "Bus bottlenecks" },
  { name: "RTL Design", what: "Write synthesizable Verilog/SystemVerilog hardware.", why: "Captures cycle-accurate behavior.", inFiles: "Micro-arch spec", outFiles: ".v, .sv", cmd: "always_ff / assign", tools: "VS Code, SiliconLab IDE", issues: "Inferred latches, CDC bugs" },
  { name: "Functional Verification", what: "Simulate RTL with testbenches and assertions.", why: "Proves functional correctness before synthesis.", inFiles: ".v, .sv", outFiles: ".vcd, coverage reports", cmd: "iverilog / vvp", tools: "Icarus, Verilator, Questa", issues: "Corner-case deadlocks" },
  { name: "Synthesis", what: "Map RTL into technology `.lib` standard-cell gates.", why: "Creates gate netlist meeting SDC frequency targets.", inFiles: ".v, .sdc, .lib", outFiles: "gate_netlist.v, .rpt", cmd: "read_verilog; synth; abc", tools: "Yosys, Design Compiler, Genus", issues: "Unconstrained paths" },
  { name: "Floorplanning", what: "Set die/core dimensions, aspect ratio, pins, and macro locations.", why: "Determines routing channels and IR drop foundation.", inFiles: "netlist.v, .lef, .sdc", outFiles: "floorplan.def", cmd: "initialize_floorplan", tools: "OpenROAD, Innovus, ICC2", issues: "Macro channel congestion" },
  { name: "Power Planning", what: "Build VDD/VSS rings, stripes, and follow-pin rails.", why: "Delivers clean voltage without IR drop or EM failure.", inFiles: "floorplan.def, .upf", outFiles: "pdn.def", cmd: "pdngen", tools: "OpenROAD PDN, Voltus", issues: "High IR drop hotspots" },
  { name: "Placement", what: "Legally place all standard cells onto silicon rows.", why: "Minimizes wirelength, congestion, and timing delay.", inFiles: "pdn.def, .lib, .lef", outFiles: "placed.def", cmd: "global_placement; detailed_placement", tools: "RePlAce / OpenROAD, Innovus", issues: "Pin density congestion" },
  { name: "Clock Tree Synthesis (CTS)", what: "Insert balanced inverter/buffer tree from clock port to FFs.", why: "Minimizes clock skew and insertion latency.", inFiles: "placed.def, .sdc", outFiles: "cts.def", cmd: "clock_tree_synthesis", tools: "TritonCTS / OpenROAD", issues: "Large skew, hold violations" },
  { name: "Routing", what: "Connect all nets across metal layers M1–M10 with vias.", why: "Turns logical connections into real copper wires.", inFiles: "cts.def, .lef", outFiles: "routed.def, .spef", cmd: "global_route; detailed_route", tools: "TritonRoute / OpenROAD", issues: "DRC shorts/spacing errors" },
  { name: "Timing Closure", what: "Fix remaining setup/hold/slew violations via sizing/buffering.", why: "Guarantees chip runs reliably at target MHz across PVT.", inFiles: "routed.def, .spef, .lib, .sdc", outFiles: "eco.def, timing.rpt", cmd: "repair_timing; report_checks", tools: "OpenSTA, PrimeTime", issues: "Setup/hold ping-pong" },
  { name: "Physical Verification", what: "Run Design Rule Check (DRC) & Layout vs Schematic (LVS).", why: "Verifies foundry manufacturability rules.", inFiles: ".gds, .v", outFiles: "drc.rpt, lvs.rpt", cmd: "magic / klayout drc", tools: "Calibre, Magic, KLayout", issues: "Antenna & metal density" },
  { name: "Sign-off", what: "Final multi-corner STA, IR drop, EM, and noise approval.", why: "Final gate before million-dollar mask fabrication.", inFiles: "All sign-off reports", outFiles: "Sign-off checklist", cmd: "report_wns; report_tns", tools: "OpenSTA, Tempus, RedHawk", issues: "Hidden corner failure" },
  { name: "GDSII Tape-out", what: "Stream out final binary polygons to semiconductor foundry.", why: "Creates photomasks for lithography.", inFiles: "Final verified layout", outFiles: "chip.gds", cmd: "write_gds", tools: "KLayout, OpenROAD", issues: "Mask layer mapping error" },
];

const DEFAULT_PD: PhysicalDesignInput = {
  stdCellAreaUm2: 18000,
  macroAreaUm2: 6000,
  targetUtilizationPct: 70,
  aspectRatioHtoW: 1.0,
  ioRingMarginUm: 15,
  wireLengthUm: 450,
  rPerUmOhm: 0.35,
  cPerUmFf: 0.18,
  totalPowerMw: 85,
  supplyVoltageV: 0.9,
  pdnResistanceOhm: 0.4,
  metalWidthUm: 0.12,
  metalThicknessUm: 0.25,
  numGates: 12000,
  avgBufferSpacingUm: 180,
};

interface FloorplanBlock {
  id: string;
  label: string;
  kind: "MACRO" | "BLOCKAGE" | "STD_CELLS";
  x: number;
  y: number;
  w: number;
  h: number;
}

export default function PhysicalDesignLabPage() {
  const [stageIdx, setStageIdx] = useState(5);
  const [pdInput, setPdInput] = useState<PhysicalDesignInput>(DEFAULT_PD);
  const [vizMode, setVizMode] = useState<"floorplan" | "placement" | "cts" | "routing">("floorplan");
  const [blocks, setBlocks] = useState<FloorplanBlock[]>([
    { id: "m1", label: "SRAM_0 (Macro)", kind: "MACRO", x: 30, y: 30, w: 90, h: 65 },
    { id: "m2", label: "SRAM_1 (Macro)", kind: "MACRO", x: 240, y: 30, w: 90, h: 65 },
    { id: "blk", label: "Routing Blockage", kind: "BLOCKAGE", x: 145, y: 175, w: 70, h: 35 },
  ]);
  const [dragging, setDragging] = useState<string | null>(null);

  const stage = PD_STAGES[stageIdx];
  const pdRes = useMemo(() => analyzePhysicalDesign(pdInput), [pdInput]);

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Physical Design Laboratory"
        title="RTL-to-GDSII Flow, PD Calculators & Chip Floorplanner"
        subtitle="Explore every stage from specification to GDSII tape-out, compute area/RC/IR-drop/EM estimates, and interactively floorplan a silicon die."
      />

      {/* Clickable 14-Stage RTL-to-GDSII Pipeline */}
      <Card className="space-y-4">
        <h2 className="text-base font-bold">14-Stage Clickable RTL-to-GDSII Pipeline</h2>
        <div className="flex flex-wrap gap-1.5">
          {PD_STAGES.map((s, idx) => (
            <button
              key={s.name}
              onClick={() => setStageIdx(idx)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer ${
                stageIdx === idx
                  ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"
              }`}
            >
              {idx + 1}. {s.name}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-4 rounded-xl bg-[var(--bg-primary)] p-4 text-xs">
          <div><strong className="text-[#22C55E]">What Happens:</strong><p className="mt-1 text-[var(--text-secondary)]">{stage.what}</p></div>
          <div><strong className="text-[#38BDF8]">Why Required:</strong><p className="mt-1 text-[var(--text-secondary)]">{stage.why}</p></div>
          <div><strong className="text-[#8B5CF6]">Inputs → Outputs:</strong><p className="mt-1 font-mono-tech text-[var(--text-secondary)]">{stage.inFiles} → {stage.outFiles}</p></div>
          <div><strong className="text-[#F59E0B]">Tools & Issues:</strong><p className="mt-1 text-[var(--text-secondary)]">{stage.tools} • Watch for: {stage.issues}</p></div>
        </div>
      </Card>

      {/* Interactive Floorplanning + Placement/CTS/Routing Visualizer */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold">Interactive Die Floorplan & PnR Visualizer</h2>
            <div className="flex gap-1">
              {(["floorplan", "placement", "cts", "routing"] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => setVizMode(m)}
                  className={`rounded px-2.5 py-1 text-[11px] uppercase font-semibold cursor-pointer ${
                    vizMode === m ? "bg-[#38BDF8] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setBlocks((b) => [...b, { id: `m-${Date.now()}`, label: `Macro_${b.length}`, kind: "MACRO", x: 135, y: 95, w: 70, h: 50 }])}>
              + Add Macro
            </Button>
            <Button size="sm" variant="outline" onClick={() => setBlocks((b) => [...b, { id: `blk-${Date.now()}`, label: "Blockage", kind: "BLOCKAGE", x: 60, y: 150, w: 65, h: 30 }])}>
              + Add Blockage
            </Button>
          </div>

          <svg
            viewBox="0 0 360 250"
            className="w-full h-64 rounded-xl bg-[#0B0F19] border border-slate-800 select-none"
            onMouseMove={(e) => {
              if (!dragging) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const x = Math.max(22, Math.min(265, ((e.clientX - rect.left) / rect.width) * 360 - 30));
              const y = Math.max(22, Math.min(185, ((e.clientY - rect.top) / rect.height) * 250 - 20));
              setBlocks((prev) => prev.map((b) => (b.id === dragging ? { ...b, x, y } : b)));
            }}
            onMouseUp={() => setDragging(null)}
          >
            {/* Die boundary & IO pins */}
            <rect x="8" y="8" width="344" height="234" rx="6" fill="#111827" stroke="#475569" strokeWidth="2" />
            <rect x="22" y="22" width="316" height="206" fill="#0B0F19" stroke="#22C55E" strokeDasharray="4 3" />
            {/* I/O Pins */}
            {[60, 120, 180, 240, 300].map((px) => (
              <rect key={px} x={px} y={4} width={8} height={8} fill="#F59E0B" />
            ))}

            {/* Standard Cell Rows */}
            {vizMode !== "floorplan" &&
              Array.from({ length: 18 }).map((_, idx) => (
                <rect
                  key={idx}
                  x={35 + (idx % 6) * 48}
                  y={112 + Math.floor(idx / 6) * 24}
                  width={36}
                  height={14}
                  rx={2}
                  fill="#38BDF8"
                  fillOpacity={0.35}
                  stroke="#38BDF8"
                />
              ))}

            {/* CTS H-tree overlay */}
            {vizMode === "cts" && (
              <g stroke="#8B5CF6" strokeWidth="2" fill="none">
                <path d="M 180 12 L 180 125 M 90 125 L 270 125 M 90 105 L 90 165 M 270 105 L 270 165" />
                <circle cx="180" cy="125" r="5" fill="#8B5CF6" />
              </g>
            )}

            {/* Routing wires overlay */}
            {vizMode === "routing" && (
              <g stroke="#22C55E" strokeWidth="1.4" fill="none" opacity="0.85">
                <path d="M 75 95 L 75 120 L 180 120 L 180 160" />
                <path d="M 285 95 L 285 135 L 220 135" />
                <path d="M 120 12 L 120 120 L 150 120" stroke="#F59E0B" />
              </g>
            )}

            {/* Draggable Macros & Blockages */}
            {blocks.map((b) => (
              <g key={b.id} onMouseDown={() => setDragging(b.id)} className="cursor-move">
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  rx={4}
                  fill={b.kind === "MACRO" ? "#8B5CF6" : "#EF4444"}
                  fillOpacity={0.28}
                  stroke={b.kind === "MACRO" ? "#8B5CF6" : "#EF4444"}
                  strokeWidth={2}
                />
                <text x={b.x + 6} y={b.y + 18} fill="#F8FAFC" fontSize="9" fontWeight="bold">
                  {b.label}
                </text>
              </g>
            ))}
          </svg>
          <p className="text-[11px] text-[var(--text-muted)]">
            Educational Floorplan/PnR visualization: drag purple SRAM macros around the perimeter to keep central standard-cell rows open.
          </p>
        </Card>

        {/* Physical Design Calculators */}
        <Card className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">Area, RC Wire, IR Drop, EM & Buffer Estimators</h2>
            <Badge variant="orange">First-Order Estimates</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <Num label="Std Cell Area (μm²)" val={pdInput.stdCellAreaUm2} onChange={(v) => setPdInput({ ...pdInput, stdCellAreaUm2: v })} />
            <Num label="Macro Area (μm²)" val={pdInput.macroAreaUm2} onChange={(v) => setPdInput({ ...pdInput, macroAreaUm2: v })} />
            <Num label="Utilization (%)" val={pdInput.targetUtilizationPct} onChange={(v) => setPdInput({ ...pdInput, targetUtilizationPct: v })} />
            <Num label="Aspect Ratio (H/W)" val={pdInput.aspectRatioHtoW} step={0.1} onChange={(v) => setPdInput({ ...pdInput, aspectRatioHtoW: v })} />
            <Num label="Wire Length (μm)" val={pdInput.wireLengthUm} onChange={(v) => setPdInput({ ...pdInput, wireLengthUm: v })} />
            <Num label="Power (mW)" val={pdInput.totalPowerMw} onChange={(v) => setPdInput({ ...pdInput, totalPowerMw: v })} />
            <Num label="VDD (V)" val={pdInput.supplyVoltageV} step={0.05} onChange={(v) => setPdInput({ ...pdInput, supplyVoltageV: v })} />
            <Num label="PDN Res (Ω)" val={pdInput.pdnResistanceOhm} step={0.05} onChange={(v) => setPdInput({ ...pdInput, pdnResistanceOhm: v })} />
            <Num label="Gate Count" val={pdInput.numGates} onChange={(v) => setPdInput({ ...pdInput, numGates: v })} />
          </div>

          {pdRes.valid ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-mono-tech">
              <Metric title="Core Area" val={`${pdRes.coreAreaUm2.toFixed(0)} μm²`} />
              <Metric title="Core W × H" val={`${pdRes.coreWidthUm.toFixed(1)} × ${pdRes.coreHeightUm.toFixed(1)} μm`} />
              <Metric title="Die Area" val={`${pdRes.dieAreaUm2.toFixed(0)} μm²`} />
              <Metric title="Wire R / C" val={`${pdRes.wireResistanceOhm.toFixed(1)} Ω / ${pdRes.wireCapacitanceFf.toFixed(1)} fF`} />
              <Metric title="Elmore Wire Delay" val={`${pdRes.elmoreWireDelayPs.toFixed(2)} ps`} />
              <Metric title="IR Drop" val={`${pdRes.irDropMv.toFixed(2)} mV`} />
              <Metric title="Power Density" val={`${pdRes.powerDensityMwPerMm2.toFixed(1)} mW/mm²`} />
              <Metric title="EM Risk" val={pdRes.emRiskLevel} />
              <Metric title="Repeaters / CTS" val={`${pdRes.estimatedRepeaters} / ${pdRes.estimatedClockBuffers}`} />
            </div>
          ) : (
            <div className="text-xs text-red-400">{pdRes.error}</div>
          )}

          <div className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-[11px] text-[var(--text-muted)]">
            {pdRes.disclaimer}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Num({ label, val, step = 1, onChange }: { label: string; val: number; step?: number; onChange: (n: number) => void }) {
  return (
    <label className="space-y-1">
      <span className="text-[var(--text-muted)]">{label}</span>
      <input
        type="number"
        step={step}
        value={val}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2 py-1 font-mono-tech"
      />
    </label>
  );
}

function Metric({ title, val }: { title: string; val: string }) {
  return (
    <div className="rounded-lg bg-[var(--bg-primary)] p-2">
      <div className="text-[10px] text-[var(--text-muted)]">{title}</div>
      <div className="font-bold text-[#22C55E] mt-0.5">{val}</div>
    </div>
  );
}
