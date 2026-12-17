"use client";

import React, { useMemo, useState } from "react";
import {
  convertNumberSystems,
  generateTruthTable,
  solveKMap,
  type LogicGateType,
} from "@/engines/digital";
import { DigitalCircuitBuilder } from "@/components/circuit/DigitalCircuitBuilder";
import { Badge, Card, SectionHeader } from "@/components/ui";

export default function DigitalLabPage() {
  // Number Systems
  const [numInput, setNumInput] = useState("-5");
  const [base, setBase] = useState<2 | 8 | 10 | 16>(10);
  const [bitWidth, setBitWidth] = useState<4 | 8 | 16 | 32>(8);

  // Bitwise ops
  const [bitA, setBitA] = useState(12); // 1100
  const [bitB, setBitB] = useState(10); // 1010

  // Gate Truth Table
  const [selectedGate, setSelectedGate] = useState<LogicGateType>("XOR");

  // K-Map
  const [kVars, setKVars] = useState<2 | 3 | 4>(3);
  const [kMintermsText, setKMintermsText] = useState("1, 2, 5, 6");

  // Flip-flop & Building Block Reference
  const [selectedBlock, setSelectedBlock] = useState("D Flip-Flop");

  const numRes = useMemo(() => convertNumberSystems(numInput, base, bitWidth), [numInput, base, bitWidth]);
  const truthTable = useMemo(() => generateTruthTable(selectedGate), [selectedGate]);

  const kmapRes = useMemo(() => {
    const mins = kMintermsText
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));
    return solveKMap(kVars, mins);
  }, [kVars, kMintermsText]);

  const DIGITAL_BLOCKS: Record<string, { desc: string; eq: string }> = {
    "Half Adder": { desc: "Adds 2 bits (A, B).", eq: "Sum = A ⊕ B, Carry = A · B" },
    "Full Adder": { desc: "Adds 3 bits (A, B, Cin).", eq: "Sum = A ⊕ B ⊕ Cin, Cout = AB + BCin + ACin" },
    "Subtractor": { desc: "Computes A - B via 2's complement.", eq: "A + (~B) + 1" },
    "Multiplexer (2:1)": { desc: "Selects D0 or D1 using Sel.", eq: "Y = Sel ? D1 : D0" },
    "Demultiplexer (1:2)": { desc: "Routes Din to Y0 or Y1.", eq: "Y0 = ~Sel·Din, Y1 = Sel·Din" },
    "Encoder (4:2)": { desc: "Compresses 4 one-hot lines to 2-bit binary.", eq: "Y1 = D3 + D2, Y0 = D3 + D1" },
    "Decoder (2:4)": { desc: "Activates 1 of 4 outputs from 2-bit address.", eq: "Yi = 1 when Addr == i" },
    "Comparator": { desc: "Checks A > B, A == B, A < B.", eq: "EQ = (A == B)" },
    "SR Flip-Flop": { desc: "Set/Reset clocked storage (S=1,R=1 invalid).", eq: "Q+ = S + (~R)·Q" },
    "JK Flip-Flop": { desc: "Toggles when J=1, K=1 on clock edge.", eq: "Q+ = J·(~Q) + (~K)·Q" },
    "D Flip-Flop": { desc: "Standard VLSI data storage flop.", eq: "Q+ = D on posedge clk" },
    "T Flip-Flop": { desc: "Toggles state when T=1 (frequency ÷2).", eq: "Q+ = T ⊕ Q" },
    "Latch vs Register": { desc: "Latch is level-sensitive; Register is edge-triggered FF group.", eq: "FF captures strictly on clock edge" },
    "Shift Register & Counter": { desc: "Serial-to-parallel / synchronous binary counting.", eq: "Q <= {Q[2:0], Din} | Count <= Count + 1" },
    "Finite State Machine": { desc: "Moore/Mealy sequential controller.", eq: "NextState = f(State, In)" },
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Digital Electronics Laboratory"
        title="Binary, Signed Arithmetic, Gates, K-Maps & Circuit Builder"
        subtitle="Master number representations, Boolean logic minimization, standard digital blocks, and interactive 4-state circuit simulation."
      />

      {/* Interactive Circuit Builder */}
      <DigitalCircuitBuilder />

      {/* Number Systems & 2's Complement + Bitwise */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-base font-bold">Number Systems, Signed/Unsigned & 1&apos;s/2&apos;s Complement</h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
            <label className="space-y-1">
              <span>Input Value</span>
              <input value={numInput} onChange={(e) => setNumInput(e.target.value)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5 font-mono-tech" />
            </label>
            <label className="space-y-1">
              <span>Input Base</span>
              <select value={base} onChange={(e) => setBase(Number(e.target.value) as 2 | 8 | 10 | 16)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5">
                <option value={2}>Binary (2)</option>
                <option value={8}>Octal (8)</option>
                <option value={10}>Decimal (10)</option>
                <option value={16}>Hex (16)</option>
              </select>
            </label>
            <label className="space-y-1">
              <span>Bit Width</span>
              <select value={bitWidth} onChange={(e) => setBitWidth(Number(e.target.value) as 4 | 8 | 16 | 32)} className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-2.5 py-1.5">
                <option value={4}>4-bit</option>
                <option value={8}>8-bit</option>
                <option value={16}>16-bit</option>
                <option value={32}>32-bit</option>
              </select>
            </label>
          </div>

          {numRes.valid ? (
            <div className="grid grid-cols-2 gap-2 text-xs font-mono-tech">
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">Binary: <span className="text-[#22C55E]">{numRes.binary}</span></div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">Hex: <span className="text-[#38BDF8]">0x{numRes.hexadecimal}</span></div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">Octal: {numRes.octal}</div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">Unsigned: {numRes.unsignedDecimal}</div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">Signed (2&apos;s): <span className="text-[#F59E0B]">{numRes.signedDecimal}</span></div>
              <div className="rounded-lg bg-[var(--bg-primary)] p-2.5">1&apos;s Comp: {numRes.onesComplement}</div>
              <div className="col-span-2 rounded-lg bg-[var(--bg-primary)] p-2.5">2&apos;s Complement (Negated): {numRes.twosComplement}</div>
            </div>
          ) : (
            <div className="text-xs text-red-400">{numRes.error}</div>
          )}

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2 text-xs">
            <div className="font-semibold">Bitwise Operations Explorer</div>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={bitA} onChange={(e) => setBitA(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5 font-mono-tech" />
              <input type="number" value={bitB} onChange={(e) => setBitB(Number(e.target.value))} className="rounded bg-[var(--bg-primary)] p-1.5 font-mono-tech" />
            </div>
            <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
              AND: {bitA & bitB} • OR: {bitA | bitB} • XOR: {bitA ^ bitB} • ~A: {~bitA} • A&lt;&lt;1: {bitA << 1} • A&gt;&gt;1: {bitA >> 1}
            </div>
          </div>
        </Card>

        {/* Truth Table & K-Map Solver */}
        <Card className="space-y-4">
          <h2 className="text-base font-bold">Logic Gate Truth Tables & Quine-McCluskey K-Map Solver</h2>
          <div className="flex flex-wrap gap-1.5">
            {(["AND", "OR", "NOT", "NAND", "NOR", "XOR", "XNOR"] as LogicGateType[]).map((g) => (
              <button
                key={g}
                onClick={() => setSelectedGate(g)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  selectedGate === g ? "bg-[#22C55E] text-[#0B0F19]" : "bg-[var(--bg-primary)]"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
          <table className="w-full text-center font-mono-tech text-xs border border-[var(--border-subtle)] rounded-lg overflow-hidden">
            <thead className="bg-[var(--bg-primary)]">
              <tr>
                {truthTable.headers.map((h) => (
                  <th key={h} className="p-2">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {truthTable.rows.map((r, i) => (
                <tr key={i} className="border-t border-[var(--border-subtle)]">
                  {r.map((cell, j) => (
                    <td key={j} className={`p-1.5 ${j === r.length - 1 ? "font-bold text-[#22C55E]" : ""}`}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <div className="pt-2 border-t border-[var(--border-subtle)] space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span>Boolean & K-Map Minimizer</span>
              <div className="flex gap-1">
                {([2, 3, 4] as const).map((v) => (
                  <button
                    key={v}
                    onClick={() => setKVars(v)}
                    className={`rounded px-2 py-0.5 cursor-pointer ${kVars === v ? "bg-[#38BDF8] text-[#0B0F19]" : "bg-[var(--bg-primary)]"}`}
                  >
                    {v}-Var
                  </button>
                ))}
              </div>
            </div>
            <input
              value={kMintermsText}
              onChange={(e) => setKMintermsText(e.target.value)}
              placeholder="Minterms e.g. 1, 2, 5, 6"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-primary)] px-3 py-1.5 font-mono-tech text-xs"
            />
            <div className="rounded-lg bg-[var(--bg-primary)] p-3 font-mono-tech text-xs text-[#8B5CF6]">
              Minimized SOP ({kmapRes.varNames.join(",")}): F = {kmapRes.expression}
            </div>
          </div>
        </Card>
      </div>

      {/* Combinational & Sequential Building Blocks Reference */}
      <Card>
        <h2 className="text-base font-bold mb-3">Combinational & Sequential Building Blocks Explorer</h2>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {Object.keys(DIGITAL_BLOCKS).map((b) => (
            <button
              key={b}
              onClick={() => setSelectedBlock(b)}
              className={`rounded-lg border px-2.5 py-1 text-xs cursor-pointer ${
                selectedBlock === b
                  ? "border-[#8B5CF6] bg-[#8B5CF6]/15 text-[#8B5CF6]"
                  : "border-[var(--border-subtle)] bg-[var(--bg-primary)]"
              }`}
            >
              {b}
            </button>
          ))}
        </div>
        <div className="rounded-xl bg-[var(--bg-primary)] p-4 text-xs space-y-1.5">
          <Badge variant="purple">{selectedBlock}</Badge>
          <p className="text-[var(--text-primary)] font-medium">{DIGITAL_BLOCKS[selectedBlock].desc}</p>
          <div className="font-mono-tech text-[#22C55E]">{DIGITAL_BLOCKS[selectedBlock].eq}</div>
        </div>
      </Card>
    </div>
  );
}
