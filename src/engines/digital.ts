export type LogicGateType = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR" | "BUF";
export type FourState = "0" | "1" | "X" | "Z";

export interface NumberConversionResult {
  valid: boolean;
  error?: string;
  decimal: string;
  binary: string;
  octal: string;
  hexadecimal: string;
  bitWidth: number;
  signedDecimal: number;
  unsignedDecimal: number;
  onesComplement: string;
  twosComplement: string;
}

export function convertNumberSystems(
  input: string,
  base: 2 | 8 | 10 | 16,
  bitWidth: 4 | 8 | 16 | 32 = 8
): NumberConversionResult {
  const trimmed = input.trim().toUpperCase().replace(/^0[BX]/, "");
  if (!trimmed) {
    return invalidNum("Enter a number to convert.");
  }

  const patterns: Record<2 | 8 | 10 | 16, RegExp> = {
    2: /^[01]+$/,
    8: /^[0-7]+$/,
    10: /^-?\d+$/,
    16: /^[0-9A-F]+$/,
  };

  if (!patterns[base].test(trimmed)) {
    return invalidNum(`Invalid base-${base} input: "${input}".`);
  }

  const parsed = parseInt(trimmed, base);
  if (!Number.isSafeInteger(parsed)) {
    return invalidNum("Number exceeds safe 53-bit integer range.");
  }

  const mask = (1 << bitWidth) - 1;
  // For 32-bit bitwise mask, avoid signed JS shift overflow using BigInt
  const maskBig = (1n << BigInt(bitWidth)) - 1n;
  const valBig = BigInt(parsed) & maskBig;
  const unsignedNum = Number(valBig);
  const signBit = 1n << BigInt(bitWidth - 1);
  const signedNum = (valBig & signBit) !== 0n ? Number(valBig - (1n << BigInt(bitWidth))) : unsignedNum;

  const binPadded = unsignedNum.toString(2).padStart(bitWidth, "0");
  const onesComp = binPadded
    .split("")
    .map((b) => (b === "0" ? "1" : "0"))
    .join("");
  const twosVal = ((~valBig) + 1n) & maskBig;
  const twosComp = Number(twosVal).toString(2).padStart(bitWidth, "0");

  void mask;
  return {
    valid: true,
    decimal: parsed.toString(10),
    binary: binPadded,
    octal: unsignedNum.toString(8),
    hexadecimal: unsignedNum.toString(16).toUpperCase(),
    bitWidth,
    signedDecimal: signedNum,
    unsignedDecimal: unsignedNum,
    onesComplement: onesComp,
    twosComplement: twosComp,
  };
}

function invalidNum(error: string): NumberConversionResult {
  return {
    valid: false,
    error,
    decimal: "",
    binary: "",
    octal: "",
    hexadecimal: "",
    bitWidth: 8,
    signedDecimal: 0,
    unsignedDecimal: 0,
    onesComplement: "",
    twosComplement: "",
  };
}

export function evaluateGate(gate: LogicGateType, inputs: FourState[]): FourState {
  const a = inputs[0] ?? "X";
  const b = inputs[1] ?? "X";

  if (gate === "BUF") return a === "Z" ? "X" : a;
  if (gate === "NOT") {
    if (a === "0") return "1";
    if (a === "1") return "0";
    return "X";
  }

  const normalize = (v: FourState) => (v === "Z" ? "X" : v);
  const na = normalize(a);
  const nb = normalize(b);

  switch (gate) {
    case "AND":
      if (na === "0" || nb === "0") return "0";
      if (na === "1" && nb === "1") return "1";
      return "X";
    case "NAND": {
      const andVal = evaluateGate("AND", [na, nb]);
      return andVal === "0" ? "1" : andVal === "1" ? "0" : "X";
    }
    case "OR":
      if (na === "1" || nb === "1") return "1";
      if (na === "0" && nb === "0") return "0";
      return "X";
    case "NOR": {
      const orVal = evaluateGate("OR", [na, nb]);
      return orVal === "0" ? "1" : orVal === "1" ? "0" : "X";
    }
    case "XOR":
      if (na === "X" || nb === "X") return "X";
      return na !== nb ? "1" : "0";
    case "XNOR":
      if (na === "X" || nb === "X") return "X";
      return na === nb ? "1" : "0";
  }
}

export function generateTruthTable(gate: LogicGateType): { headers: string[]; rows: string[][] } {
  if (gate === "NOT" || gate === "BUF") {
    return {
      headers: ["A", "Y"],
      rows: [
        ["0", evaluateGate(gate, ["0"])],
        ["1", evaluateGate(gate, ["1"])],
      ],
    };
  }
  const combos: [FourState, FourState][] = [
    ["0", "0"],
    ["0", "1"],
    ["1", "0"],
    ["1", "1"],
  ];
  return {
    headers: ["A", "B", "Y"],
    rows: combos.map(([a, b]) => [a, b, evaluateGate(gate, [a, b])]),
  };
}

/**
 * Quine-McCluskey + Petrick-style prime implicant solver for 2, 3, or 4 variable K-maps.
 */
export function solveKMap(variables: 2 | 3 | 4, minterms: number[], dontCares: number[] = []): {
  expression: string;
  primeImplicants: string[];
  varNames: string[];
} {
  const varNames = ["A", "B", "C", "D"].slice(0, variables);
  const maxVal = 1 << variables;
  const cleanMinterms = Array.from(new Set(minterms.filter((m) => m >= 0 && m < maxVal))).sort((a, b) => a - b);
  const cleanDC = Array.from(new Set(dontCares.filter((d) => d >= 0 && d < maxVal && !cleanMinterms.includes(d))));

  if (cleanMinterms.length === 0) {
    return { expression: "0", primeImplicants: [], varNames };
  }
  if (cleanMinterms.length + cleanDC.length === maxVal) {
    return { expression: "1", primeImplicants: ["1"], varNames };
  }

  interface Implicant {
    bits: string; // e.g. "0-1-"
    covered: Set<number>;
    used: boolean;
  }

  const allOnes = Array.from(new Set([...cleanMinterms, ...cleanDC])).sort((a, b) => a - b);
  let current: Implicant[] = allOnes.map((m) => ({
    bits: m.toString(2).padStart(variables, "0"),
    covered: new Set([m]),
    used: false,
  }));

  const primes: Implicant[] = [];

  while (current.length > 0) {
    const nextMap = new Map<string, Implicant>();
    for (let i = 0; i < current.length; i++) {
      for (let j = i + 1; j < current.length; j++) {
        const diffIdx = singleBitDiff(current[i].bits, current[j].bits);
        if (diffIdx !== -1) {
          current[i].used = true;
          current[j].used = true;
          const mergedBits =
            current[i].bits.slice(0, diffIdx) + "-" + current[i].bits.slice(diffIdx + 1);
          const mergedCovered = new Set([...current[i].covered, ...current[j].covered]);
          if (!nextMap.has(mergedBits)) {
            nextMap.set(mergedBits, { bits: mergedBits, covered: mergedCovered, used: false });
          }
        }
      }
    }
    for (const imp of current) {
      if (!imp.used) primes.push(imp);
    }
    current = Array.from(nextMap.values());
  }

  // Greedy essential + minimum cover over required minterms
  const uncovered = new Set(cleanMinterms);
  const selected: Implicant[] = [];

  // Essential prime implicants
  for (const m of cleanMinterms) {
    const covering = primes.filter((p) => p.covered.has(m));
    if (covering.length === 1 && !selected.includes(covering[0])) {
      selected.push(covering[0]);
      covering[0].covered.forEach((x) => uncovered.delete(x));
    }
  }

  while (uncovered.size > 0) {
    let best: Implicant | null = null;
    let bestCount = 0;
    for (const p of primes) {
      if (selected.includes(p)) continue;
      let count = 0;
      for (const x of p.covered) {
        if (uncovered.has(x)) count++;
      }
      if (count > bestCount) {
        bestCount = count;
        best = p;
      }
    }
    if (!best) break;
    selected.push(best);
    best.covered.forEach((x) => uncovered.delete(x));
  }

  const terms = selected.map((imp) => implicantToTerm(imp.bits, varNames));
  return {
    expression: terms.join(" + ") || "0",
    primeImplicants: terms,
    varNames,
  };
}

function singleBitDiff(a: string, b: string): number {
  let diff = -1;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      if (diff !== -1) return -1;
      diff = i;
    }
  }
  return diff;
}

function implicantToTerm(bits: string, varNames: string[]): string {
  const parts: string[] = [];
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] === "1") parts.push(varNames[i]);
    else if (bits[i] === "0") parts.push(`${varNames[i]}'`);
  }
  return parts.length > 0 ? parts.join("") : "1";
}

export interface CircuitNode {
  id: string;
  kind: "INPUT" | "OUTPUT" | LogicGateType;
  label: string;
  x: number;
  y: number;
  value: FourState;
}

export interface CircuitWire {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  toPinIndex: 0 | 1;
}

/**
 * Evaluates a DAG/iterative combinational circuit using topological relaxation.
 * Rejects cyclic combinational loops with a clear diagnostic.
 */
export function evaluateCircuit(
  nodes: CircuitNode[],
  wires: CircuitWire[]
): { nodes: CircuitNode[]; hasCycle: boolean; diagnostics: string[] } {
  const map = new Map<string, CircuitNode>(nodes.map((n) => [n.id, { ...n }]));
  const diagnostics: string[] = [];

  // Build adjacency and in-degree for Kahn's cycle detection
  const adj = new Map<string, string[]>();
  const inDegree = new Map<string, number>();
  for (const n of nodes) {
    adj.set(n.id, []);
    inDegree.set(n.id, 0);
  }
  for (const w of wires) {
    if (map.has(w.fromNodeId) && map.has(w.toNodeId)) {
      adj.get(w.fromNodeId)!.push(w.toNodeId);
      inDegree.set(w.toNodeId, (inDegree.get(w.toNodeId) ?? 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }

  const topoOrder: string[] = [];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    topoOrder.push(curr);
    for (const next of adj.get(curr) ?? []) {
      const nd = (inDegree.get(next) ?? 0) - 1;
      inDegree.set(next, nd);
      if (nd === 0) queue.push(next);
    }
  }

  const hasCycle = topoOrder.length < nodes.length;
  if (hasCycle) {
    diagnostics.push("Combinational feedback loop detected! Break the cycle or insert a clocked register.");
    return { nodes: Array.from(map.values()), hasCycle: true, diagnostics };
  }

  for (const id of topoOrder) {
    const node = map.get(id)!;
    if (node.kind === "INPUT") continue;

    const incoming = wires.filter((w) => w.toNodeId === id);
    const pin0Wire = incoming.find((w) => w.toPinIndex === 0);
    const pin1Wire = incoming.find((w) => w.toPinIndex === 1);
    const v0: FourState = pin0Wire ? map.get(pin0Wire.fromNodeId)?.value ?? "X" : "X";
    const v1: FourState = pin1Wire ? map.get(pin1Wire.fromNodeId)?.value ?? "X" : "X";

    if (node.kind === "OUTPUT") {
      node.value = v0;
      if (!pin0Wire) diagnostics.push(`Output '${node.label}' has an unconnected input pin (showing X).`);
    } else if (node.kind === "NOT" || node.kind === "BUF") {
      node.value = evaluateGate(node.kind, [v0]);
      if (!pin0Wire) diagnostics.push(`Gate '${node.label}' (${node.kind}) input is floating.`);
    } else {
      node.value = evaluateGate(node.kind, [v0, v1]);
      if (!pin0Wire || !pin1Wire) {
        diagnostics.push(`Gate '${node.label}' (${node.kind}) has an unconnected pin (evaluated as X).`);
      }
    }
  }

  return { nodes: Array.from(map.values()), hasCycle: false, diagnostics };
}
