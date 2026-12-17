"use client";

import React, { useEffect, useState } from "react";
import { Maximize2, Minimize2, Pause, Play, StepForward } from "lucide-react";
import type { ParsedClock } from "@/engines/sdc";
import type { ParsedTimingPath } from "@/engines/def-parser";
import { formatNum } from "@/lib/utils";
import { Badge, Button, Card } from "@/components/ui";

interface SdcVisualizationsProps {
  clocks: ParsedClock[];
  designName: string;
  realOpenStaUsed?: boolean;
  wnsNs?: number | null;
  tnsNs?: number | null;
  timingPaths?: ParsedTimingPath[];
}

export function SdcVisualizations({
  clocks,
  designName,
  realOpenStaUsed,
  wnsNs,
  tnsNs,
  timingPaths = [],
}: SdcVisualizationsProps) {
  const [viewTab, setViewTab] = useState<"network" | "ff-timing" | "timing-paths" | "multi-clock">(
    timingPaths.length > 0 ? "timing-paths" : "ff-timing"
  );
  const [playing, setPlaying] = useState(true);
  const [slowMo, setSlowMo] = useState(false);
  const [phasePct, setPhasePct] = useState(0);
  const [fullScreen, setFullScreen] = useState(false);
  const [highlightBranch, setHighlightBranch] = useState<"launch" | "capture" | "both">("both");

  const primary = clocks[0];
  const periodNs = primary?.periodNs || 10;
  const setupPath = timingPaths.find((p) => p.pathType === "max") ?? timingPaths[0];
  const holdPath = timingPaths.find((p) => p.pathType === "min");

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setPhasePct((p) => (p + 2) % 100);
    }, slowMo ? 105 : 38);
    return () => clearInterval(id);
  }, [playing, slowMo]);

  return (
    <Card className={`space-y-4 ${fullScreen ? "fixed inset-3 z-50 overflow-y-auto shadow-2xl border-[#38BDF8]" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: "timing-paths", label: `Timing Path Visualization${timingPaths.length ? ` (${timingPaths.length})` : ""}` },
              { id: "ff-timing", label: "Flip-Flop Setup & Hold" },
              { id: "network", label: "Clock Network Diagram" },
              { id: "multi-clock", label: `Multi-Clock & Offsets (${clocks.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setViewTab(t.id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                viewTab === t.id
                  ? "bg-[#38BDF8] text-[#0B0F19]"
                  : "bg-[var(--bg-primary)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <Button size="sm" variant={playing ? "secondary" : "primary"} onClick={() => setPlaying((p) => !p)}>
            {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {playing ? "Pause" : "Play"}
          </Button>
          <Button size="sm" variant={slowMo ? "secondary" : "outline"} onClick={() => setSlowMo((s) => !s)}>
            Slow-Mo
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setPlaying(false);
              setPhasePct((p) => (p + 10) % 100);
            }}
          >
            <StepForward className="h-3.5 w-3.5" /> Step
          </Button>
          <Button size="sm" variant="outline" onClick={() => setFullScreen((f) => !f)} title="Toggle Fullscreen">
            {fullScreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>

      {/* Tab 1: Timing Path Visualization (Real OpenSTA or Honest Status) */}
      {viewTab === "timing-paths" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant={realOpenStaUsed ? "green" : "orange"}>
              {realOpenStaUsed
                ? `Actual OpenSTA report_checks (${designName})`
                : "No Real OpenSTA Paths Yet — Click Run Code with Valid Constraints"}
            </Badge>
            {realOpenStaUsed && wnsNs !== null && wnsNs !== undefined && (
              <div className="flex gap-2">
                <Badge variant={wnsNs >= 0 ? "green" : "red"}>WNS: {wnsNs.toFixed(3)} ns</Badge>
                {tnsNs !== null && tnsNs !== undefined && (
                  <Badge variant={tnsNs >= 0 ? "green" : "red"}>TNS: {tnsNs.toFixed(3)} ns</Badge>
                )}
              </div>
            )}
          </div>

          {realOpenStaUsed && timingPaths.length > 0 ? (
            <div className="grid gap-3 md:grid-cols-2">
              {timingPaths.slice(0, 4).map((path, i) => {
                const req = path.requiredNs ?? periodNs;
                const arr = path.arrivalNs ?? 0;
                const denom = Math.max(Math.abs(req), Math.abs(arr), 0.1);
                const arrPct = Math.min(100, Math.max(4, (Math.abs(arr) / denom) * 88));
                return (
                  <div
                    key={`${path.startpoint}-${i}`}
                    className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                      path.met
                        ? "border-[#22C55E]/40 bg-[#22C55E]/5"
                        : "border-red-500/40 bg-red-500/5"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant={path.pathType === "max" ? "purple" : "blue"}>
                        {path.pathType === "max" ? "Setup Check (max)" : "Hold Check (min)"} • {path.pathGroup}
                      </Badge>
                      <Badge variant={path.met ? "green" : "red"}>
                        Slack: {path.slackNs !== null ? `${path.slackNs.toFixed(3)} ns` : "N/A"} ({path.met ? "MET" : "VIOLATED"})
                      </Badge>
                    </div>
                    <div className="font-mono-tech text-[11px] space-y-0.5 text-[var(--text-secondary)]">
                      <div>
                        <span className="text-[var(--text-muted)]">Startpoint:</span> {path.startpoint}
                      </div>
                      <div>
                        <span className="text-[var(--text-muted)]">Endpoint:</span> {path.endpoint}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono-tech text-[11px]">
                        <span>Arrival: {path.arrivalNs !== null ? `${path.arrivalNs.toFixed(3)} ns` : "—"}</span>
                        <span>Required: {path.requiredNs !== null ? `${path.requiredNs.toFixed(3)} ns` : "—"}</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-[#0B0F19] overflow-hidden border border-slate-800">
                        <div
                          className={`h-full rounded-full ${path.met ? "bg-[#22C55E]" : "bg-red-500"}`}
                          style={{ width: `${arrPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-slate-800 bg-[#0B0F19] p-5 text-xs text-slate-300 space-y-1.5">
              <p className="font-semibold text-[#38BDF8]">
                {realOpenStaUsed
                  ? `OpenSTA ran on '${designName}', and no register-to-register paths were reported (design may be combinational or constrained port was virtual/unused).`
                  : "Timing paths are populated strictly from genuine OpenSTA engine reports — never fabricated."}
              </p>
              <p className="text-slate-400">
                Select a sequential design (e.g. <code>counter_4bit</code>, <code>dff_sync</code>, or{" "}
                <code>mini_cpu4</code>) with valid ports and click <strong>Run Code</strong> to inspect real launch-to-capture slack.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Flip-Flop Setup & Hold Diagram */}
      {viewTab === "ff-timing" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant={realOpenStaUsed && setupPath ? "green" : "blue"}>
              {realOpenStaUsed && setupPath
                ? `Annotated with Real OpenSTA Setup/Hold (${designName})`
                : `Educational Illustration using Executed Clock Period (${formatNum(periodNs, 4)} ns)`}
            </Badge>
            {setupPath && setupPath.slackNs !== null && (
              <span className="font-mono-tech text-[#22C55E]">
                Actual Setup Slack = {setupPath.slackNs.toFixed(3)} ns{" "}
                {holdPath?.slackNs !== null && holdPath?.slackNs !== undefined
                  ? `| Hold Slack = ${holdPath.slackNs.toFixed(3)} ns`
                  : ""}
              </span>
            )}
          </div>

          <svg viewBox="0 0 740 195" className="w-full min-w-[540px] h-auto rounded-xl border border-slate-800 bg-[#0B0F19]">
            {/* Launch & Capture edge */}
            <line x1="125" y1="22" x2="125" y2="170" stroke="#8B5CF6" strokeDasharray="4 3" />
            <line x1="590" y1="22" x2="590" y2="170" stroke="#8B5CF6" strokeDasharray="4 3" />
            <text x="125" y="16" textAnchor="middle" fill="#8B5CF6" fontSize="10" fontFamily="monospace">
              Launch: {formatNum(primary?.riseEdgeNs ?? 0, 3)} ns
            </text>
            <text x="590" y="16" textAnchor="middle" fill="#8B5CF6" fontSize="10" fontFamily="monospace">
              Capture: {formatNum((primary?.riseEdgeNs ?? 0) + periodNs, 3)} ns (T = {formatNum(periodNs, 3)} ns)
            </text>

            {/* Clock wave */}
            <path d="M 55 72 H 125 V 36 H 357 V 72 H 590 V 36 H 705" fill="none" stroke="#22C55E" strokeWidth="2.3" />
            <text x="12" y="56" fill="#22C55E" fontSize="10.5" fontWeight="bold" fontFamily="monospace">CLK</text>

            {/* Data arrival envelope */}
            <path d="M 55 138 H 165 L 185 102 H 495 L 515 138 H 705" fill="none" stroke="#38BDF8" strokeWidth="2.3" />
            <text x="12" y="124" fill="#38BDF8" fontSize="10.5" fontWeight="bold" fontFamily="monospace">DATA</text>
            <text x="340" y="122" textAnchor="middle" fill="#BAE6FD" fontSize="9.5" fontFamily="monospace">
              {setupPath?.arrivalNs !== null && setupPath?.arrivalNs !== undefined
                ? `OpenSTA Arrival = ${setupPath.arrivalNs.toFixed(3)} ns`
                : "Stable Data Window (Clk-to-Q + Logic)"}
            </text>

            {/* Setup & Hold windows at capture edge */}
            <rect x="542" y="94" width="48" height="48" fill="#EF4444" fillOpacity="0.22" stroke="#EF4444" />
            <rect x="590" y="94" width="38" height="48" fill="#F59E0B" fillOpacity="0.22" stroke="#F59E0B" />
            <text x="566" y="162" textAnchor="middle" fill="#EF4444" fontSize="9" fontWeight="bold">Setup</text>
            <text x="609" y="162" textAnchor="middle" fill="#F59E0B" fontSize="9" fontWeight="bold">Hold</text>

            {/* Data propagation dot */}
            <circle cx={125 + (phasePct / 100) * 390} cy={102} r={5} fill="#22C55E" />
          </svg>
        </div>
      )}

      {/* Tab 3: Clock Network Diagram (Explicit Educational Diagram) */}
      {viewTab === "network" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <Badge variant="purple">
              Educational Conceptual Diagram — Shows Logical Clock Path (Not a Physical CTS Layout)
            </Badge>
            <div className="flex items-center gap-1">
              {(["both", "launch", "capture"] as const).map((b) => (
                <button
                  key={b}
                  onClick={() => setHighlightBranch(b)}
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                    highlightBranch === b
                      ? "bg-[#8B5CF6] text-white"
                      : "bg-[var(--bg-primary)] text-[var(--text-muted)]"
                  }`}
                >
                  {b === "both" ? "Both Paths" : b === "launch" ? "Launch Path" : "Capture Path"}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox="0 0 720 215" className="w-full min-w-[540px] h-auto rounded-xl border border-slate-800 bg-[#0B0F19]">
            <rect x="20" y="82" width="110" height="48" rx="6" fill="#111827" stroke="#22C55E" strokeWidth="2" />
            <text x="75" y="102" textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontWeight="bold">Clock Port</text>
            <text x="75" y="118" textAnchor="middle" fill="#22C55E" fontSize="9.5" fontFamily="monospace">
              {primary?.name || "clk"} ({formatNum(periodNs, 3)}ns)
            </text>

            {/* Ideal / Conceptual Root Buffer */}
            <line x1="130" y1="106" x2="210" y2="106" stroke="#8B5CF6" strokeWidth="2.5" />
            <polygon points="210,84 210,128 252,106" fill="#8B5CF6" fillOpacity="0.25" stroke="#8B5CF6" strokeWidth="2" />
            <text x="230" y="144" textAnchor="middle" fill="#94A3B8" fontSize="9">Conceptual Buffer Tree</text>

            {/* Launch & Capture Branches */}
            <path
              d="M 252 106 L 340 106 L 340 52 L 450 52"
              fill="none"
              stroke="#22C55E"
              strokeWidth={highlightBranch === "capture" ? 1.5 : 2.8}
              opacity={highlightBranch === "capture" ? 0.35 : 1}
            />
            <path
              d="M 340 106 L 340 158 L 450 158"
              fill="none"
              stroke="#38BDF8"
              strokeWidth={highlightBranch === "launch" ? 1.5 : 2.8}
              opacity={highlightBranch === "launch" ? 0.35 : 1}
            />

            {/* Animated pulse along clock network */}
            {highlightBranch !== "capture" && (
              <circle cx={130 + (phasePct / 100) * 320} cy={phasePct < 55 ? 106 : 52} r={4.5} fill="#22C55E" />
            )}
            {highlightBranch !== "launch" && (
              <circle cx={130 + (phasePct / 100) * 320} cy={phasePct < 55 ? 106 : 158} r={4.5} fill="#38BDF8" />
            )}

            <rect x="450" y="28" width="245" height="50" rx="6" fill="#111827" stroke="#22C55E" strokeWidth="1.8" />
            <text x="572" y="48" textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontWeight="bold">
              {designName} Launch Flip-Flops (CK)
            </text>
            <text x="572" y="65" textAnchor="middle" fill="#22C55E" fontSize="9.5" fontFamily="monospace">
              Launch edge @ {formatNum(primary?.riseEdgeNs ?? 0, 3)} ns
            </text>

            <rect x="450" y="132" width="245" height="50" rx="6" fill="#111827" stroke="#38BDF8" strokeWidth="1.8" />
            <text x="572" y="152" textAnchor="middle" fill="#F8FAFC" fontSize="10.5" fontWeight="bold">
              {designName} Capture Flip-Flops (CK)
            </text>
            <text x="572" y="169" textAnchor="middle" fill="#38BDF8" fontSize="9.5" fontFamily="monospace">
              Capture edge @ {formatNum((primary?.riseEdgeNs ?? 0) + periodNs, 3)} ns
            </text>
          </svg>
        </div>
      )}

      {/* Tab 4: Multi-Clock & Offsets */}
      {viewTab === "multi-clock" && (
        <div className="space-y-2.5 text-xs">
          <div className="text-[var(--text-secondary)]">
            Active effective clocks extracted after OpenSTA replacement &amp; <code className="text-[#38BDF8]">-add</code> rules:
          </div>
          {clocks.length === 0 ? (
            <div className="rounded-xl bg-[#0B0F19] p-4 text-slate-400">No active clocks defined.</div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {clocks.map((c, idx) => (
                <div key={`${c.name}-${idx}`} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-tech font-bold text-[#22C55E]">{c.name}</span>
                    <Badge variant={c.hasAddFlag ? "purple" : c.isGenerated ? "blue" : "green"}>
                      {c.isGenerated ? "Generated" : c.hasAddFlag ? "-add Multi-Clock" : `Line ${c.line}`}
                    </Badge>
                  </div>
                  <div className="font-mono-tech text-[11px] space-y-0.5 text-[var(--text-secondary)]">
                    <div>Period: <strong>{formatNum(c.periodNs, 4)} ns</strong> ({formatNum(c.frequencyMHz, 4)} MHz)</div>
                    <div>Waveform: {`{${formatNum(c.riseEdgeNs, 4)} ${formatNum(c.fallEdgeNs, 4)}}`} ({formatNum(c.dutyCyclePct, 2)}%)</div>
                    <div>Target: <code className="text-[#38BDF8]">{c.target}</code></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
