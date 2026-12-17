"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Info, Server } from "lucide-react";
import { analyzeStaPath, type StaPathInput } from "@/engines/sta";
import { Badge, Button, Card, MathFormula, SectionHeader } from "@/components/ui";

const DEFAULT_STA: StaPathInput = {
  clockPeriodNs: 5.0,
  launchLatencyNs: 0.4,
  captureLatencyNs: 0.5,
  tClkToQNs: 0.25,
  tCombMaxNs: 3.6,
  tCombMinNs: 0.45,
  tSetupNs: 0.2,
  tHoldNs: 0.15,
  uncertaintySetupNs: 0.15,
  uncertaintyHoldNs: 0.1,
  derateEarly: 0.95,
  derateLate: 1.05,
  cpprCreditNs: 0.04,
  recoveryTimeNs: 0.25,
  removalTimeNs: 0.15,
  minPulseWidthRequiredNs: 0.8,
  dutyCyclePct: 50,
};

export default function StaLabPage() {
  const [input, setInput] = useState<StaPathInput>(DEFAULT_STA);
  const [pvtCorner, setPvtCorner] = useState<"TT (1.0V, 25C)" | "SS (0.9V, 125C)" | "FF (1.1V, -40C)">("TT (1.0V, 25C)");
  const [pulsePhase, setPulsePhase] = useState(0);
  const [backendStatus, setBackendStatus] = useState<string | null>(null);

  useEffect(() => {
    const id = setInterval(() => setPulsePhase((p) => (p + 2) % 100), 60);
    return () => clearInterval(id);
  }, []);

  const res = useMemo(() => analyzeStaPath(input), [input]);

  const applyCorner = (corner: typeof pvtCorner) => {
    setPvtCorner(corner);
    if (corner.startsWith("SS")) {
      setInput((p) => ({ ...p, tCombMaxNs: 4.8, tCombMinNs: 0.65, tClkToQNs: 0.35, derateLate: 1.08, derateEarly: 0.95 }));
    } else if (corner.startsWith("FF")) {
      setInput((p) => ({ ...p, tCombMaxNs: 2.5, tCombMinNs: 0.12, tClkToQNs: 0.12, derateLate: 1.02, derateEarly: 0.92 }));
    } else {
      setInput(DEFAULT_STA);
    }
  };

  const checkOpenStaBackend = async () => {
    setBackendStatus("Checking OpenSTA backend adapter...");
    try {
      const r = await fetch("/api/eda/status");
      const data = await r.json();
      setBackendStatus(data.message || "Backend status checked.");
    } catch {
      setBackendStatus("OpenSTA backend container not connected locally. Showing educational path-based STA results above.");
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Static Timing Analysis Laboratory"
        title="Launch → Combinational → Capture Timing Lab"
        subtitle="Control every timing parameter, visualize setup/hold windows, inspect OCV/PVT/CPPR effects, and diagnose violations."
        actions={
          <Button size="sm" variant="secondary" onClick={checkOpenStaBackend}>
            <Server className="h-3.5 w-3.5" /> Check OpenSTA Backend
          </Button>
        }
      />

      {backendStatus && (
        <Card className="border-[#38BDF8]/30 bg-[#38BDF8]/5 p-3 text-xs">
          {backendStatus}
        </Card>
      )}

      {/* Animated Launch -> Comb -> Capture Circuit */}
      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold">Animated Timing Path: Launch FF → Combinational Logic → Capture FF</h2>
          <div className="flex gap-2">
            <Badge variant={res.setupPass ? "green" : "red"}>
              Setup Slack: {res.setupSlackNs.toFixed(3)} ns ({res.setupPass ? "PASS" : "VIOLATION"})
            </Badge>
            <Badge variant={res.holdPass ? "green" : "red"}>
              Hold Slack: {res.holdSlackNs.toFixed(3)} ns ({res.holdPass ? "PASS" : "VIOLATION"})
            </Badge>
          </div>
        </div>

        <svg viewBox="0 0 760 190" className="w-full h-48 rounded-xl bg-[#0B0F19] border border-slate-800">
          {/* Clock tree */}
          <line x1="40" y1="150" x2="580" y2="150" stroke="#8B5CF6" strokeWidth="2" />
          <line x1="140" y1="150" x2="140" y2="110" stroke="#8B5CF6" strokeWidth="2" />
          <line x1="580" y1="150" x2="580" y2="110" stroke="#8B5CF6" strokeWidth="2" />
          <text x="45" y="170" fill="#8B5CF6" fontSize="11" fontFamily="monospace">
            Launch Clk ({input.launchLatencyNs} ns)
          </text>
          <text x="515" y="170" fill="#8B5CF6" fontSize="11" fontFamily="monospace">
            Capture Clk ({input.captureLatencyNs} ns)
          </text>

          {/* Launch FF */}
          <rect x="110" y="45" width="80" height="65" rx="6" fill="#111827" stroke="#38BDF8" strokeWidth="2" />
          <text x="150" y="72" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">Launch FF</text>
          <text x="150" y="90" textAnchor="middle" fill="#94A3B8" fontSize="10">T_cq={input.tClkToQNs}ns</text>

          {/* Data path wire + pulse */}
          <line x1="190" y1="75" x2="290" y2="75" stroke={res.setupPass && res.holdPass ? "#22C55E" : "#EF4444"} strokeWidth="2.5" />
          <rect x="290" y="45" width="160" height="65" rx="20" fill="#111827" stroke="#F59E0B" strokeWidth="2" />
          <text x="370" y="72" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">Comb Logic</text>
          <text x="370" y="90" textAnchor="middle" fill="#F59E0B" fontSize="10">
            {input.tCombMinNs}..{input.tCombMaxNs} ns
          </text>
          <line x1="450" y1="75" x2="540" y2="75" stroke={res.setupPass && res.holdPass ? "#22C55E" : "#EF4444"} strokeWidth="2.5" />

          {/* Moving data packet */}
          <circle
            cx={190 + (pulsePhase / 100) * 350}
            cy={75}
            r={6}
            fill={res.setupPass && res.holdPass ? "#22C55E" : "#EF4444"}
          />

          {/* Capture FF */}
          <rect x="540" y="45" width="90" height="65" rx="6" fill="#111827" stroke="#38BDF8" strokeWidth="2" />
          <text x="585" y="72" textAnchor="middle" fill="#F8FAFC" fontSize="11" fontWeight="bold">Capture FF</text>
          <text x="585" y="90" textAnchor="middle" fill="#94A3B8" fontSize="9">
            Tsu={input.tSetupNs} Th={input.tHoldNs}
          </text>

          {/* Setup/Hold forbidden window indicator */}
          <rect x="650" y="38" width="95" height="80" rx="6" fill="#111827" stroke="#334155" />
          <text x="697" y="56" textAnchor="middle" fill="#F8FAFC" fontSize="10" fontWeight="bold">Capture Window</text>
          <rect x="665" y="68" width="30" height="16" fill="#EF4444" fillOpacity="0.4" stroke="#EF4444" />
          <rect x="695" y="68" width="30" height="16" fill="#F59E0B" fillOpacity="0.4" stroke="#F59E0B" />
          <text x="680" y="98" textAnchor="middle" fill="#EF4444" fontSize="9">Setup</text>
          <text x="710" y="98" textAnchor="middle" fill="#F59E0B" fontSize="9">Hold</text>
        </svg>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls */}
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold">PVT Corner & Timing Controls</h3>
            <div className="flex gap-1">
              {(["TT (1.0V, 25C)", "SS (0.9V, 125C)", "FF (1.1V, -40C)"] as const).map((c) => (
                <button
                  key={c}
                  onClick={() => applyCorner(c)}
                  className={`rounded px-2 py-1 text-[10px] font-semibold cursor-pointer ${
                    pvtCorner === c ? "bg-[#38BDF8] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
                  }`}
                >
                  {c.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <NumInput label="Clock Period T (ns)" val={input.clockPeriodNs} step={0.2} onChange={(v) => setInput({ ...input, clockPeriodNs: v })} />
            <NumInput label="Duty Cycle (%)" val={input.dutyCyclePct} step={5} onChange={(v) => setInput({ ...input, dutyCyclePct: v })} />
            <NumInput label="Launch Latency (ns)" val={input.launchLatencyNs} step={0.05} onChange={(v) => setInput({ ...input, launchLatencyNs: v })} />
            <NumInput label="Capture Latency (ns)" val={input.captureLatencyNs} step={0.05} onChange={(v) => setInput({ ...input, captureLatencyNs: v })} />
            <NumInput label="T_clk_to_q (ns)" val={input.tClkToQNs} step={0.05} onChange={(v) => setInput({ ...input, tClkToQNs: v })} />
            <NumInput label="Comb Max Delay (ns)" val={input.tCombMaxNs} step={0.1} onChange={(v) => setInput({ ...input, tCombMaxNs: v })} />
            <NumInput label="Comb Min Delay (ns)" val={input.tCombMinNs} step={0.05} onChange={(v) => setInput({ ...input, tCombMinNs: v })} />
            <NumInput label="Setup Time T_su (ns)" val={input.tSetupNs} step={0.05} onChange={(v) => setInput({ ...input, tSetupNs: v })} />
            <NumInput label="Hold Time T_h (ns)" val={input.tHoldNs} step={0.05} onChange={(v) => setInput({ ...input, tHoldNs: v })} />
            <NumInput label="Setup Uncert. (ns)" val={input.uncertaintySetupNs} step={0.02} onChange={(v) => setInput({ ...input, uncertaintySetupNs: v })} />
            <NumInput label="Hold Uncert. (ns)" val={input.uncertaintyHoldNs} step={0.02} onChange={(v) => setInput({ ...input, uncertaintyHoldNs: v })} />
            <NumInput label="CPPR Credit (ns)" val={input.cpprCreditNs} step={0.01} onChange={(v) => setInput({ ...input, cpprCreditNs: v })} />
            <NumInput label="OCV Early Derate" val={input.derateEarly} step={0.01} onChange={(v) => setInput({ ...input, derateEarly: v })} />
            <NumInput label="OCV Late Derate" val={input.derateLate} step={0.01} onChange={(v) => setInput({ ...input, derateLate: v })} />
          </div>
        </Card>

        {/* Results & Diagnosis */}
        <div className="lg:col-span-7 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Card className={res.setupPass ? "border-[#22C55E]/40 bg-[#22C55E]/5" : "border-red-500/40 bg-red-500/10"}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Setup Check (Max Path)</span>
                {res.setupPass ? <CheckCircle2 className="h-4 w-4 text-[#22C55E]" /> : <AlertCircle className="h-4 w-4 text-red-400" />}
              </div>
              <div className="mt-2 font-mono-tech text-xl font-bold">{res.setupSlackNs.toFixed(4)} ns</div>
              <div className="mt-1 text-xs text-[var(--text-secondary)]">
                Arrival: {res.setupArrivalTimeNs.toFixed(3)} ns | Required: {res.setupRequiredTimeNs.toFixed(3)} ns
              </div>
            </Card>

            <Card className={res.holdPass ? "border-[#22C55E]/40 bg-[#22C55E]/5" : "border-red-500/40 bg-red-500/10"}>
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Hold Check (Min Path)</span>
                {res.holdPass ? <CheckCircle2 className="h-4 w-4 text-[#22C55E]" /> : <AlertCircle className="h-4 w-4 text-red-400" />}
              </div>
              <div className="mt-2 font-mono-tech text-xl font-bold">{res.holdSlackNs.toFixed(4)} ns</div>
              <div className="mt-1 text-xs text-[var(--text-secondary)]">
                Arrival: {res.holdArrivalTimeNs.toFixed(3)} ns | Required: {res.holdRequiredTimeNs.toFixed(3)} ns
              </div>
            </Card>
          </div>

          <Card className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
              <div className="text-[var(--text-muted)]">Max Frequency</div>
              <div className="font-mono-tech font-bold text-[#38BDF8]">{res.maxFrequencyMHz.toFixed(2)} MHz</div>
            </div>
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
              <div className="text-[var(--text-muted)]">WNS / TNS</div>
              <div className="font-mono-tech font-bold">{res.wnsNs.toFixed(3)} / {res.tnsNs.toFixed(3)} ns</div>
            </div>
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
              <div className="text-[var(--text-muted)]">Recovery / Removal</div>
              <div className="font-mono-tech font-bold">{res.recoverySlackNs.toFixed(2)} / {res.removalSlackNs.toFixed(2)} ns</div>
            </div>
            <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
              <div className="text-[var(--text-muted)]">Min Pulse Slack</div>
              <div className="font-mono-tech font-bold">{res.minPulseWidthSlackNs.toFixed(3)} ns</div>
            </div>
          </Card>

          <Card className="space-y-2 text-xs">
            <div className="font-bold text-[#F59E0B]">Timing Diagnosis & Fix Recommendations</div>
            {res.fixSuggestions.map((s, i) => (
              <p key={i} className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-[var(--text-secondary)]">{s}</p>
            ))}
            <div className="rounded-lg border border-[var(--border-subtle)] p-2.5 text-[11px] text-[var(--text-muted)] flex gap-2">
              <Info className="h-4 w-4 shrink-0 text-[#38BDF8]" />
              <span>{res.educationalNote}</span>
            </div>
          </Card>

          <Card className="space-y-2 text-xs">
            <h3 className="font-bold">OCV, AOCV, POCV, MMMC & CPPR Concepts</h3>
            <MathFormula latex="\text{Setup Slack} = T_{\text{req}} - T_{\text{arr}}, \quad \text{Hold Slack} = T_{\text{arr,min}} - T_{\text{req,min}}" />
            <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
              <li><strong>OCV (On-Chip Variation):</strong> Applies flat early/late derates (e.g. 0.95 / 1.05) across process/voltage/temperature gradients.</li>
              <li><strong>AOCV / POCV:</strong> Depth-based (AOCV) or statistical sigma-based (POCV) variation reduces unrealistic flat OCV pessimism.</li>
              <li><strong>CPPR:</strong> Removes artificial OCV difference along the shared trunk of the clock tree before launch and capture diverge.</li>
              <li><strong>MMMC:</strong> Multi-Mode Multi-Corner simultaneously checks Func/Scan modes across SS/TT/FF PVT corners.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function NumInput({ label, val, step, onChange }: { label: string; val: number; step: number; onChange: (n: number) => void }) {
  return (
    <label className="space-y-1">
      <span className="text-[var(--text-muted)]">{label}</span>
      <input
        type="number"
        step={step}
        value={val}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
      />
    </label>
  );
}
