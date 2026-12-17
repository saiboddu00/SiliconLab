"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Pause,
  Play,
  RotateCcw,
  StepForward,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { ParsedClock } from "@/engines/sdc";
import { formatNum } from "@/lib/utils";
import { Badge, Button, Card } from "@/components/ui";

interface SdcWaveformCanvasProps {
  clocks: ParsedClock[];
  designValid: boolean;
  syntaxValid: boolean;
  statusLabel: string;
}

interface EdgeTick {
  timeNs: number;
  kind: "rise" | "fall";
}

function getEdgesInWindow(clk: ParsedClock, startNs: number, endNs: number): EdgeTick[] {
  const period = clk.periodNs;
  if (!Number.isFinite(period) || period <= 0) return [];
  const kMin = Math.floor((startNs - period) / period);
  const kMax = Math.ceil((endNs + period) / period);
  const edges: EdgeTick[] = [];
  for (let k = kMin; k <= kMax; k++) {
    const tRise = Number((k * period + clk.riseEdgeNs).toPrecision(10));
    const tFall = Number((k * period + clk.fallEdgeNs).toPrecision(10));
    if (tRise >= startNs - 1e-9 && tRise <= endNs + 1e-9) {
      edges.push({ timeNs: Math.abs(tRise) < 1e-9 ? 0 : tRise, kind: "rise" });
    }
    if (tFall >= startNs - 1e-9 && tFall <= endNs + 1e-9) {
      edges.push({ timeNs: Math.abs(tFall) < 1e-9 ? 0 : tFall, kind: "fall" });
    }
  }
  return edges.sort((a, b) => a.timeNs - b.timeNs);
}

function isClockHighAt(clk: ParsedClock, t: number): boolean {
  const p = clk.periodNs;
  if (p <= 0) return false;
  const mod = Number((((t % p) + p) % p).toPrecision(10));
  const normalizedMod = Math.abs(mod - p) < 1e-9 ? 0 : mod;
  return normalizedMod >= clk.riseEdgeNs - 1e-9 && normalizedMod < clk.fallEdgeNs - 1e-9;
}

export function SdcWaveformCanvas({
  clocks,
  designValid,
  syntaxValid,
  statusLabel,
}: SdcWaveformCanvasProps) {
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [panNs, setPanNs] = useState(0);
  const [cursorFrac, setCursorFrac] = useState(0);
  const [hoverInfo, setHoverInfo] = useState<{
    timeNs: number;
    states: { name: string; high: boolean }[];
  } | null>(null);
  const [highlightedClock, setHighlightedClock] = useState<string | null>(null);
  const [fullScreen, setFullScreen] = useState(false);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const primary = clocks[0];
  const basePeriod = primary?.periodNs && primary.periodNs > 0 ? primary.periodNs : 10;
  const windowNs = Math.max(0.1, Number(((basePeriod * 3) / zoom).toPrecision(8)));
  const startNs = panNs;
  const endNs = Number((panNs + windowNs).toPrecision(8));

  useEffect(() => {
    if (!playing || clocks.length === 0) return;
    const id = setInterval(() => {
      setCursorFrac((p) => (p + 0.015) % 1);
    }, slowMo ? 95 : 35);
    return () => clearInterval(id);
  }, [playing, slowMo, clocks.length]);

  // Reset pan when primary clock period shrinks drastically
  useEffect(() => {
    if (panNs > basePeriod * 6) setPanNs(0);
  }, [basePeriod, panNs]);

  const leftPad = 88;
  const rightPad = 28;
  const plotW = 780;
  const totalW = leftPad + plotW + rightPad;
  const rowHeight = 96;
  const topPad = 42;
  const bottomPad = 56;
  const visibleClocks = clocks.slice(0, 4);
  const svgH = Math.max(220, topPad + Math.max(1, visibleClocks.length) * rowHeight + bottomPad);

  const toX = (t: number) => leftPad + ((t - startNs) / windowNs) * plotW;

  // Primary clock edges drive aligned vertical grid lines & exact time-axis ticks
  const primaryEdges = useMemo(
    () => (primary ? getEdgesInWindow(primary, startNs, endNs) : []),
    [primary, startNs, endNs]
  );

  // Deduplicate ticks that are visually within 18px of each other
  const axisTicks = useMemo(() => {
    const deduped: EdgeTick[] = [];
    let lastX = -100;
    for (const e of primaryEdges) {
      const x = leftPad + ((e.timeNs - startNs) / windowNs) * plotW;
      if (x - lastX >= 22) {
        deduped.push(e);
        lastX = x;
      }
    }
    return deduped;
  }, [primaryEdges, startNs, windowNs]);

  const highNs = primary ? Number((primary.fallEdgeNs - primary.riseEdgeNs).toPrecision(10)) : 0;
  const lowNs = primary ? Number((primary.periodNs - highNs).toPrecision(10)) : 0;

  const risingList = useMemo(
    () =>
      primaryEdges
        .filter((e) => e.kind === "rise")
        .map((e) => `${formatNum(e.timeNs, 4)} ns`)
        .join(", "),
    [primaryEdges]
  );
  const fallingList = useMemo(
    () =>
      primaryEdges
        .filter((e) => e.kind === "fall")
        .map((e) => `${formatNum(e.timeNs, 4)} ns`)
        .join(", "),
    [primaryEdges]
  );

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || visibleClocks.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * totalW;
    if (relX < leftPad || relX > leftPad + plotW) {
      setHoverInfo(null);
      return;
    }
    const tNs = startNs + ((relX - leftPad) / plotW) * windowNs;
    setHoverInfo({
      timeNs: Number(tNs.toPrecision(6)),
      states: visibleClocks.map((c) => ({ name: c.name, high: isClockHighAt(c, tNs) })),
    });
  };

  const downloadSvg = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const blob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${primary?.name || "clock"}_waveform.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = () => {
    if (!svgRef.current) return;
    const xml = new XMLSerializer().serializeToString(svgRef.current);
    const svgBlob = new Blob([xml], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = totalW * 2;
      canvas.height = svgH * 2;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#0B0F19";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${primary?.name || "clock"}_waveform.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const activeTimeNs = startNs + cursorFrac * windowNs;

  return (
    <Card
      className={`space-y-3 ${
        fullScreen ? "fixed inset-3 z-50 overflow-y-auto shadow-2xl border-[#38BDF8]" : ""
      }`}
    >
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-bold">Interactive Clock Waveform (Edge-Aligned)</h2>
          {primary && designValid && syntaxValid && (
            <>
              <Badge variant="green">{formatNum(primary.frequencyMHz, 4)} MHz</Badge>
              <Badge variant="blue">Duty: {formatNum(primary.dutyCyclePct, 2)}%</Badge>
              <Badge variant="purple">T = {formatNum(primary.periodNs, 4)} ns</Badge>
            </>
          )}
          {!designValid && clocks.length === 0 && (
            <Badge variant="red">{statusLabel}</Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button
            size="sm"
            variant={playing ? "secondary" : "primary"}
            onClick={() => setPlaying((p) => !p)}
            disabled={visibleClocks.length === 0}
          >
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button
            size="sm"
            variant={slowMo ? "secondary" : "outline"}
            onClick={() => setSlowMo((s) => !s)}
            disabled={visibleClocks.length === 0}
          >
            Slow-Mo
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPlaying(false);
              setCursorFrac((p) => (p + 0.08) % 1);
            }}
            disabled={visibleClocks.length === 0}
          >
            <StepForward className="h-3.5 w-3.5" /> Step
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setZoom((z) => Math.min(6, Number((z * 1.25).toFixed(3))))}
            title="Zoom In"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setZoom((z) => Math.max(0.4, Number((z / 1.25).toFixed(3))))}
            title="Zoom Out"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPanNs((p) => Math.max(0, Number((p - basePeriod * 0.5).toPrecision(6))))}
            title="Pan Left"
          >
            ←
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setPanNs((p) => Number((p + basePeriod * 0.5).toPrecision(6)))}
            title="Pan Right"
          >
            →
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setZoom(1);
              setPanNs(0);
              setCursorFrac(0);
            }}
            title="Reset Waveform View"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset
          </Button>
          <Button size="sm" variant="outline" onClick={downloadSvg} disabled={visibleClocks.length === 0}>
            <Download className="h-3.5 w-3.5" /> SVG
          </Button>
          <Button size="sm" variant="outline" onClick={downloadPng} disabled={visibleClocks.length === 0}>
            <ImageIcon className="h-3.5 w-3.5" /> PNG
          </Button>
          <Button size="sm" variant="outline" onClick={() => setFullScreen((f) => !f)} title="Toggle Fullscreen">
            {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Main Canvas */}
      {visibleClocks.length === 0 ? (
        <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-8 text-center text-xs text-slate-300 space-y-2">
          <p className="font-semibold text-[#F59E0B]">No Valid Active Clock Waveform to Display</p>
          <p className="text-slate-400">
            Fix validation errors or enter a valid constraint (e.g.{" "}
            <code className="text-[#22C55E]">create_clock -name clk -period 10 [get_ports clk]</code>) and click{" "}
            <strong>Run Code</strong>.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-3 space-y-2.5">
          <div className="overflow-x-auto">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${totalW} ${svgH}`}
              className="w-full min-w-[600px] h-auto select-none"
              onMouseMove={handleMouseMove}
              onMouseLeave={() => setHoverInfo(null)}
            >
              {/* Top Measurement Banner for Primary Clock (Period, HIGH & LOW Arrows) */}
              {primary && (() => {
                const k0 = Math.ceil((startNs - primary.riseEdgeNs) / primary.periodNs);
                const tR0 = Number((k0 * primary.periodNs + primary.riseEdgeNs).toPrecision(8));
                const tF0 = Number((k0 * primary.periodNs + primary.fallEdgeNs).toPrecision(8));
                const tR1 = Number(((k0 + 1) * primary.periodNs + primary.riseEdgeNs).toPrecision(8));
                const xR0 = toX(tR0);
                const xF0 = toX(tF0);
                const xR1 = toX(tR1);
                if (xR0 < leftPad - 2 || xR1 > leftPad + plotW + 2) return null;
                return (
                  <g>
                    {/* Period arrow */}
                    <line x1={xR0} y1={18} x2={xR1} y2={18} stroke="#8B5CF6" strokeWidth={1.6} />
                    <polygon points={`${xR0},18 ${xR0 + 6},14 ${xR0 + 6},22`} fill="#8B5CF6" />
                    <polygon points={`${xR1},18 ${xR1 - 6},14 ${xR1 - 6},22`} fill="#8B5CF6" />
                    <rect x={(xR0 + xR1) / 2 - 48} y={6} width={96} height={16} rx={4} fill="#1E1B4B" stroke="#8B5CF6" strokeWidth={0.8} />
                    <text x={(xR0 + xR1) / 2} y={17} fill="#E9D5FF" fontSize="9.5" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      T = {formatNum(primary.periodNs, 4)} ns
                    </text>

                    {/* HIGH segment measurement */}
                    <line x1={xR0} y1={topPad - 4} x2={xF0} y2={topPad - 4} stroke="#22C55E" strokeWidth={1.4} />
                    <text x={(xR0 + xF0) / 2} y={topPad - 8} fill="#22C55E" fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      HIGH: {formatNum(highNs, 4)} ns
                    </text>

                    {/* LOW segment measurement */}
                    <line x1={xF0} y1={topPad + rowHeight - 28} x2={xR1} y2={topPad + rowHeight - 28} stroke="#38BDF8" strokeWidth={1.4} />
                    <text x={(xF0 + xR1) / 2} y={topPad + rowHeight - 17} fill="#38BDF8" fontSize="9" fontFamily="monospace" fontWeight="bold" textAnchor="middle">
                      LOW: {formatNum(lowNs, 4)} ns
                    </text>
                  </g>
                );
              })()}

              {/* Aligned Vertical Gridlines + Exact Edge Timestamps */}
              {axisTicks.map((tick, idx) => {
                const x = toX(tick.timeNs);
                const isRise = tick.kind === "rise";
                return (
                  <g key={`${tick.timeNs}-${idx}`}>
                    <line
                      x1={x}
                      y1={topPad - 2}
                      x2={x}
                      y2={svgH - bottomPad + 10}
                      stroke={isRise ? "#1E3A5F" : "#1E293B"}
                      strokeDasharray={isRise ? "4 2" : "2 4"}
                      strokeWidth={1}
                    />
                    <circle
                      cx={x}
                      cy={svgH - bottomPad + 10}
                      r={2.5}
                      fill={isRise ? "#22C55E" : "#F59E0B"}
                    />
                    <text
                      x={x}
                      y={svgH - bottomPad + 25}
                      fill={isRise ? "#E2E8F0" : "#94A3B8"}
                      fontSize="10"
                      fontFamily="monospace"
                      fontWeight={isRise ? "bold" : "normal"}
                      textAnchor="middle"
                    >
                      {formatNum(tick.timeNs, 4)} ns
                    </text>
                    <text
                      x={x}
                      y={svgH - bottomPad + 37}
                      fill={isRise ? "#22C55E" : "#F59E0B"}
                      fontSize="8.5"
                      fontFamily="monospace"
                      textAnchor="middle"
                    >
                      {isRise ? "↑ rise" : "↓ fall"}
                    </text>
                  </g>
                );
              })}

              {/* Exact Orthogonal Square-Wave Clocks */}
              {visibleClocks.map((clk, rowIdx) => {
                const yTop = topPad + 12 + rowIdx * rowHeight;
                const yBot = topPad + 54 + rowIdx * rowHeight;
                const strokeColor = clk.isGenerated
                  ? "#8B5CF6"
                  : rowIdx === 0
                  ? "#22C55E"
                  : rowIdx === 1
                  ? "#38BDF8"
                  : "#F59E0B";

                const edges = getEdgesInWindow(clk, startNs, endNs);
                const startHigh = isClockHighAt(clk, startNs + 1e-9);
                let curY = startHigh ? yTop : yBot;
                let pathD = `M ${toX(startNs)} ${curY}`;

                for (const ed of edges) {
                  if (ed.timeNs <= startNs + 1e-9) continue;
                  if (ed.timeNs >= endNs - 1e-9) break;
                  const ex = toX(ed.timeNs);
                  const nextY = ed.kind === "rise" ? yTop : yBot;
                  pathD += ` H ${ex} V ${nextY}`;
                  curY = nextY;
                }
                pathD += ` H ${toX(endNs)}`;

                const isHighlighted = !highlightedClock || highlightedClock === clk.name;

                return (
                  <g
                    key={`${clk.name}-${clk.line}-${rowIdx}`}
                    onClick={() => setHighlightedClock((c) => (c === clk.name ? null : clk.name))}
                    className="cursor-pointer"
                    opacity={isHighlighted ? 1 : 0.4}
                  >
                    {/* Logic Level 1 & 0 axis labels */}
                    <text x={leftPad - 8} y={yTop + 4} fill="#94A3B8" fontSize="9.5" fontFamily="monospace" textAnchor="end">
                      1 (HIGH)
                    </text>
                    <text x={leftPad - 8} y={yBot + 4} fill="#64748B" fontSize="9.5" fontFamily="monospace" textAnchor="end">
                      0 (LOW)
                    </text>

                    {/* Subtle baseline guides */}
                    <line x1={leftPad} y1={yTop} x2={leftPad + plotW} y2={yTop} stroke="#1E293B" strokeWidth={0.5} />
                    <line x1={leftPad} y1={yBot} x2={leftPad + plotW} y2={yBot} stroke="#1E293B" strokeWidth={0.5} />

                    {/* Clock name badge on left */}
                    <text x={8} y={yTop + 21} fill={strokeColor} fontSize="11.5" fontWeight="bold" fontFamily="monospace">
                      {clk.name}
                    </text>
                    <text x={8} y={yTop + 34} fill="#94A3B8" fontSize="8.5" fontFamily="monospace">
                      {formatNum(clk.periodNs, 3)}ns
                    </text>

                    {/* Waveform path */}
                    <path d={pathD} fill="none" stroke={strokeColor} strokeWidth={2.5} strokeLinejoin="miter" />
                  </g>
                );
              })}

              {/* Animated Playhead Scanner */}
              <line
                x1={toX(activeTimeNs)}
                y1={topPad - 4}
                x2={toX(activeTimeNs)}
                y2={svgH - bottomPad + 10}
                stroke="#38BDF8"
                strokeWidth={1.6}
              />

              {/* Hover Crosshair & Tooltip */}
              {hoverInfo && (
                <g>
                  <line
                    x1={toX(hoverInfo.timeNs)}
                    y1={topPad - 4}
                    x2={toX(hoverInfo.timeNs)}
                    y2={svgH - bottomPad + 10}
                    stroke="#F8FAFC"
                    strokeDasharray="2 2"
                    strokeWidth={1}
                  />
                  <rect
                    x={Math.min(leftPad + plotW - 155, toX(hoverInfo.timeNs) + 8)}
                    y={topPad}
                    width={148}
                    height={20 + hoverInfo.states.length * 14}
                    rx={6}
                    fill="#111827"
                    stroke="#38BDF8"
                    strokeWidth={1}
                  />
                  <text
                    x={Math.min(leftPad + plotW - 147, toX(hoverInfo.timeNs) + 16)}
                    y={topPad + 14}
                    fill="#38BDF8"
                    fontSize="10"
                    fontFamily="monospace"
                    fontWeight="bold"
                  >
                    t = {formatNum(hoverInfo.timeNs, 4)} ns
                  </text>
                  {hoverInfo.states.map((st, idx) => (
                    <text
                      key={st.name + idx}
                      x={Math.min(leftPad + plotW - 147, toX(hoverInfo.timeNs) + 16)}
                      y={topPad + 28 + idx * 14}
                      fill={st.high ? "#22C55E" : "#94A3B8"}
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {st.name}: {st.high ? "HIGH (1)" : "LOW (0)"}
                    </text>
                  ))}
                </g>
              )}
            </svg>
          </div>

          {/* Interactive Pan Slider & Exact Edge Readout */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-2.5 text-xs text-slate-300">
            <label className="flex items-center gap-2">
              <MoveHorizontal className="h-3.5 w-3.5 text-[#38BDF8]" />
              <span>Pan: {formatNum(panNs, 4)} ns</span>
              <input
                type="range"
                min={0}
                max={Number((basePeriod * 4).toPrecision(6))}
                step={Number((basePeriod / 10).toPrecision(6))}
                value={panNs}
                onChange={(e) => setPanNs(Number(e.target.value))}
                className="accent-[#38BDF8]"
              />
            </label>

            {primary && (
              <div className="flex flex-wrap gap-3 font-mono-tech text-[11px]">
                <span className="text-[#22C55E]">
                  Rising edges: {risingList || "none in window"}
                </span>
                <span className="text-[#F59E0B]">
                  Falling edges: {fallingList || "none in window"}
                </span>
                <span className="text-slate-400">Zoom: {zoom.toFixed(2)}x</span>
              </div>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}
