"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, Pause, Play, RotateCcw, StepForward, ZoomIn, ZoomOut } from "lucide-react";
import type { NetlistCell, NetlistGraph, PhysicalLayoutResult } from "@/engines/yosys-synth";
import { GDS_LAYERS } from "@/engines/gdsii";
import { Badge, Button, Card } from "@/components/ui";

export function CircuitDesignSchematic({ netlist }: { netlist: NetlistGraph }) {
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [selectedCell, setSelectedCell] = useState<NetlistCell | null>(null);
  const [highlightedNet, setHighlightedNet] = useState<number | null>(null);
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [stepPhase, setStepPhase] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(
      () => setStepPhase((p) => (p + 1) % 100),
      slowMo ? 120 : 45
    );
    return () => clearInterval(id);
  }, [playing, slowMo]);

  // Topological column layout from Yosys netlist
  const layout = useMemo(() => {
    const seqCells = netlist.cells.filter((c) => c.isSequential);
    const combCells = netlist.cells.filter((c) => !c.isSequential);
    const nodes: { id: string; label: string; sub: string; x: number; y: number; color: string; cell?: NetlistCell }[] = [];

    const inPorts = netlist.ports.filter((p) => p.direction === "input");
    const outPorts = netlist.ports.filter((p) => p.direction === "output");

    inPorts.forEach((p, idx) => {
      nodes.push({ id: `PORT:${p.name}`, label: p.name, sub: "IN", x: 30, y: 40 + idx * 55, color: "#22C55E" });
    });

    const combCols = Math.max(1, Math.ceil(combCells.length / 6));
    combCells.forEach((c, idx) => {
      const col = idx % combCols;
      const row = Math.floor(idx / combCols);
      nodes.push({
        id: c.id,
        label: c.type,
        sub: c.id,
        x: 190 + col * 140,
        y: 40 + row * 64,
        color: "#38BDF8",
        cell: c,
      });
    });

    const seqX = 190 + combCols * 140 + 40;
    seqCells.forEach((c, idx) => {
      nodes.push({
        id: c.id,
        label: c.type,
        sub: c.id,
        x: seqX,
        y: 40 + idx * 68,
        color: "#8B5CF6",
        cell: c,
      });
    });

    const outX = seqX + (seqCells.length > 0 ? 150 : 20);
    outPorts.forEach((p, idx) => {
      nodes.push({ id: `PORT:${p.name}`, label: p.name, sub: "OUT", x: outX, y: 40 + idx * 55, color: "#F59E0B" });
    });

    const map = new Map(nodes.map((n) => [n.id, n]));
    const maxW = Math.max(700, outX + 130);
    const maxH = Math.max(320, Math.max(...nodes.map((n) => n.y), 200) + 80);
    return { nodes, map, maxW, maxH };
  }, [netlist]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button size="sm" variant={playing ? "secondary" : "primary"} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause Signal" : "Play Signal"}
          </Button>
          <Button size="sm" variant={slowMo ? "secondary" : "outline"} onClick={() => setSlowMo((s) => !s)}>
            Slow-Mo
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setPlaying(false); setStepPhase((p) => (p + 10) % 100); }}>
            <StepForward className="h-3.5 w-3.5" /> Step
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(2.5, z + 0.25))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => { setZoom(1); setPanX(0); setHighlightedNet(null); }}>
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
        </div>
        <span className="text-xs text-[var(--text-muted)]">
          Click any wire to highlight net or click any gate/flip-flop to inspect
        </span>
      </div>

      <div className="overflow-auto rounded-xl border border-slate-800 bg-[#0B0F19]">
        <svg
          width={Math.round(layout.maxW * zoom)}
          height={Math.round(layout.maxH * zoom)}
          viewBox={`${panX} 0 ${layout.maxW} ${layout.maxH}`}
          className="block"
        >
          {/* Wires from Yosys Netlist */}
          {netlist.nets.slice(0, 120).map((net) => {
            const drv = layout.map.get(net.driverCellId);
            if (!drv) return null;
            const isHi = highlightedNet === net.bitId;
            return net.loads.map((ld, idx) => {
              const target = layout.map.get(ld.cellId);
              if (!target) return null;
              const x1 = drv.x + 86;
              const y1 = drv.y + 20;
              const x2 = target.x;
              const y2 = target.y + 20;
              const px = x1 + ((x2 - x1) * stepPhase) / 100;
              const py = y1 + ((y2 - y1) * stepPhase) / 100;
              return (
                <g key={`${net.bitId}-${idx}`} onClick={() => setHighlightedNet(net.bitId)} className="cursor-pointer">
                  <path
                    d={`M ${x1} ${y1} C ${(x1 + x2) / 2} ${y1}, ${(x1 + x2) / 2} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={isHi ? "#F59E0B" : "#334155"}
                    strokeWidth={isHi ? 2.8 : 1.4}
                  />
                  {playing && <circle cx={px} cy={py} r={isHi ? 4 : 2.5} fill={isHi ? "#F59E0B" : "#22C55E"} opacity={0.85} />}
                </g>
              );
            });
          })}

          {/* Gates, Flip-Flops & Ports */}
          {layout.nodes.map((n) => (
            <g
              key={n.id}
              transform={`translate(${n.x}, ${n.y})`}
              onClick={() => n.cell && setSelectedCell(n.cell)}
              className={n.cell ? "cursor-pointer" : ""}
            >
              <rect
                width={86}
                height={40}
                rx={6}
                fill="#111827"
                stroke={selectedCell?.id === n.id ? "#F59E0B" : n.color}
                strokeWidth={selectedCell?.id === n.id ? 2.5 : 1.6}
              />
              <text x={43} y={17} textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="bold" fontFamily="monospace">
                {n.label}
              </text>
              <text x={43} y={31} textAnchor="middle" fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                {n.sub.slice(0, 13)}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {selectedCell && (
        <Card className="p-3 text-xs flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-primary)]">
          <div>
            <strong className="text-[#38BDF8] font-mono-tech">{selectedCell.id}</strong> ({selectedCell.type}) •{" "}
            {selectedCell.isSequential ? "Sequential Flip-Flop" : "Combinational Gate"} • Area:{" "}
            <span className="font-mono-tech">{selectedCell.areaUm2} μm²</span> • Typ Delay:{" "}
            <span className="font-mono-tech">{selectedCell.delayNs} ns</span>
          </div>
          {highlightedNet !== null && <Badge variant="orange">Highlighted Net #{highlightedNet}</Badge>}
        </Card>
      )}
    </div>
  );
}

export function RtlSchematicViewer({ netlist }: { netlist: NetlistGraph }) {
  const inputs = netlist.ports.filter((p) => p.direction === "input");
  const outputs = netlist.ports.filter((p) => p.direction === "output");
  const seqCount = netlist.cells.filter((c) => c.isSequential).length;
  const combCount = netlist.cells.length - seqCount;

  return (
    <div className="space-y-3">
      <svg viewBox="0 0 680 260" className="w-full h-64 rounded-xl border border-slate-800 bg-[#0B0F19]">
        {/* Top Module Envelope */}
        <rect x="130" y="25" width="420" height="210" rx="12" fill="#111827" stroke="#38BDF8" strokeWidth="2" />
        <text x="340" y="48" textAnchor="middle" fill="#38BDF8" fontSize="13" fontWeight="bold" fontFamily="monospace">
          module {netlist.topModule}
        </text>

        {/* Combinational Cloud */}
        <rect x="175" y="75" width="145" height="125" rx="14" fill="#22C55E" fillOpacity="0.12" stroke="#22C55E" strokeWidth="1.8" />
        <text x="247" y="128" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">Combinational</text>
        <text x="247" y="148" textAnchor="middle" fill="#22C55E" fontSize="11" fontFamily="monospace">{combCount} Gates</text>

        {/* Sequential Bank */}
        <rect x="370" y="75" width="145" height="125" rx="8" fill="#8B5CF6" fillOpacity="0.14" stroke="#8B5CF6" strokeWidth="1.8" />
        <text x="442" y="128" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">Sequential Regs</text>
        <text x="442" y="148" textAnchor="middle" fill="#8B5CF6" fontSize="11" fontFamily="monospace">{seqCount} Flip-Flops</text>

        <line x1="320" y1="138" x2="370" y2="138" stroke="#F8FAFC" strokeWidth="2" />

        {/* Input Ports */}
        {inputs.slice(0, 6).map((p, idx) => (
          <g key={p.name}>
            <line x1="25" y1={65 + idx * 30} x2="130" y2={65 + idx * 30} stroke="#22C55E" strokeWidth="2" />
            <text x="20" y={60 + idx * 30} fill="#22C55E" fontSize="10" fontFamily="monospace">
              {p.name}[{p.bits.length}]
            </text>
          </g>
        ))}

        {/* Output Ports */}
        {outputs.slice(0, 6).map((p, idx) => (
          <g key={p.name}>
            <line x1="550" y1={65 + idx * 30} x2="655" y2={65 + idx * 30} stroke="#F59E0B" strokeWidth="2" />
            <text x="560" y={60 + idx * 30} fill="#F59E0B" fontSize="10" fontFamily="monospace">
              {p.name}[{p.bits.length}]
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function PhysicalChipViewer({ layout }: { layout: PhysicalLayoutResult }) {
  const [stageView, setStageView] = useState<"all" | "floorplan" | "placement" | "cts" | "routing">("all");
  const [zoom, setZoom] = useState(1);
  const [inspected, setInspected] = useState<string | null>(null);

  const scale = 30 * zoom;
  const wPx = Math.max(400, Math.round(layout.dieWidthUm * scale));
  const hPx = Math.max(300, Math.round(layout.dieHeightUm * scale));

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "floorplan", "placement", "cts", "routing"] as const).map((st) => (
            <button
              key={st}
              onClick={() => setStageView(st)}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold uppercase cursor-pointer ${
                stageView === st ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(3, z + 0.25))}><ZoomIn className="h-3.5 w-3.5" /></Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}><ZoomOut className="h-3.5 w-3.5" /></Button>
        </div>
      </div>

      <div className="overflow-auto rounded-xl border border-slate-800 bg-[#0B0F19] p-2">
        <svg width={wPx} height={hPx} viewBox={`0 0 ${layout.dieWidthUm} ${layout.dieHeightUm}`} className="block">
          {/* Die & Core */}
          <rect x={0} y={0} width={layout.dieWidthUm} height={layout.dieHeightUm} fill="#111827" stroke="#475569" strokeWidth={0.12} />
          <rect x={2} y={2} width={layout.coreWidthUm} height={layout.coreHeightUm} fill="#0B0F19" stroke="#22C55E" strokeWidth={0.08} strokeDasharray="0.2 0.2" />

          {/* Standard Cell Placement */}
          {stageView !== "floorplan" &&
            layout.placedCells.map((pc) => (
              <rect
                key={pc.cellId}
                x={pc.xUm}
                y={pc.yUm}
                width={pc.wUm}
                height={pc.hUm * 0.85}
                fill={pc.isSequential ? "#8B5CF6" : "#38BDF8"}
                fillOpacity={0.38}
                stroke={pc.isSequential ? "#8B5CF6" : "#38BDF8"}
                strokeWidth={0.05}
                className="cursor-pointer"
                onClick={() => setInspected(`${pc.cellId} (${pc.type}) at (${pc.xUm}, ${pc.yUm}) μm`)}
              />
            ))}

          {/* Metal1/2 Signal Routing */}
          {(stageView === "all" || stageView === "routing") &&
            layout.wires.map((w, i) => (
              <line
                key={i}
                x1={w.x1Um}
                y1={w.y1Um}
                x2={w.x2Um}
                y2={w.y2Um}
                stroke={w.layer === "metal1" ? "#38BDF8" : "#A855F7"}
                strokeWidth={0.05}
                opacity={0.75}
              />
            ))}

          {/* CTS Metal3 Clock Trunk */}
          {(stageView === "all" || stageView === "cts") &&
            layout.ctsTrunk.map((w, i) => (
              <line
                key={i}
                x1={w.x1Um}
                y1={w.y1Um}
                x2={w.x2Um}
                y2={w.y2Um}
                stroke="#F59E0B"
                strokeWidth={0.09}
              />
            ))}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
        <span>Die: {layout.dieWidthUm} × {layout.dieHeightUm} μm | Utilization: {layout.utilizationPct}% | Cells: {layout.placedCells.length}</span>
        {inspected && <Badge variant="blue">{inspected}</Badge>}
      </div>
    </div>
  );
}

export function GdsiiLayoutViewer({ layout, topModule }: { layout: PhysicalLayoutResult; topModule: string }) {
  const [visibleLayers, setVisibleLayers] = useState<number[]>([64, 1, 2, 11, 12, 13, 14, 15]);

  const toggleLayer = (layer: number) => {
    setVisibleLayers((prev) => (prev.includes(layer) ? prev.filter((l) => l !== layer) : [...prev, layer]));
  };

  const downloadGds = () => {
    const raw = atob(layout.gdsBase64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    const blob = new Blob([bytes], { type: "application/octet-stream" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${topModule || "siliconlab_chip"}.gds`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(GDS_LAYERS).map(([numStr, meta]) => {
            const num = Number(numStr);
            const active = visibleLayers.includes(num);
            return (
              <button
                key={num}
                onClick={() => toggleLayer(num)}
                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-mono-tech cursor-pointer ${
                  active ? "border-[var(--border-strong)] bg-[var(--bg-primary)]" : "opacity-40 bg-transparent border-[var(--border-subtle)]"
                }`}
              >
                <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: meta.color }} />
                L{num}: {meta.name}
              </button>
            );
          })}
        </div>
        <Button size="sm" variant="primary" onClick={downloadGds}>
          <Download className="h-3.5 w-3.5" /> Download .gds ({layout.gdsByteLength} bytes)
        </Button>
      </div>

      <div className="overflow-auto rounded-xl border border-slate-800 bg-[#0B0F19] p-2">
        <svg
          width={Math.max(420, Math.round(layout.dieWidthUm * 28))}
          height={Math.max(300, Math.round(layout.dieHeightUm * 28))}
          viewBox={`0 0 ${layout.dieWidthUm} ${layout.dieHeightUm}`}
          className="block"
        >
          {layout.gdsRects
            .filter((r) => visibleLayers.includes(r.layer))
            .map((r, idx) => {
              const color = GDS_LAYERS[r.layer]?.color || "#94A3B8";
              return (
                <rect
                  key={idx}
                  x={r.x1Um}
                  y={r.y1Um}
                  width={Math.max(0.03, r.x2Um - r.x1Um)}
                  height={Math.max(0.03, r.y2Um - r.y1Um)}
                  fill={r.layer === 64 ? "none" : color}
                  fillOpacity={r.layer === 64 ? 0 : 0.45}
                  stroke={color}
                  strokeWidth={r.layer === 64 ? 0.1 : 0.025}
                />
              );
            })}
        </svg>
      </div>
    </div>
  );
}
