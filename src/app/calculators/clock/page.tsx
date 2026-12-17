"use client";

import React, { useMemo, useState } from "react";
import { analyzeClock, type ClockAnalysisInput, type FrequencyUnit, type TimeUnit } from "@/engines/clock";
import { UniversalCalculatorShell } from "@/components/calculator/UniversalCalculatorShell";
import { DigitalOscilloscope } from "@/components/oscilloscope/DigitalOscilloscope";
import { Badge, SectionHeader } from "@/components/ui";
import { useAppStore } from "@/store/useAppStore";

const DEFAULT_INPUT: ClockAnalysisInput = {
  mode: "freq-to-period",
  frequencyValue: 500,
  frequencyUnit: "MHz",
  periodValue: 2,
  periodUnit: "ns",
  dutyCyclePct: 50,
  dividerRatio: 2,
  multiplierRatio: 2,
  phaseDegrees: 90,
  launchLatencyNs: 0.4,
  captureLatencyNs: 0.55,
  jitterNs: 0.05,
  uncertaintyNs: 0.15,
  riseTimeNs: 0.08,
  fallTimeNs: 0.08,
  clockName: "clk",
  portName: "clk",
  windowDurationNs: 100,
};

export default function ClockLabPage() {
  const { settings } = useAppStore();
  const [input, setInput] = useState<ClockAnalysisInput>(DEFAULT_INPUT);
  const [history, setHistory] = useState<ClockAnalysisInput[]>([]);
  const [redoStack, setRedoStack] = useState<ClockAnalysisInput[]>([]);

  const updateInput = (patch: Partial<ClockAnalysisInput>) => {
    setHistory((h) => [...h.slice(-19), input]);
    setRedoStack([]);
    setInput((prev) => ({ ...prev, ...patch }));
  };

  const result = useMemo(() => analyzeClock(input), [input]);
  const prec = settings.decimalPrecision;

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="Clock & Frequency Laboratory"
        title="Clock, Period, Duty Cycle & Digital Oscilloscope"
        subtitle="Understand frequency, period, duty cycle, jitter, skew, dividers, and auto-generated SDC create_clock constraints."
      />

      <UniversalCalculatorShell
        toolId="clock-frequency"
        title="Clock & Frequency Laboratory"
        category="Clock & Timing"
        conceptIntro="A clock is a repeating square wave acting as the heartbeat of a chip. On every rising edge, millions of flip-flops capture new data simultaneously."
        whyRequired="Chip designers target frequencies in MHz/GHz, while EDA timing tools and SDC constraints require exact nanosecond (ns) periods and edge waveforms."
        whereUsed="PLL configuration, SDC `create_clock`, Static Timing Analysis, and FPGA/ASIC clock dividers."
        formulaLatex="T = \\frac{1}{f}, \\quad T_{\\text{high}} = T \\cdot \\frac{D}{100}, \\quad \\text{Skew} = L_{\\text{cap}} - L_{\\text{launch}}"
        formulaSymbols={[
          { symbol: "T", meaning: "Clock period (duration of 1 complete cycle)" },
          { symbol: "f", meaning: "Clock frequency (cycles per second in Hz)" },
          { symbol: "D", meaning: "Duty cycle percentage (% time spent HIGH)" },
          { symbol: "L_cap, L_launch", meaning: "Capture and Launch clock network latencies" },
        ]}
        stepByStep={result.valid ? result.stepByStep : [result.error || "Invalid input"]}
        resultSummary={
          result.valid
            ? `${result.frequencyMHz.toFixed(prec)} MHz ⇄ T = ${result.periodNs.toFixed(prec)} ns (${result.periodPs.toFixed(1)} ps) | HIGH ${result.highTimeNs.toFixed(prec)} ns / LOW ${result.lowTimeNs.toFixed(prec)} ns`
            : `Error: ${result.error}`
        }
        resultExplanation={
          result.valid
            ? result.beginnerStory.join(" ")
            : result.error || "Enter positive frequency/period values."
        }
        practicalApplication="Enter 500 MHz to verify T = 2 ns (1 ns HIGH, 1 ns LOW) and immediately inspect the generated `create_clock -name clk -period 2 [get_ports clk]` command."
        commonMistakes={[
          "Confusing 1 ns = 1000 ps when reading Liberty cell timing tables.",
          "Forgetting `-waveform {0 T_high}` when duty cycle is not 50%.",
          "Assuming `create_clock` builds physical oscillator hardware (it only constrains timing!).",
        ]}
        interviewQuestions={[
          { q: "What is the period of 500 MHz and 1 GHz?", a: "500 MHz = 2 ns; 1 GHz = 1 ns." },
          { q: "How does clock jitter differ from clock skew?", a: "Jitter is temporal edge variation across cycles; skew is spatial arrival difference between two flip-flops." },
        ]}
        practiceProblems={[
          { prompt: "Calculate period and HIGH time for a 100 MHz clock at 40% duty cycle.", answer: "T = 10 ns; HIGH = 4 ns, LOW = 6 ns." },
          { prompt: "If a 500 MHz clock goes through a divide-by-4 circuit, what is the output period?", answer: "125 MHz → 8 ns." },
        ]}
        assumptions={[
          "Ideal square wave baseline; rise/fall transitions and jitter are modeled separately for educational clarity.",
        ]}
        relatedLinks={[
          { label: "SDC Constraint Studio", href: "/labs/sdc" },
          { label: "STA Timing Lab", href: "/labs/sta" },
          { label: "Unit Converter", href: "/calculators/math-units" },
        ]}
        formulaReferences={["IEEE 1800 / Synopsys SDC Specification", "OpenSTA User Manual"]}
        inputSnapshot={input as unknown as Record<string, unknown>}
        onReset={() => updateInput(DEFAULT_INPUT)}
        onClear={() => updateInput({ ...DEFAULT_INPUT, frequencyValue: 0, periodValue: 0 })}
        onUndo={() => {
          if (history.length === 0) return;
          const prev = history[history.length - 1];
          setRedoStack((r) => [input, ...r]);
          setHistory((h) => h.slice(0, -1));
          setInput(prev);
        }}
        onRedo={() => {
          if (redoStack.length === 0) return;
          const next = redoStack[0];
          setHistory((h) => [...h, input]);
          setRedoStack((r) => r.slice(1));
          setInput(next);
        }}
        canUndo={history.length > 0}
        canRedo={redoStack.length > 0}
        visualization={
          result.valid ? (
            <div className="space-y-5">
              <DigitalOscilloscope
                periodNs={result.periodNs}
                dutyCyclePct={result.dutyCyclePct}
                dividedPeriodNs={result.dividedPeriodNs}
                multipliedPeriodNs={result.multipliedPeriodNs}
                phaseDelayNs={result.phaseDelayNs}
                skewNs={result.clockSkewNs}
              />

              {/* Auto-generated SDC Command & Word-by-Word Breakdown */}
              <div className="rounded-xl border border-[#38BDF8]/30 bg-[var(--bg-primary)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant="blue">Auto-Generated SDC Constraint</Badge>
                  <span className="text-[11px] text-[var(--text-muted)]">Reminder: Constraint only, not physical clock hardware</span>
                </div>
                <pre className="overflow-x-auto rounded-lg bg-[#0B0F19] p-3 font-mono-tech text-xs text-[#22C55E]">
                  {result.sdcCommand}
                </pre>
                <div className="grid gap-2 sm:grid-cols-2">
                  {result.sdcWordByWord.map((w) => (
                    <div key={w.token} className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-2.5 text-xs">
                      <code className="font-mono-tech text-[#38BDF8]">{w.token}</code>
                      <p className="mt-1 text-[var(--text-muted)]">{w.meaning}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Extended Clock Metrics Grid */}
              <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Divided (÷{input.dividerRatio})</div>
                  <div className="font-mono-tech font-bold">{result.dividedFreqMHz.toFixed(3)} MHz ({result.dividedPeriodNs.toFixed(3)} ns)</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Multiplied (×{input.multiplierRatio})</div>
                  <div className="font-mono-tech font-bold">{result.multipliedFreqMHz.toFixed(3)} MHz ({result.multipliedPeriodNs.toFixed(3)} ns)</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Phase ({input.phaseDegrees}°)</div>
                  <div className="font-mono-tech font-bold">{result.phaseDelayNs.toFixed(3)} ns shift</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Clock Skew</div>
                  <div className="font-mono-tech font-bold">{result.clockSkewNs.toFixed(3)} ns</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Effective Period (w/ Jitter)</div>
                  <div className="font-mono-tech font-bold">{result.effectivePeriodWithJitterNs.toFixed(3)} ns</div>
                </div>
                <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                  <div className="text-[var(--text-muted)]">Cycles in {input.windowDurationNs} ns</div>
                  <div className="font-mono-tech font-bold">{result.cyclesInWindow.toFixed(2)} cycles</div>
                </div>
              </div>
            </div>
          ) : null
        }
      >
        {/* Presets */}
        <div>
          <div className="text-xs font-semibold text-[var(--text-muted)] mb-2">Quick Presets</div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { label: "50 MHz", freq: 50, unit: "MHz" as FrequencyUnit },
              { label: "100 MHz", freq: 100, unit: "MHz" as FrequencyUnit },
              { label: "500 MHz", freq: 500, unit: "MHz" as FrequencyUnit },
              { label: "1 GHz", freq: 1, unit: "GHz" as FrequencyUnit },
              { label: "2.4 GHz", freq: 2.4, unit: "GHz" as FrequencyUnit },
            ].map((p) => (
              <button
                key={p.label}
                onClick={() => updateInput({ mode: "freq-to-period", frequencyValue: p.freq, frequencyUnit: p.unit })}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1 text-xs hover:border-[#22C55E] cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Mode Selector */}
        <div className="flex rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-1 text-xs">
          <button
            onClick={() => updateInput({ mode: "freq-to-period" })}
            className={`flex-1 rounded-md py-1.5 font-medium cursor-pointer ${
              input.mode === "freq-to-period" ? "bg-[#22C55E] text-[#0B0F19]" : ""
            }`}
          >
            Frequency → Period
          </button>
          <button
            onClick={() => updateInput({ mode: "period-to-freq" })}
            className={`flex-1 rounded-md py-1.5 font-medium cursor-pointer ${
              input.mode === "period-to-freq" ? "bg-[#38BDF8] text-[#0B0F19]" : ""
            }`}
          >
            Period → Frequency
          </button>
        </div>

        {input.mode === "freq-to-period" ? (
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Frequency (How many cycles per second)</label>
            <div className="flex gap-2">
              <input
                type="number"
                value={input.frequencyValue}
                onChange={(e) => updateInput({ frequencyValue: Number(e.target.value) })}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-sm font-mono-tech"
              />
              <select
                value={input.frequencyUnit}
                onChange={(e) => updateInput({ frequencyUnit: e.target.value as FrequencyUnit })}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-sm"
              >
                {(["Hz", "kHz", "MHz", "GHz", "THz"] as FrequencyUnit[]).map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
            <input
              type="range"
              min={1}
              max={2000}
              value={Math.min(2000, Math.max(1, input.frequencyValue))}
              onChange={(e) => updateInput({ frequencyValue: Number(e.target.value) })}
              className="w-full accent-[#22C55E]"
            />
          </div>
        ) : (
          <div className="space-y-1.5">
            <label className="text-xs font-medium">Clock Period (Duration of 1 cycle)</label>
            <div className="flex gap-2">
              <input
                type="number"
                value={input.periodValue}
                onChange={(e) => updateInput({ periodValue: Number(e.target.value) })}
                className="flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-sm font-mono-tech"
              />
              <select
                value={input.periodUnit}
                onChange={(e) => updateInput({ periodUnit: e.target.value as TimeUnit })}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 text-sm"
              >
                {(["fs", "ps", "ns", "us", "ms", "s"] as TimeUnit[]).map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex justify-between text-xs">
            <span>Duty Cycle (% HIGH)</span>
            <span className="font-mono-tech text-[#22C55E]">{input.dutyCyclePct}%</span>
          </div>
          <input
            type="range"
            min={5}
            max={95}
            value={input.dutyCyclePct}
            onChange={(e) => updateInput({ dutyCyclePct: Number(e.target.value) })}
            className="w-full accent-[#22C55E]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span>Divider (÷N)</span>
            <input
              type="number"
              min={1}
              value={input.dividerRatio}
              onChange={(e) => updateInput({ dividerRatio: Number(e.target.value) || 1 })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>PLL Multiplier (×M)</span>
            <input
              type="number"
              min={1}
              value={input.multiplierRatio}
              onChange={(e) => updateInput({ multiplierRatio: Number(e.target.value) || 1 })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Launch Latency (ns)</span>
            <input
              type="number"
              step={0.05}
              value={input.launchLatencyNs}
              onChange={(e) => updateInput({ launchLatencyNs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Capture Latency (ns)</span>
            <input
              type="number"
              step={0.05}
              value={input.captureLatencyNs}
              onChange={(e) => updateInput({ captureLatencyNs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Jitter (ns)</span>
            <input
              type="number"
              step={0.01}
              value={input.jitterNs}
              onChange={(e) => updateInput({ jitterNs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Phase Difference (°)</span>
            <input
              type="number"
              value={input.phaseDegrees}
              onChange={(e) => updateInput({ phaseDegrees: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Rise / Fall (ns)</span>
            <input
              type="number"
              step={0.01}
              value={input.riseTimeNs}
              onChange={(e) => updateInput({ riseTimeNs: Number(e.target.value), fallTimeNs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>Cycle Window (ns)</span>
            <input
              type="number"
              min={1}
              value={input.windowDurationNs}
              onChange={(e) => updateInput({ windowDurationNs: Number(e.target.value) })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>SDC Clock Name</span>
            <input
              value={input.clockName}
              onChange={(e) => updateInput({ clockName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
          <label className="space-y-1">
            <span>SDC Port Name</span>
            <input
              value={input.portName}
              onChange={(e) => updateInput({ portName: e.target.value })}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech"
            />
          </label>
        </div>
      </UniversalCalculatorShell>
    </div>
  );
}
