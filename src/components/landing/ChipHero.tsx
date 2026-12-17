"use client";

import React, { useEffect, useState } from "react";
import { Cpu, Activity } from "lucide-react";

export function ChipHeroIllustration() {
  const [activeBlock, setActiveBlock] = useState<string>("CPU Core");
  const [freqMhz, setFreqMhz] = useState<number>(500);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => (t + 1) % 16), 280);
    return () => clearInterval(id);
  }, []);

  const periodNs = (1000 / freqMhz).toFixed(2);
  const halfNs = (500 / freqMhz).toFixed(2);

  const blocks = [
    {
      name: "CPU Core",
      color: "#22C55E",
      x: 54,
      y: 54,
      w: 124,
      h: 100,
      desc: "Central Processing Unit (CPU): The brain inside a chip that runs instructions like add, subtract, and compare on every clock pulse.",
    },
    {
      name: "SRAM Cache",
      color: "#38BDF8",
      x: 188,
      y: 54,
      w: 108,
      h: 66,
      desc: "Static RAM (SRAM): Super-fast tiny memory located right on the silicon chip so the CPU can read data without waiting.",
    },
    {
      name: "Clock / PLL",
      color: "#8B5CF6",
      x: 188,
      y: 128,
      w: 108,
      h: 54,
      desc: "Clock & PLL (Phase-Locked Loop): Acts like a digital heartbeat (metronome) keeping every transistor working in sync.",
    },
    {
      name: "UART & I/O",
      color: "#F59E0B",
      x: 54,
      y: 164,
      w: 124,
      h: 56,
      desc: "Input/Output (I/O) & UART: Metal pins around the edge of the chip that send and receive electrical 0s and 1s with the outside world.",
    },
  ];

  const selected = blocks.find((b) => b.name === activeBlock) ?? blocks[0];

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-4 shadow-xl">
        <div className="mb-3 flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span className="flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
            <Cpu className="h-3.5 w-3.5 text-[#22C55E]" />
            Interactive Silicon Die Explorer (Plain English)
          </span>
          <span className="font-mono-tech text-[11px] text-[#38BDF8]">{selected.name}</span>
        </div>

        <svg viewBox="0 0 350 265" className="w-full h-auto rounded-xl bg-[#0B0F19] border border-slate-800">
          {Array.from({ length: 10 }).map((_, idx) => (
            <g key={idx}>
              <rect x={48 + idx * 27} y={14} width={10} height={14} rx={2} fill="#64748B" />
              <rect x={48 + idx * 27} y={237} width={10} height={14} rx={2} fill="#64748B" />
            </g>
          ))}
          {Array.from({ length: 7 }).map((_, idx) => (
            <g key={idx}>
              <rect x={16} y={44 + idx * 27} width={14} height={10} rx={2} fill="#64748B" />
              <rect x={320} y={44 + idx * 27} width={14} height={10} rx={2} fill="#64748B" />
            </g>
          ))}

          <rect x={32} y={30} width={286} height={205} rx={12} fill="#111827" stroke="#334155" strokeWidth={2} />
          <rect x={42} y={40} width={266} height={185} rx={8} fill="#0B0F19" stroke="#1E293B" strokeDasharray="4 3" />

          <path
            d="M 242 155 L 180 155 L 116 105 M 180 155 L 116 192 M 242 128 L 242 120"
            stroke="#8B5CF6"
            strokeWidth={2}
            strokeDasharray="6 4"
            strokeDashoffset={-tick * 4}
            fill="none"
            opacity={0.8}
          />

          {blocks.map((b) => {
            const isSel = b.name === activeBlock;
            return (
              <g key={b.name} onClick={() => setActiveBlock(b.name)} className="cursor-pointer">
                <rect
                  x={b.x}
                  y={b.y}
                  width={b.w}
                  height={b.h}
                  rx={6}
                  fill={b.color}
                  fillOpacity={isSel ? 0.24 : 0.12}
                  stroke={b.color}
                  strokeWidth={isSel ? 2.2 : 1.2}
                />
                <text x={b.x + 10} y={b.y + 20} fill="#F8FAFC" fontSize="11" fontWeight="600">
                  {b.name}
                </text>
                <text x={b.x + 10} y={b.y + 36} fill="#94A3B8" fontSize="9">
                  Click to learn
                </text>
              </g>
            );
          })}
        </svg>

        <p className="mt-2.5 text-xs text-[var(--text-secondary)]">
          <strong className="text-[var(--text-primary)]">{selected.name}:</strong> {selected.desc}
        </p>
      </div>

      {/* Live Clock Waveform Demonstration */}
      <div className="rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-secondary)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold">
            <Activity className="h-3.5 w-3.5 text-[#38BDF8]" />
            Live Chip Heartbeat (Clock Signal)
          </span>
          <div className="flex items-center gap-2 text-xs font-mono-tech">
            <input
              type="range"
              min={50}
              max={1000}
              step={50}
              value={freqMhz}
              onChange={(e) => setFreqMhz(Number(e.target.value))}
              aria-label="Demo clock frequency in MHz"
              className="w-24 accent-[#22C55E]"
            />
            <span className="text-[#22C55E]">{freqMhz} MHz</span>
            <span className="text-[var(--text-muted)]">| T = {periodNs} ns</span>
          </div>
        </div>

        <svg viewBox="0 0 400 68" className="w-full h-16 rounded-lg bg-[#0B0F19] border border-slate-800">
          {[80, 160, 240, 320].map((gx) => (
            <line key={gx} x1={gx} y1={6} x2={gx} y2={62} stroke="#1E293B" strokeDasharray="3 3" />
          ))}
          <path
            d="M 10 50 L 30 50 L 30 18 L 80 18 L 80 50 L 130 50 L 130 18 L 180 18 L 180 50 L 230 50 L 230 18 L 280 18 L 280 50 L 330 50 L 330 18 L 380 18 L 380 50 L 395 50"
            fill="none"
            stroke="#22C55E"
            strokeWidth={2.2}
          />
          <line x1={30 + tick * 22} y1={8} x2={30 + tick * 22} y2={60} stroke="#38BDF8" strokeWidth={1.5} strokeOpacity={0.85} />
          <text x={35} y={13} fill="#94A3B8" fontSize="9" fontFamily="monospace">
            HIGH (1): {halfNs} ns
          </text>
          <text x={85} y={60} fill="#94A3B8" fontSize="9" fontFamily="monospace">
            LOW (0): {halfNs} ns
          </text>
        </svg>
        <p className="mt-2 text-[11px] text-[var(--text-muted)]">
          A clock alternates between <strong className="text-[#22C55E]">1 (ON)</strong> and <strong>0 (OFF)</strong>{" "}
          millions of times per second. Below, the matching SDC timing rule:{" "}
          <code className="text-[#38BDF8]">create_clock -name clk -period {Number(periodNs)} [get_ports clk]</code>
        </p>
      </div>
    </div>
  );
}
