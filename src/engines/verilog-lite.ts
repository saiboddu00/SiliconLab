import { serializeVcd, type VcdDocument, type VcdSignal } from "./vcd";

export interface VerilogSimResult {
  success: boolean;
  stdout: string[];
  errors: string[];
  warnings: string[];
  vcdText: string;
  vcdDoc: VcdDocument | null;
  parsedModules: { name: string; ports: string[]; assigns: string[]; alwaysBlocks: number }[];
  engineLabel: string;
}

/**
 * Genuine educational Verilog subset simulator supporting:
 * - module / endmodule (with or without port lists)
 * - continuous `assign` expressions
 * - clocked `always @(posedge clk)` blocks with `if / else if / else` and non-blocking `<=`
 * - `initial begin ... end` testbenches with `#delay`, `$display`, `repeat(N)`, and `~clk` toggling
 */
export function runEducationalVerilog(code: string): VerilogSimResult {
  const stdout: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  const parsedModules: { name: string; ports: string[]; assigns: string[]; alwaysBlocks: number }[] = [];

  const cleanCode = code
    .replace(/\/\/[^\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "");

  const moduleRegex = /module\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:#\s*\([\s\S]*?\))?\s*(?:\(([\s\S]*?)\))?\s*;([\s\S]*?)endmodule/g;
  const modules: { name: string; header: string; body: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = moduleRegex.exec(cleanCode)) !== null) {
    modules.push({ name: m[1], header: m[2] || "", body: m[3] || "" });
  }

  if (modules.length === 0) {
    return {
      success: false,
      stdout: [],
      errors: ["No valid `module ... endmodule` block found."],
      warnings: [],
      vcdText: "",
      vcdDoc: null,
      parsedModules: [],
      engineLabel: "Built-in Educational Verilog Evaluator",
    };
  }

  for (const mod of modules) {
    const assigns = Array.from(mod.body.matchAll(/assign\s+([^;]+);/g)).map((a) => a[1].trim());
    const alwaysBlocks = Array.from(mod.body.matchAll(/always\s*@/g)).length;
    const ports = mod.header
      .split(",")
      .map((p) => p.trim().split(/\s+/).pop() || "")
      .filter(Boolean);
    parsedModules.push({ name: mod.name, ports, assigns, alwaysBlocks });
  }

  if (/\b(class|interface|constraint|covergroup|randomize|uvm_)\b/.test(cleanCode)) {
    warnings.push(
      "SystemVerilog OOP/UVM constructs detected. Connect Icarus Verilog / Verilator Docker backend for full SV simulation."
    );
  }

  const signals = new Map<string, { width: number; value: number }>();
  const signalHistory = new Map<string, { time: number; value: string }[]>();
  const varIds = new Map<string, string>();
  let idCounter = 33;

  function ensureSig(name: string, width = 1) {
    if (!signals.has(name)) {
      signals.set(name, { width, value: 0 });
      signalHistory.set(name, [{ time: 0, value: (0).toString(2).padStart(width, "0") }]);
      varIds.set(name, String.fromCharCode(Math.min(126, idCounter++)));
    }
  }

  function setSig(name: string, val: number, time: number) {
    ensureSig(name);
    const s = signals.get(name)!;
    const masked = s.width >= 32 ? val >>> 0 : val & ((1 << s.width) - 1);
    s.value = masked;
    const binStr = (masked >>> 0).toString(2).padStart(s.width, "0");
    const hist = signalHistory.get(name)!;
    if (hist.length === 0 || hist[hist.length - 1].time !== time || hist[hist.length - 1].value !== binStr) {
      hist.push({ time, value: binStr });
    }
  }

  // Extract declarations from header + body
  for (const mod of modules) {
    const combinedDecl = `${mod.header.replace(/,/g, ";\n")};\n${mod.body}`;
    const declMatches = combinedDecl.matchAll(
      /\b(?:reg|wire|logic|input|output)\s*(?:(?:wire|reg|logic)\s*)?(?:\[(\d+):(\d+)\])?\s*([a-zA-Z0-9_,\s]+)\s*;/g
    );
    for (const dm of declMatches) {
      const msb = dm[1] ? parseInt(dm[1], 10) : 0;
      const lsb = dm[2] ? parseInt(dm[2], 10) : 0;
      const width = Math.abs(msb - lsb) + 1;
      const names = dm[3]
        .split(",")
        .map((x) => x.trim())
        .filter((x) => /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(x));
      for (const n of names) ensureSig(n, width);
    }
  }

  // Extract localparam constants
  const params = new Map<string, number>();
  for (const mod of modules) {
    for (const pm of mod.body.matchAll(/\b(?:localparam|parameter)\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([^;,)]+)/g)) {
      const v = parseVerilogNumber(pm[2].trim());
      if (v !== null) params.set(pm[1], v);
    }
  }

  // Collect continuous assign rules across non-testbench modules and testbench
  const assignRules: { lhs: string; rhs: string }[] = [];
  for (const mod of modules) {
    for (const am of mod.body.matchAll(/assign\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*=\s*([^;]+);/g)) {
      assignRules.push({ lhs: am[1], rhs: am[2].trim() });
      ensureSig(am[1]);
    }
  }

  // Extract clocked always @(posedge <clk>) blocks
  const clockedBlocks: { clk: string; body: string }[] = [];
  for (const mod of modules) {
    const alwaysRe = /always\s*@\s*\(\s*posedge\s+([a-zA-Z_][a-zA-Z0-9_]*)\s*\)\s*begin([\s\S]*?)end/g;
    let am: RegExpExecArray | null;
    while ((am = alwaysRe.exec(mod.body)) !== null) {
      clockedBlocks.push({ clk: am[1], body: am[2] });
    }
  }

  function evalVerilogExpr(expr: string): number {
    let e = expr.trim();
    // Handle concatenation like {q[2:0], din}
    const concatMatch = e.match(/^\{([^}]+)\}$/);
    if (concatMatch) {
      const parts = concatMatch[1].split(",").map((p) => p.trim());
      let acc = 0;
      for (const p of parts) {
        const sliceM = p.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\[(\d+):(\d+)\]$/);
        if (sliceM) {
          const val = signals.get(sliceM[1])?.value ?? 0;
          const msb = parseInt(sliceM[2], 10);
          const lsb = parseInt(sliceM[3], 10);
          const w = msb - lsb + 1;
          const sliced = (val >> lsb) & ((1 << w) - 1);
          acc = (acc << w) | sliced;
        } else {
          const bitM = p.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\[(\d+)\]$/);
          if (bitM) {
            const val = signals.get(bitM[1])?.value ?? 0;
            const b = (val >> parseInt(bitM[2], 10)) & 1;
            acc = (acc << 1) | b;
          } else {
            const w = signals.get(p)?.width ?? 1;
            const val = evalVerilogExpr(p);
            acc = (acc << w) | (val & ((1 << w) - 1));
          }
        }
      }
      return acc;
    }

    // Replace bit slices like sig[2:0] or sig[1]
    e = e.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\[(\d+):(\d+)\]/g, (_, name, mStr, lStr) => {
      const val = signals.get(name)?.value ?? 0;
      const msb = parseInt(mStr, 10);
      const lsb = parseInt(lStr, 10);
      return String((val >> lsb) & ((1 << (msb - lsb + 1)) - 1));
    });
    e = e.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\[(\d+)\]/g, (_, name, bStr) => {
      const val = signals.get(name)?.value ?? 0;
      return String((val >> parseInt(bStr, 10)) & 1);
    });

    // Replace Verilog literals
    e = e.replace(/\d+'b([01_]+)/gi, (_, b) => String(parseInt(b.replace(/_/g, ""), 2)));
    e = e.replace(/\d+'h([0-9a-f_]+)/gi, (_, h) => String(parseInt(h.replace(/_/g, ""), 16)));
    e = e.replace(/\d+'d(\d+)/gi, (_, d) => d);

    // Replace params & signal identifiers
    e = e.replace(/\b([a-zA-Z_][a-zA-Z0-9_]*)\b/g, (ident) => {
      if (params.has(ident)) return String(params.get(ident)!);
      if (signals.has(ident)) return String(signals.get(ident)!.value);
      return ident;
    });

    if (!/^[0-9+\-*/%&|^~!<>=?:\s()]+$/.test(e)) {
      return 0;
    }
    try {
      const fn = new Function(`"use strict"; return Number(${e});`);
      const v = fn();
      return Number.isFinite(v) ? Math.trunc(v) : 0;
    } catch {
      return 0;
    }
  }

  function propagateAssigns(time: number) {
    for (let pass = 0; pass < 4; pass++) {
      for (const rule of assignRules) {
        setSig(rule.lhs, evalVerilogExpr(rule.rhs), time);
      }
    }
  }

  function triggerClockEdge(clkName: string, prevClk: number, nextClk: number, time: number) {
    if (!(prevClk === 0 && nextClk === 1)) return;
    const pendingWrites: { lhs: string; val: number }[] = [];

    for (const blk of clockedBlocks) {
      if (blk.clk !== clkName) continue;
      // Evaluate simple sequential statements / if-else chains
      const lines = blk.body
        .split(/;|\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);

      let skipElse = false;
      let conditionActive = true;
      for (const line of lines) {
        const ifM = line.match(/^if\s*\(([^)]+)\)\s*(.*)$/);
        if (ifM) {
          const cond = evalVerilogExpr(ifM[1]) !== 0;
          skipElse = cond;
          conditionActive = cond;
          if (cond && ifM[2]) {
            const am = ifM[2].match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*<=\s*(.+)$/);
            if (am) pendingWrites.push({ lhs: am[1], val: evalVerilogExpr(am[2]) });
          }
          continue;
        }
        const elseIfM = line.match(/^else\s+if\s*\(([^)]+)\)\s*(.*)$/);
        if (elseIfM) {
          if (skipElse) {
            conditionActive = false;
          } else {
            const cond = evalVerilogExpr(elseIfM[1]) !== 0;
            skipElse = cond;
            conditionActive = cond;
            if (cond && elseIfM[2]) {
              const am = elseIfM[2].match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*<=\s*(.+)$/);
              if (am) pendingWrites.push({ lhs: am[1], val: evalVerilogExpr(am[2]) });
            }
          }
          continue;
        }
        const elseM = line.match(/^else\s*(.*)$/);
        if (elseM) {
          conditionActive = !skipElse;
          if (conditionActive && elseM[1]) {
            const am = elseM[1].match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*<=\s*(.+)$/);
            if (am) pendingWrites.push({ lhs: am[1], val: evalVerilogExpr(am[2]) });
          }
          continue;
        }
        if (conditionActive) {
          const am = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*<=\s*(.+)$/);
          if (am) pendingWrites.push({ lhs: am[1], val: evalVerilogExpr(am[2]) });
        }
        conditionActive = true;
      }
    }

    for (const w of pendingWrites) {
      setSig(w.lhs, w.val, time);
    }
    if (pendingWrites.length > 0) propagateAssigns(time);
  }

  // Evaluate initial blocks with support for repeat(N) and #delay
  let simTime = 0;
  const fullBody = modules.map((mod) => mod.body).join("\n");
  const initialMatches = Array.from(fullBody.matchAll(/initial\s+begin([\s\S]*?)end/g));

  if (initialMatches.length === 0) {
    propagateAssigns(0);
    warnings.push("No `initial begin ... end` testbench found; evaluated static `assign` rules at t=0.");
  }

  function execStatements(stmts: string[]) {
    for (let i = 0; i < stmts.length; i++) {
      let stmt = stmts[i].trim();
      if (!stmt || stmt.startsWith("$dump") || stmt.startsWith("$finish")) continue;

      const repMatch = stmt.match(/^repeat\s*\((\d+)\)\s*(.+)$/);
      if (repMatch) {
        const count = Math.min(64, parseInt(repMatch[1], 10));
        const inner = repMatch[2];
        for (let k = 0; k < count; k++) execStatements([inner]);
        continue;
      }

      const delayMatch = stmt.match(/^#(\d+)\s*(.*)$/);
      if (delayMatch) {
        simTime += parseInt(delayMatch[1], 10);
        stmt = delayMatch[2].trim();
      }
      if (!stmt) continue;

      const assignMatch = stmt.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*(?:<=|=)\s*(.+)$/);
      if (assignMatch) {
        const lhs = assignMatch[1];
        const prev = signals.get(lhs)?.value ?? 0;
        let nextVal = evalVerilogExpr(assignMatch[2]);
        if (assignMatch[2].trim() === `~${lhs}`) {
          const w = signals.get(lhs)?.width ?? 1;
          nextVal = (~prev) & ((1 << w) - 1);
        }
        setSig(lhs, nextVal, simTime);
        triggerClockEdge(lhs, prev, nextVal, simTime);
        propagateAssigns(simTime);
        continue;
      }

      const dispMatch = stmt.match(/^\$(?:display|monitor)\s*\(\s*"([^"]*)"(?:\s*,\s*(.*))?\s*\)$/);
      if (dispMatch) {
        let fmt = dispMatch[1];
        const argNames = dispMatch[2] ? dispMatch[2].split(",").map((a) => a.trim()) : [];
        let argIdx = 0;
        fmt = fmt.replace(/%[0-9]*[bdhxBDHX]/g, (spec) => {
          const arg = argNames[argIdx++] || "";
          const v = arg === "$time" ? simTime : evalVerilogExpr(arg);
          const lower = spec.toLowerCase();
          if (lower.endsWith("b")) return (v >>> 0).toString(2);
          if (lower.endsWith("h") || lower.endsWith("x")) return (v >>> 0).toString(16).toUpperCase();
          return String(v);
        });
        stdout.push(`[t=${simTime}] ${fmt}`);
      }
    }
  }

  for (const initBlock of initialMatches) {
    const stmts = initBlock[1]
      .split(/;|\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    execStatements(stmts);
  }

  const vcdSignals: VcdSignal[] = Array.from(signals.entries()).map(([name, info]) => ({
    idCode: varIds.get(name) || "!",
    name,
    scope: [modules[0].name],
    width: info.width,
    varType: "wire",
    changes: signalHistory.get(name) || [],
  }));

  const vcdDoc: VcdDocument = {
    timescale: "1ns",
    version: "SiliconLab Educational Verilog Simulator",
    signals: vcdSignals,
    endTime: Math.max(simTime, 10),
    errors: [],
  };

  return {
    success: true,
    stdout,
    errors,
    warnings,
    vcdText: serializeVcd(vcdDoc),
    vcdDoc,
    parsedModules,
    engineLabel: "Built-in Educational Verilog Evaluator (for full IEEE-1364/SV connect Icarus/Verilator backend)",
  };
}

function parseVerilogNumber(s: string): number | null {
  const b = s.match(/^\d+'b([01_]+)$/i);
  if (b) return parseInt(b[1].replace(/_/g, ""), 2);
  const h = s.match(/^\d+'h([0-9a-f_]+)$/i);
  if (h) return parseInt(h[1].replace(/_/g, ""), 16);
  const d = s.match(/^(?:\d+'d)?(\d+)$/i);
  if (d) return parseInt(d[1], 10);
  return null;
}
