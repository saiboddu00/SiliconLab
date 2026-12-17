"use client";

import React, { useMemo, useState } from "react";
import { convertUnit, SI_PREFIXES, UNIT_CATEGORIES, type UnitCategory } from "@/engines/units";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";

export default function MathAndUnitsPage() {
  // Unit converter state
  const [category, setCategory] = useState<UnitCategory>("time");
  const [unitVal, setUnitVal] = useState<number>(1);
  const [fromUnit, setFromUnit] = useState<string>("ns");
  const [toUnit, setToUnit] = useState<string>("ps");

  // Scientific calculator state
  const [expr, setExpr] = useState("2^10 + log10(1000) * sqrt(16)");
  const [angleDeg, setAngleDeg] = useState(45);
  const [quadA, setQuadA] = useState(1);
  const [quadB, setQuadB] = useState(-5);
  const [quadC, setQuadC] = useState(6);
  const [m00, setM00] = useState(2);
  const [m01, setM01] = useState(1);
  const [m10, setM10] = useState(1);
  const [m11, setM11] = useState(3);
  const [statsInput, setStatsInput] = useState("10, 12, 15, 14, 19");

  const catInfo = UNIT_CATEGORIES[category];
  const convResult = useMemo(
    () => convertUnit(category, unitVal, fromUnit, toUnit),
    [category, unitVal, fromUnit, toUnit]
  );

  const sciResult = useMemo(() => {
    try {
      const sanitized = expr
        .replace(/\^/g, "**")
        .replace(/\bpi\b/gi, "Math.PI")
        .replace(/\be\b/g, "Math.E")
        .replace(/\bsqrt\(/g, "Math.sqrt(")
        .replace(/\blog10\(/g, "Math.log10(")
        .replace(/\bln\(/g, "Math.log(")
        .replace(/\bsin\(/g, "Math.sin(")
        .replace(/\bcos\(/g, "Math.cos(")
        .replace(/\btan\(/g, "Math.tan(")
        .replace(/\babs\(/g, "Math.abs(");
      if (!/^[0-9+\-*/().,\sMathPIEsquartlog10incabs*]+$/.test(sanitized)) {
        return "Use supported math operators & functions (sqrt, log10, ln, sin, cos, tan, ^).";
      }
      const val = new Function(`"use strict"; return (${sanitized});`)();
      return Number.isFinite(val) ? String(val) : "Undefined";
    } catch {
      return "Invalid expression";
    }
  }, [expr]);

  const quadRoots = useMemo(() => {
    if (quadA === 0) return "Not quadratic (a = 0)";
    const d = quadB * quadB - 4 * quadA * quadC;
    if (d < 0) {
      const re = -quadB / (2 * quadA);
      const im = Math.sqrt(-d) / (2 * quadA);
      return `Complex: ${re.toFixed(3)} ± ${im.toFixed(3)}i`;
    }
    const r1 = (-quadB + Math.sqrt(d)) / (2 * quadA);
    const r2 = (-quadB - Math.sqrt(d)) / (2 * quadA);
    return `x1 = ${r1.toFixed(4)}, x2 = ${r2.toFixed(4)}`;
  }, [quadA, quadB, quadC]);

  const statsRes = useMemo(() => {
    const nums = statsInput.split(",").map((s) => Number(s.trim())).filter((n) => Number.isFinite(n));
    if (nums.length === 0) return null;
    const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
    const variance = nums.reduce((a, b) => a + (b - mean) ** 2, 0) / nums.length;
    return { count: nums.length, mean, std: Math.sqrt(variance), min: Math.min(...nums), max: Math.max(...nums) };
  }, [statsInput]);

  const det = m00 * m11 - m01 * m10;

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Engineering Mathematics & Units"
        title="Scientific Calculator & Universal SI Unit Converter"
        subtitle="Convert across 14 engineering domains, explore SI prefixes from femto to tera, and compute algebra, trig, matrices, and statistics."
      />

      {/* Universal Unit Converter */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">Universal Unit Converter (14 Categories)</h2>
          <Badge variant="green">{catInfo.label}</Badge>
        </div>
        <p className="text-xs text-[var(--text-muted)]">{catInfo.beginnerHint}</p>

        <div className="flex flex-wrap gap-1.5">
          {(Object.keys(UNIT_CATEGORIES) as UnitCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => {
                setCategory(cat);
                const units = UNIT_CATEGORIES[cat].units;
                setFromUnit(units[0].id);
                setToUnit(units[Math.min(1, units.length - 1)].id);
              }}
              className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                category === cat
                  ? "border-[#38BDF8] bg-[#38BDF8]/15 text-[#38BDF8]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)] text-[var(--text-secondary)]"
              }`}
            >
              {UNIT_CATEGORIES[cat].label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-4 items-end">
          <label className="space-y-1 text-xs">
            <span>Value</span>
            <input
              type="number"
              value={unitVal}
              onChange={(e) => setUnitVal(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono-tech"
            />
          </label>
          <label className="space-y-1 text-xs">
            <span>From Unit</span>
            <select
              value={fromUnit}
              onChange={(e) => setFromUnit(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
            >
              {catInfo.units.map((u) => (
                <option key={u.id} value={u.id}>{u.label} ({u.symbol})</option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-xs">
            <span>To Unit</span>
            <select
              value={toUnit}
              onChange={(e) => setToUnit(e.target.value)}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2"
            >
              {catInfo.units.map((u) => (
                <option key={u.id} value={u.id}>{u.label} ({u.symbol})</option>
              ))}
            </select>
          </label>
          <Button
            variant="secondary"
            onClick={() => {
              const f = fromUnit;
              setFromUnit(toUnit);
              setToUnit(f);
            }}
          >
            Swap Units
          </Button>
        </div>

        <div className="rounded-xl border border-[#22C55E]/30 bg-[#22C55E]/5 p-4 space-y-1.5">
          {convResult.valid ? (
            <>
              <div className="text-xl font-bold font-mono-tech text-[#22C55E]">
                {unitVal} {fromUnit} = {convResult.value} {toUnit}
              </div>
              {convResult.steps.map((s, i) => (
                <div key={i} className="text-xs text-[var(--text-secondary)]">{s}</div>
              ))}
            </>
          ) : (
            <div className="text-xs text-red-400">{convResult.error}</div>
          )}
        </div>
      </Card>

      {/* SI Prefix Visual Ladder (femto to tera) */}
      <Card>
        <h2 className="text-base font-bold mb-3">SI Prefixes Visual Guide (Femto to Tera)</h2>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          {SI_PREFIXES.map((p) => (
            <div key={p.prefix} className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)] p-3 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span className="capitalize">{p.prefix} ({p.symbol || "1"})</span>
                <span className="font-mono-tech text-[#38BDF8]">10^{p.exponent}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">{p.beginnerExample}</p>
              <p className="mt-1 text-[11px] text-[#22C55E]">{p.vlsiExample}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Scientific Calculator, Algebra, Trig, Matrix, Stats */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3">
          <h3 className="text-sm font-bold">Scientific Expression Evaluator</h3>
          <input
            value={expr}
            onChange={(e) => setExpr(e.target.value)}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-2 font-mono-tech text-sm"
          />
          <div className="rounded-lg bg-[var(--bg-primary)] p-3 font-mono-tech text-sm text-[#22C55E]">
            = {sciResult}
          </div>
          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2 text-xs">
            <div className="font-semibold">Trigonometry ({angleDeg}°)</div>
            <input type="range" min={0} max={360} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} className="w-full accent-[#38BDF8]" />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tech">
              <div className="rounded bg-[var(--bg-primary)] p-2">sin = {Math.sin((angleDeg * Math.PI) / 180).toFixed(4)}</div>
              <div className="rounded bg-[var(--bg-primary)] p-2">cos = {Math.cos((angleDeg * Math.PI) / 180).toFixed(4)}</div>
              <div className="rounded bg-[var(--bg-primary)] p-2">rad = {((angleDeg * Math.PI) / 180).toFixed(4)}</div>
            </div>
          </div>
        </Card>

        <Card className="space-y-4">
          <div>
            <h3 className="text-sm font-bold mb-2">Quadratic Algebra Solver (ax² + bx + c = 0)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <input type="number" value={quadA} onChange={(e) => setQuadA(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-2 font-mono-tech" />
              <input type="number" value={quadB} onChange={(e) => setQuadB(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-2 font-mono-tech" />
              <input type="number" value={quadC} onChange={(e) => setQuadC(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-2 font-mono-tech" />
            </div>
            <div className="mt-2 font-mono-tech text-xs text-[#38BDF8]">{quadRoots}</div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <h3 className="text-sm font-bold mb-2">2×2 Matrix Determinant & Inverse</h3>
            <div className="grid grid-cols-2 gap-2 max-w-[180px] text-xs font-mono-tech">
              <input type="number" value={m00} onChange={(e) => setM00(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5" />
              <input type="number" value={m01} onChange={(e) => setM01(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5" />
              <input type="number" value={m10} onChange={(e) => setM10(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5" />
              <input type="number" value={m11} onChange={(e) => setM11(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5" />
            </div>
            <div className="mt-2 text-xs font-mono-tech text-[#8B5CF6]">
              det(A) = {det} {det !== 0 ? `| inv = [[${(m11 / det).toFixed(2)}, ${(-m01 / det).toFixed(2)}], [${(-m10 / det).toFixed(2)}, ${(m00 / det).toFixed(2)}]]` : "(Singular matrix)"}
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)]">
            <h3 className="text-sm font-bold mb-1">Basic Statistics (Mean, StdDev, Range)</h3>
            <input value={statsInput} onChange={(e) => setStatsInput(e.target.value)} className="w-full rounded bg-[var(--bg-primary)] p-2 font-mono-tech text-xs" />
            {statsRes && (
              <div className="mt-1.5 text-xs font-mono-tech text-[#22C55E]">
                N={statsRes.count} | Mean={statsRes.mean.toFixed(3)} | σ={statsRes.std.toFixed(3)} | Min={statsRes.min} | Max={statsRes.max}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
