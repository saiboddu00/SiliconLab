"use client";

import React, { useMemo, useState } from "react";
import {
  calcAdcDacSnrDb,
  calcCurrentDivider,
  calcLCResonanceAndImpedance,
  calcLedResistor,
  calcOhmsLaw,
  calcPowerEnergy,
  calcRCRLFilter,
  calcSeriesParallelCapacitors,
  calcSeriesParallelResistors,
  calcVoltageDivider,
} from "@/engines/electronics";
import { Badge, Card, MathFormula, SectionHeader } from "@/components/ui";

type ElecTab =
  | "ohms"
  | "power"
  | "series-parallel"
  | "dividers"
  | "rc-rl"
  | "rlc-resonance"
  | "led"
  | "adc-db";

export default function ElectronicsCalculatorsPage() {
  const [tab, setTab] = useState<ElecTab>("ohms");

  // Ohm's Law
  const [solveFor, setSolveFor] = useState<"V" | "I" | "R">("I");
  const [ohmV, setOhmV] = useState(5);
  const [ohmI, setOhmI] = useState(0.005);
  const [ohmR, setOhmR] = useState(1000);

  // Power & Energy
  const [pwrV, setPwrV] = useState(3.3);
  const [pwrI, setPwrI] = useState(0.15);
  const [pwrT, setPwrT] = useState(60);

  // Series/Parallel R & C
  const [spKind, setSpKind] = useState<"resistor" | "capacitor">("resistor");
  const [spTopo, setSpTopo] = useState<"series" | "parallel">("parallel");
  const [spList, setSpList] = useState("1000, 1000, 2000");

  // Dividers
  const [divKind, setDivKind] = useState<"voltage" | "current">("voltage");
  const [divIn, setDivIn] = useState(5);
  const [divR1, setDivR1] = useState(1000);
  const [divR2, setDivR2] = useState(1000);

  // RC / RL Filters
  const [rcMode, setRcMode] = useState<"rc" | "rl">("rc");
  const [rcR, setRcR] = useState(1000);
  const [rcReactive, setRcReactive] = useState(1e-9); // 1 nF or 1 mH

  // RLC Resonance
  const [rlcF, setRlcF] = useState(1e6);
  const [rlcL, setRlcL] = useState(10e-6);
  const [rlcC, setRlcC] = useState(2.5e-9);
  const [rlcR, setRlcR] = useState(50);

  // LED
  const [ledVs, setLedVs] = useState(5);
  const [ledVf, setLedVf] = useState(2.0);
  const [ledMa, setLedMa] = useState(15);

  // ADC / DAC / dB
  const [adcBits, setAdcBits] = useState(12);
  const [adcVref, setAdcVref] = useState(3.3);
  const [adcCode, setAdcCode] = useState(2048);
  const [dbRatio, setDbRatio] = useState(100);

  const activeResult = useMemo(() => {
    switch (tab) {
      case "ohms":
        return calcOhmsLaw(solveFor, ohmV, ohmI, ohmR);
      case "power":
        return calcPowerEnergy(pwrV, pwrI, pwrT);
      case "series-parallel": {
        const nums = spList.split(",").map((s) => Number(s.trim())).filter((n) => !isNaN(n));
        return spKind === "resistor"
          ? calcSeriesParallelResistors(nums, spTopo)
          : calcSeriesParallelCapacitors(nums, spTopo);
      }
      case "dividers":
        return divKind === "voltage"
          ? calcVoltageDivider(divIn, divR1, divR2)
          : calcCurrentDivider(divIn, divR1, divR2);
      case "rc-rl":
        return calcRCRLFilter(rcMode, rcR, rcReactive);
      case "rlc-resonance":
        return calcLCResonanceAndImpedance(rlcF, rlcL, rlcC, rlcR);
      case "led":
        return calcLedResistor(ledVs, ledVf, ledMa);
      case "adc-db":
        return calcAdcDacSnrDb(adcBits, adcVref, adcCode, dbRatio);
    }
  }, [tab, solveFor, ohmV, ohmI, ohmR, pwrV, pwrI, pwrT, spKind, spTopo, spList, divKind, divIn, divR1, divR2, rcMode, rcR, rcReactive, rlcF, rlcL, rlcC, rlcR, ledVs, ledVf, ledMa, adcBits, adcVref, adcCode, dbRatio]);

  const tabs: { id: ElecTab; label: string }[] = [
    { id: "ohms", label: "Ohm's Law" },
    { id: "power", label: "Power & Energy" },
    { id: "series-parallel", label: "Series/Parallel R & C" },
    { id: "dividers", label: "V & I Dividers" },
    { id: "rc-rl", label: "RC/RL Time & Filters" },
    { id: "rlc-resonance", label: "RLC Impedance & f0" },
    { id: "led", label: "LED Resistor" },
    { id: "adc-db", label: "ADC/DAC/SNR/dB" },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        badge="Electronics Toolkit"
        title="General Electronics Calculators"
        subtitle="Interactive circuit diagrams, step-by-step calculations, and real physical interpretations."
      />

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
              tab === t.id
                ? "border-[#22C55E] bg-[#22C55E]/15 text-[#22C55E]"
                : "border-[var(--border-subtle)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          {tab === "ohms" && (
            <>
              <div className="text-xs font-semibold text-[#38BDF8]">Solve for:</div>
              <div className="flex gap-2">
                {(["I", "V", "R"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSolveFor(s)}
                    className={`flex-1 rounded-lg py-1.5 text-xs font-semibold cursor-pointer ${
                      solveFor === s ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
                    }`}
                  >
                    {s === "I" ? "Current (I)" : s === "V" ? "Voltage (V)" : "Resistance (R)"}
                  </button>
                ))}
              </div>
              {solveFor !== "V" && (
                <Field label="Voltage (V)" val={ohmV} setVal={setOhmV} />
              )}
              {solveFor !== "I" && (
                <Field label="Current (A)" val={ohmI} setVal={setOhmI} step={0.001} />
              )}
              {solveFor !== "R" && (
                <Field label="Resistance (Ω)" val={ohmR} setVal={setOhmR} />
              )}
            </>
          )}

          {tab === "power" && (
            <>
              <Field label="Voltage (V)" val={pwrV} setVal={setPwrV} step={0.1} />
              <Field label="Current (A)" val={pwrI} setVal={setPwrI} step={0.01} />
              <Field label="Time Duration (s)" val={pwrT} setVal={setPwrT} />
            </>
          )}

          {tab === "series-parallel" && (
            <>
              <div className="flex gap-2 text-xs">
                <button onClick={() => setSpKind("resistor")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${spKind === "resistor" ? "bg-[#38BDF8] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Resistors (Ω)</button>
                <button onClick={() => setSpKind("capacitor")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${spKind === "capacitor" ? "bg-[#38BDF8] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Capacitors (F)</button>
              </div>
              <div className="flex gap-2 text-xs">
                <button onClick={() => setSpTopo("series")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${spTopo === "series" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Series</button>
                <button onClick={() => setSpTopo("parallel")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${spTopo === "parallel" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Parallel</button>
              </div>
              <label className="block space-y-1 text-xs">
                <span>Comma-separated values ({spKind === "resistor" ? "Ω" : "F, e.g. 1e-12"})</span>
                <input
                  value={spList}
                  onChange={(e) => setSpList(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono-tech"
                />
              </label>
            </>
          )}

          {tab === "dividers" && (
            <>
              <div className="flex gap-2 text-xs">
                <button onClick={() => setDivKind("voltage")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${divKind === "voltage" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Voltage Divider</button>
                <button onClick={() => setDivKind("current")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${divKind === "current" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>Current Divider</button>
              </div>
              <Field label={divKind === "voltage" ? "Input Voltage Vin (V)" : "Total Current Iin (A)"} val={divIn} setVal={setDivIn} step={0.1} />
              <Field label="R1 (Ω)" val={divR1} setVal={setDivR1} />
              <Field label="R2 (Ω)" val={divR2} setVal={setDivR2} />
            </>
          )}

          {tab === "rc-rl" && (
            <>
              <div className="flex gap-2 text-xs">
                <button onClick={() => setRcMode("rc")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${rcMode === "rc" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>RC Filter / Delay</button>
                <button onClick={() => setRcMode("rl")} className={`flex-1 rounded-lg py-1.5 cursor-pointer ${rcMode === "rl" ? "bg-[#22C55E] text-[#0B0F19] font-semibold" : "bg-[var(--bg-primary)]"}`}>RL Filter</button>
              </div>
              <Field label="Resistance R (Ω)" val={rcR} setVal={setRcR} />
              <Field label={rcMode === "rc" ? "Capacitance C (Farads, e.g. 1e-9)" : "Inductance L (Henries, e.g. 1e-3)"} val={rcReactive} setVal={setRcReactive} step={1e-12} />
            </>
          )}

          {tab === "rlc-resonance" && (
            <>
              <Field label="Frequency (Hz)" val={rlcF} setVal={setRlcF} />
              <Field label="Inductance L (H)" val={rlcL} setVal={setRlcL} step={1e-6} />
              <Field label="Capacitance C (F)" val={rlcC} setVal={setRlcC} step={1e-12} />
              <Field label="Series Resistance R (Ω)" val={rlcR} setVal={setRlcR} />
            </>
          )}

          {tab === "led" && (
            <>
              <Field label="Supply Voltage Vs (V)" val={ledVs} setVal={setLedVs} step={0.1} />
              <Field label="LED Forward Voltage Vf (V)" val={ledVf} setVal={setLedVf} step={0.1} />
              <Field label="Desired LED Current (mA)" val={ledMa} setVal={setLedMa} />
            </>
          )}

          {tab === "adc-db" && (
            <>
              <Field label="ADC/DAC Resolution (bits)" val={adcBits} setVal={setAdcBits} />
              <Field label="Reference Voltage Vref (V)" val={adcVref} setVal={setAdcVref} step={0.1} />
              <Field label="Digital Input Code (DAC)" val={adcCode} setVal={setAdcCode} />
              <Field label="Linear Gain / Ratio (for dB)" val={dbRatio} setVal={setDbRatio} />
            </>
          )}
        </Card>

        <div className="lg:col-span-7 space-y-4">
          <Card className={activeResult.valid ? "border-[#22C55E]/35 bg-[#22C55E]/5" : "border-red-500/40 bg-red-500/5"}>
            {activeResult.valid ? (
              <div className="space-y-3">
                <Badge variant="green">{activeResult.primaryLabel}</Badge>
                <div className="text-2xl font-bold font-mono-tech">
                  {Number(activeResult.primaryValue.toPrecision(5))} {activeResult.primaryUnit}
                </div>
                <p className="text-xs text-[var(--text-secondary)]">{activeResult.meaning}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {activeResult.secondaryMetrics.map((m) => (
                    <div key={m.label} className="rounded-lg bg-[var(--bg-primary)] p-2.5 text-xs">
                      <div className="text-[var(--text-muted)]">{m.label}</div>
                      <div className="font-mono-tech font-semibold mt-0.5">{m.value}</div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-sm text-red-400">{activeResult.error}</div>
            )}
          </Card>

          <Card>
            <h3 className="text-sm font-bold mb-2">Interactive Circuit Diagram & Formula</h3>
            <svg viewBox="0 0 380 120" className="w-full h-28 rounded-xl bg-[#0B0F19] border border-slate-800 mb-3">
              <line x1="40" y1="60" x2="110" y2="60" stroke="#38BDF8" strokeWidth="2.5" />
              <circle cx="40" cy="60" r="14" fill="#111827" stroke="#22C55E" strokeWidth="2" />
              <text x="35" y="64" fill="#22C55E" fontSize="11" fontWeight="bold">V</text>
              <rect x="110" y="45" width="70" height="30" rx="4" fill="#111827" stroke="#F59E0B" strokeWidth="2" />
              <text x="128" y="64" fill="#F8FAFC" fontSize="11" fontFamily="monospace">Z / R</text>
              <line x1="180" y1="60" x2="260" y2="60" stroke="#38BDF8" strokeWidth="2.5" />
              <rect x="260" y="45" width="70" height="30" rx="4" fill="#111827" stroke="#8B5CF6" strokeWidth="2" />
              <text x="275" y="64" fill="#F8FAFC" fontSize="11" fontFamily="monospace">Load</text>
              <line x1="330" y1="60" x2="355" y2="60" stroke="#64748B" strokeWidth="2" />
              <line x1="355" y1="60" x2="355" y2="100" stroke="#64748B" strokeWidth="2" />
              <line x1="40" y1="74" x2="40" y2="100" stroke="#64748B" strokeWidth="2" />
              <line x1="40" y1="100" x2="355" y2="100" stroke="#64748B" strokeWidth="2" />
            </svg>
            <MathFormula latex={tab === "rc-rl" ? "\\tau = R \\cdot C, \\quad f_c = \\frac{1}{2\\pi R C}" : tab === "dividers" ? "V_{\\text{out}} = V_{\\text{in}} \\frac{R_2}{R_1+R_2}" : "V = I \\cdot R, \\quad P = V \\cdot I"} />
            {activeResult.steps.length > 0 && (
              <ol className="mt-3 space-y-1.5 font-mono-tech text-xs text-[var(--text-secondary)]">
                {activeResult.steps.map((s, i) => (
                  <li key={i} className="rounded-lg bg-[var(--bg-primary)] p-2">{s}</li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

function Field({ label, val, setVal, step = 1 }: { label: string; val: number; setVal: (n: number) => void; step?: number }) {
  return (
    <label className="block space-y-1 text-xs">
      <span>{label}</span>
      <input
        type="number"
        step={step}
        value={val}
        onChange={(e) => setVal(Number(e.target.value))}
        className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 text-sm font-mono-tech"
      />
    </label>
  );
}
