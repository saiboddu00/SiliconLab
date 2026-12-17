"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Download, Pause, Play, Search, Upload, ZoomIn, ZoomOut } from "lucide-react";
import { formatBusValue, getSignalValueAt, parseVcd } from "@/engines/vcd";
import { useAppStore } from "@/store/useAppStore";
import { Badge, Button, Card } from "@/components/ui";

export const SAMPLE_VCD = `$date
  2026-12-15
$end
$version
  SiliconLab Sample VCD
$end
$timescale 1ns $end
$scope module counter_tb $end
$var wire 1 ! clk $end
$var wire 1 " rst $end
$var reg 4 # count [3:0] $end
$var wire 1 $ overflow $end
$upscope $end
$enddefinitions $end
#0
0!
1"
b0000 #
0$
#5
1!
#10
0!
0"
#15
1!
b0001 #
#20
0!
#25
1!
b0010 #
#30
0!
#35
1!
b0011 #
#40
0!
#45
1!
b1111 #
1$
#50
0!
#55
1!
bx #
z$
#60
0!
`;

export function VcdWaveformViewer({ initialVcd }: { initialVcd?: string }) {
  const { settings } = useAppStore();
  const [vcdText, setVcdText] = useState(initialVcd || SAMPLE_VCD);
  const [search, setSearch] = useState("");
  const [radix, setRadix] = useState<"bin" | "dec" | "hex">("hex");
  const [zoom, setZoom] = useState(1);
  const [cursorTime, setCursorTime] = useState(15);
  const [playing, setPlaying] = useState(false);
  const [hiddenSignals, setHiddenSignals] = useState<string[]>([]);

  useEffect(() => {
    if (initialVcd) setVcdText(initialVcd);
  }, [initialVcd]);

  const doc = useMemo(() => parseVcd(vcdText), [vcdText]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setCursorTime((t) => (t >= doc.endTime ? 0 : Number((t + Math.max(0.5, doc.endTime / 40)).toFixed(2))));
    }, 180 / Math.max(0.5, settings.animationSpeed));
    return () => clearInterval(id);
  }, [playing, doc.endTime, settings.animationSpeed]);

  const visibleSignals = useMemo(
    () =>
      doc.signals.filter(
        (s) =>
          !hiddenSignals.includes(s.idCode + s.name) &&
          s.name.toLowerCase().includes(search.toLowerCase())
      ),
    [doc.signals, hiddenSignals, search]
  );

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setVcdText(reader.result);
    };
    reader.readAsText(file);
  };

  const downloadVcd = () => {
    const blob = new Blob([vcdText], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "siliconlab_waveform.vcd";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const svgWidth = Math.max(620, Math.round(620 * zoom));

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="blue">Timescale: {doc.timescale}</Badge>
          <Badge variant="green">End Time: {doc.endTime}</Badge>
          <Badge variant="purple">Signals: {doc.signals.length}</Badge>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-2.5 py-1.5 text-xs hover:bg-[var(--bg-tertiary)] cursor-pointer">
            <Upload className="h-3.5 w-3.5" /> Upload .vcd
            <input type="file" accept=".vcd,.txt" onChange={handleUpload} className="hidden" />
          </label>
          <Button size="sm" variant="outline" onClick={downloadVcd}>
            <Download className="h-3.5 w-3.5" /> Export .vcd
          </Button>
          <Button size="sm" variant={playing ? "secondary" : "primary"} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause" : "Step Play"}
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.min(4, z * 1.25))}>
            <ZoomIn className="h-3.5 w-3.5" />
          </Button>
          <Button size="sm" variant="outline" onClick={() => setZoom((z) => Math.max(1, z / 1.25))}>
            <ZoomOut className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center gap-3 text-xs">
        <div className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1">
          <Search className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter signals..."
            className="bg-transparent outline-none w-36"
          />
        </div>
        <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-0.5">
          {(["bin", "dec", "hex"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRadix(r)}
              className={`rounded px-2 py-0.5 uppercase cursor-pointer ${
                radix === r ? "bg-[#38BDF8] text-[#0B0F19] font-semibold" : ""
              }`}
            >
              {r}
            </button>
          ))}
        </div>
        <span className="font-mono-tech text-[#22C55E]">Cursor t = {cursorTime} ({doc.timescale})</span>
        {hiddenSignals.length > 0 && (
          <button onClick={() => setHiddenSignals([])} className="text-[#38BDF8] underline cursor-pointer">
            Show all ({hiddenSignals.length} hidden)
          </button>
        )}
      </div>

      {doc.errors.length > 0 ? (
        <div className="rounded-lg bg-red-500/10 p-3 text-xs text-red-400">{doc.errors.join(" ")}</div>
      ) : (
        <div className="grid grid-cols-12 rounded-xl border border-slate-800 bg-[#0B0F19] overflow-hidden">
          {/* Signal Names & Cursor Values */}
          <div className="col-span-4 sm:col-span-3 border-r border-slate-800 divide-y divide-slate-800/80 text-xs font-mono-tech">
            <div className="px-2.5 py-2 text-[10px] uppercase text-slate-400 bg-slate-900/60">
              Signal @ t={cursorTime}
            </div>
            {visibleSignals.map((sig) => {
              const rawVal = getSignalValueAt(sig, cursorTime);
              const formatted = formatBusValue(rawVal, sig.width, radix);
              return (
                <div
                  key={sig.idCode + sig.name}
                  className="flex h-11 items-center justify-between px-2.5 hover:bg-slate-900/60"
                >
                  <button
                    onClick={() => setHiddenSignals((h) => [...h, sig.idCode + sig.name])}
                    title="Click to hide signal"
                    className="truncate text-left text-slate-200 hover:text-red-400 cursor-pointer"
                  >
                    {sig.name}
                  </button>
                  <span
                    className={`ml-1 shrink-0 ${
                      formatted.includes("X")
                        ? "text-red-400"
                        : formatted.includes("Z")
                        ? "text-amber-400"
                        : "text-[#22C55E]"
                    }`}
                  >
                    {formatted}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Scrollable Waveform Canvas SVG */}
          <div className="col-span-8 sm:col-span-9 overflow-x-auto">
            <svg
              width={svgWidth}
              height={28 + visibleSignals.length * 44}
              className="block cursor-crosshair"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                setCursorTime(Number((frac * doc.endTime).toFixed(2)));
              }}
            >
              {/* Time ruler */}
              <rect x={0} y={0} width={svgWidth} height={28} fill="#111827" />
              {Array.from({ length: 11 }).map((_, idx) => {
                const x = (idx / 10) * (svgWidth - 20) + 10;
                const tVal = ((idx / 10) * doc.endTime).toFixed(1);
                return (
                  <g key={idx}>
                    <line x1={x} y1={22} x2={x} y2={28 + visibleSignals.length * 44} stroke="#1E293B" />
                    <text x={x} y={17} fill="#94A3B8" fontSize="10" fontFamily="monospace" textAnchor="middle">
                      {tVal}
                    </text>
                  </g>
                );
              })}

              {/* Signal rows */}
              {visibleSignals.map((sig, rowIdx) => {
                const yBase = 28 + rowIdx * 44;
                const yTop = yBase + 8;
                const yBot = yBase + 34;
                const yMid = yBase + 21;
                const changes = sig.changes;

                const timeToX = (t: number) => 10 + (t / doc.endTime) * (svgWidth - 20);

                if (sig.width === 1) {
                  const segments: React.ReactNode[] = [];
                  for (let i = 0; i < changes.length; i++) {
                    const curr = changes[i];
                    const nextTime = i + 1 < changes.length ? changes[i + 1].time : doc.endTime;
                    const x1 = timeToX(curr.time);
                    const x2 = timeToX(nextTime);
                    const val = curr.value;
                    const y = val === "1" ? yTop : val === "0" ? yBot : yMid;
                    const stroke =
                      val === "1"
                        ? settings.waveformColors.high
                        : val === "0"
                        ? settings.waveformColors.low
                        : val === "Z"
                        ? "#F59E0B"
                        : settings.waveformColors.err;

                    if (i > 0) {
                      const prevVal = changes[i - 1].value;
                      const prevY = prevVal === "1" ? yTop : prevVal === "0" ? yBot : yMid;
                      segments.push(
                        <line key={`v-${i}`} x1={x1} y1={prevY} x2={x1} y2={y} stroke={stroke} strokeWidth={2} />
                      );
                    }
                    segments.push(
                      <line key={`h-${i}`} x1={x1} y1={y} x2={x2} y2={y} stroke={stroke} strokeWidth={2} />
                    );
                  }
                  return <g key={sig.idCode + sig.name}>{segments}</g>;
                }

                // Multi-bit Digital Bus envelope
                return (
                  <g key={sig.idCode + sig.name}>
                    {changes.map((curr, i) => {
                      const nextTime = i + 1 < changes.length ? changes[i + 1].time : doc.endTime;
                      const x1 = timeToX(curr.time);
                      const x2 = timeToX(nextTime);
                      const label = formatBusValue(curr.value, sig.width, radix);
                      const isX = curr.value.includes("X");
                      const stroke = isX ? "#EF4444" : "#8B5CF6";
                      return (
                        <g key={i}>
                          <polygon
                            points={`${x1},${yMid} ${Math.min(x2, x1 + 4)},${yTop} ${Math.max(x1 + 4, x2 - 4)},${yTop} ${x2},${yMid} ${Math.max(x1 + 4, x2 - 4)},${yBot} ${Math.min(x2, x1 + 4)},${yBot}`}
                            fill={stroke}
                            fillOpacity={0.14}
                            stroke={stroke}
                            strokeWidth={1.5}
                          />
                          {x2 - x1 > 28 && (
                            <text
                              x={(x1 + x2) / 2}
                              y={yMid + 4}
                              fill="#F8FAFC"
                              fontSize="10"
                              fontFamily="monospace"
                              textAnchor="middle"
                            >
                              {label}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>
                );
              })}

              {/* Time Cursor */}
              <line
                x1={10 + (cursorTime / doc.endTime) * (svgWidth - 20)}
                y1={0}
                x2={10 + (cursorTime / doc.endTime) * (svgWidth - 20)}
                y2={28 + visibleSignals.length * 44}
                stroke="#F8FAFC"
                strokeWidth={1.5}
                strokeDasharray="4 3"
              />
            </svg>
          </div>
        </div>
      )}
    </Card>
  );
}
