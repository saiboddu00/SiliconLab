"use client";

import React, { useMemo, useState } from "react";
import { analyzeCmos, type CmosInput } from "@/engines/cmos";
import { Badge, Card, MathFormula, SectionHeader } from "@/components/ui";

const DEFAULT_CMOS: CmosInput = {
  vddV: 1.0,
  vthNmosV: 0.35,
  vthPmosAbsV: 0.38,
  vgsV: 1.0,
  vdsV: 0.8,
  kPrimeUaPerV2: 200,
  widthOverLength: 4,
  cLoadFf: 50,
  rOnOhm: 1200,
  freqMHz: 1000,
  alphaActivity: 0.2,
  iLeakageNa: 25,
  iShortCircuitMa: 0.4,
};

export default function CmosLabPage() {
  const [input, setInput] = useState<CmosInput>(DEFAULT_CMOS);
  const [inverterIn, setInverterIn] = useState<0 | 1>(0);
  const [materialTab, setMaterialTab] = useState<"Conductor" | "Insulator" | "Intrinsic" | "N-Type" | "P-Type" | "PN Diode">("N-Type");

  const res = useMemo(() => analyzeCmos(input), [input]);

  const MAT_INFO: Record<typeof materialTab, string> = {
    Conductor: "Metals like copper have a sea of free valence electrons, letting current flow easily with very low resistance.",
    Insulator: "Silicon dioxide (SiO₂) locks electrons tightly in covalent bonds, blocking current (used as MOSFET gate oxide).",
    Intrinsic: "Pure crystalline silicon has 4 valence electrons per atom; very few thermally generated electron-hole pairs at room temperature.",
    "N-Type": "Doped with Group-V Phosphorus/Arsenic (5 valence electrons), donating extra free negative electrons.",
    "P-Type": "Doped with Group-III Boron (3 valence electrons), creating positively charged 'holes' that accept electrons.",
    "PN Diode": "Joining P and N silicon forms a depletion barrier (~0.7 V). Forward bias shrinks it and conducts; reverse bias blocks current.",
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Semiconductor & CMOS Laboratory"
        title="Atoms, Diodes, MOSFETs, CMOS Inverter & Power/Delay Lab"
        subtitle="Explore silicon physics from doping to transistor regions, CMOS switching animations, power equations, and Elmore RC delay."
      />

      {/* Silicon Material & PN Junction Explorer */}
      <Card className="space-y-3">
        <h2 className="text-base font-bold">1. Silicon Physics: Conductors, Semiconductors, Doping & PN Diodes</h2>
        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(MAT_INFO) as (typeof materialTab)[]).map((m) => (
            <button
              key={m}
              onClick={() => setMaterialTab(m)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer ${
                materialTab === m ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
        <p className="rounded-xl bg-[var(--bg-primary)] p-3.5 text-xs text-[var(--text-secondary)]">
          <strong className="text-[#38BDF8]">{materialTab}:</strong> {MAT_INFO[materialTab]}
        </p>
      </Card>

      {/* Interactive CMOS Inverter & MOSFET Model */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">2. Interactive CMOS Inverter</h2>
            <button
              onClick={() => setInverterIn((v) => (v === 0 ? 1 : 0))}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                inverterIn === 1 ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[#38BDF8] text-[#0B0F19]"
              }`}
            >
              Input A = {inverterIn} (Click to Toggle)
            </button>
          </div>

          <svg viewBox="0 0 260 220" className="w-full h-56 rounded-xl bg-[#0B0F19] border border-slate-800">
            {/* VDD rail */}
            <line x1="60" y1="20" x2="200" y2="20" stroke="#22C55E" strokeWidth="3" />
            <text x="130" y="14" textAnchor="middle" fill="#22C55E" fontSize="10">VDD ({input.vddV} V)</text>

            {/* PMOS */}
            <line x1="130" y1="20" x2="130" y2="55" stroke="#22C55E" strokeWidth="2" />
            <rect x="100" y="55" width="60" height="40" rx="6" fill={inverterIn === 0 ? "#22C55E" : "#111827"} fillOpacity={inverterIn === 0 ? 0.25 : 1} stroke={inverterIn === 0 ? "#22C55E" : "#475569"} strokeWidth="2" />
            <text x="130" y="78" textAnchor="middle" fill="#F8FAFC" fontSize="10">PMOS {inverterIn === 0 ? "ON" : "OFF"}</text>

            {/* Output node */}
            <line x1="130" y1="95" x2="130" y2="125" stroke={inverterIn === 0 ? "#22C55E" : "#38BDF8"} strokeWidth="2.5" />
            <line x1="130" y1="110" x2="225" y2="110" stroke={inverterIn === 0 ? "#22C55E" : "#38BDF8"} strokeWidth="2.5" />
            <text x="175" y="103" fill="#F8FAFC" fontSize="11" fontFamily="monospace">Y = {inverterIn === 0 ? 1 : 0}</text>

            {/* NMOS */}
            <rect x="100" y="125" width="60" height="40" rx="6" fill={inverterIn === 1 ? "#38BDF8" : "#111827"} fillOpacity={inverterIn === 1 ? 0.25 : 1} stroke={inverterIn === 1 ? "#38BDF8" : "#475569"} strokeWidth="2" />
            <text x="130" y="148" textAnchor="middle" fill="#F8FAFC" fontSize="10">NMOS {inverterIn === 1 ? "ON" : "OFF"}</text>

            {/* GND */}
            <line x1="130" y1="165" x2="130" y2="195" stroke="#38BDF8" strokeWidth="2" />
            <line x1="100" y1="195" x2="160" y2="195" stroke="#64748B" strokeWidth="3" />
            <text x="130" y="210" textAnchor="middle" fill="#94A3B8" fontSize="10">GND (0 V)</text>

            {/* Gate input */}
            <line x1="30" y1="110" x2="85" y2="110" stroke="#F59E0B" strokeWidth="2" />
            <line x1="85" y1="75" x2="85" y2="145" stroke="#F59E0B" strokeWidth="2" />
            <line x1="85" y1="75" x2="100" y2="75" stroke="#F59E0B" strokeWidth="2" />
            <line x1="85" y1="145" x2="100" y2="145" stroke="#F59E0B" strokeWidth="2" />
            <text x="18" y="105" fill="#F59E0B" fontSize="11">A={inverterIn}</text>
          </svg>

          <p className="text-xs text-[var(--text-muted)]">
            {inverterIn === 0
              ? "When A=0: PMOS turns ON (pulling Y up to VDD=1) while NMOS is OFF."
              : "When A=1: NMOS turns ON (pulling Y down to GND=0) while PMOS is OFF."}
          </p>
        </Card>

        {/* Adjustable Transistor, Power & Delay Model */}
        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold">3. MOSFET Operating Region, Power & RC Delay Simulator</h2>
            <Badge variant="purple">Region: {res.mosfetRegion}</Badge>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
            <Field label="VDD (V)" val={input.vddV} step={0.05} onChange={(v) => setInput({ ...input, vddV: v })} />
            <Field label="Vgs (V)" val={input.vgsV} step={0.05} onChange={(v) => setInput({ ...input, vgsV: v })} />
            <Field label="Vds (V)" val={input.vdsV} step={0.05} onChange={(v) => setInput({ ...input, vdsV: v })} />
            <Field label="Vth NMOS (V)" val={input.vthNmosV} step={0.05} onChange={(v) => setInput({ ...input, vthNmosV: v })} />
            <Field label="W/L Sizing" val={input.widthOverLength} step={1} onChange={(v) => setInput({ ...input, widthOverLength: v })} />
            <Field label="C_load (fF)" val={input.cLoadFf} step={5} onChange={(v) => setInput({ ...input, cLoadFf: v })} />
            <Field label="R_on (Ω)" val={input.rOnOhm} step={100} onChange={(v) => setInput({ ...input, rOnOhm: v })} />
            <Field label="Freq (MHz)" val={input.freqMHz} step={50} onChange={(v) => setInput({ ...input, freqMHz: v })} />
            <Field label="Activity (α)" val={input.alphaActivity} step={0.05} onChange={(v) => setInput({ ...input, alphaActivity: v })} />
          </div>

          {res.valid ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono-tech">
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">Drain Current Id</div>
                <div className="font-bold text-[#22C55E]">{res.drainCurrentMa.toFixed(3)} mA</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">Dynamic Power</div>
                <div className="font-bold text-[#38BDF8]">{(res.dynamicPowerMw * 1e3).toFixed(2)} μW</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">Leakage Power</div>
                <div className="font-bold">{res.staticLeakagePowerUw.toFixed(4)} μW</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">RC Prop. Delay</div>
                <div className="font-bold text-[#8B5CF6]">{res.rcPropagationDelayPs.toFixed(2)} ps</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">Switch Energy</div>
                <div className="font-bold">{res.switchingEnergyFj.toFixed(2)} fJ</div>
              </div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">
                <div className="text-[var(--text-muted)]">Noise Margins</div>
                <div className="font-bold">NM_L={res.noiseMarginLowV.toFixed(2)}V / NM_H={res.noiseMarginHighV.toFixed(2)}V</div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-red-400">{res.error}</div>
          )}

          <MathFormula latex="P_{\text{total}} = \alpha C_L V_{DD}^2 f + V_{DD} I_{\text{leak}} + P_{\text{sc}}, \quad t_{pd} \approx 0.69 R_{\text{on}} C_L" />

          <div className="rounded-lg border border-[#F59E0B]/30 bg-[#F59E0B]/5 p-2.5 text-[11px] text-[var(--text-muted)]">
            <strong>Educational Model Notice:</strong> {res.modelDisclaimer}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, val, step, onChange }: { label: string; val: number; step: number; onChange: (n: number) => void }) {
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
