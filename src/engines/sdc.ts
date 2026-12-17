export interface ParsedClock {
  name: string;
  periodNs: number;
  frequencyMHz: number;
  riseEdgeNs: number;
  fallEdgeNs: number;
  dutyCyclePct: number;
  target: string;
  targetPorts: string[];
  isGenerated?: boolean;
  isVirtual?: boolean;
  hasAddFlag?: boolean;
  sourceClock?: string;
  divideBy?: number;
  multiplyBy?: number;
  line: number;
  raw: string;
}

export interface ClockHistoryEntry extends ParsedClock {
  active: boolean;
  replacedByLine?: number;
}

export interface SdcDiagnostic {
  line: number;
  severity: "error" | "warning" | "info";
  category: "syntax" | "design" | "semantic" | "security" | "info";
  message: string;
  suggestion?: string;
}

export interface SdcParseResult {
  clocks: ParsedClock[];
  clockHistory: ClockHistoryEntry[];
  commandsFound: { line: number; command: string; raw: string }[];
  diagnostics: SdcDiagnostic[];
  syntaxValid: boolean;
  designValid: boolean;
  valid: boolean;
}

const KNOWN_SDC_COMMANDS = new Set([
  "create_clock",
  "create_generated_clock",
  "set_input_delay",
  "set_output_delay",
  "set_clock_uncertainty",
  "set_clock_latency",
  "set_clock_transition",
  "set_clock_groups",
  "set_false_path",
  "set_multicycle_path",
  "set_max_delay",
  "set_min_delay",
  "set_load",
  "set_driving_cell",
  "set_input_transition",
  "set_max_transition",
  "set_max_capacitance",
  "set_max_fanout",
  "set_case_analysis",
  "set_disable_timing",
  "get_ports",
  "get_pins",
  "get_cells",
  "get_clocks",
  "get_nets",
  "all_inputs",
  "all_outputs",
  "all_clocks",
  "set_units",
  "current_design",
]);

const UNSAFE_TCL_PATTERN =
  /(?:^|[\s;\[{])(exec|open|close|read|puts|file|socket|http|load|unload|package|source|cd|pwd|glob|exit|interp|after|vwait|fconfigure|fcopy|flush|seek|tell|chan|encoding|registry|dde|auto_load|eval|uplevel)\b|\$::?env\b|\benv\s*\(|\||`/i;

function cleanNum(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Number(val.toPrecision(12));
}

/**
 * Extracts top-level Verilog port names from a module definition (excluding testbenches).
 */
export function extractVerilogPorts(verilog: string, topModule?: string): string[] {
  const dutOnly = verilog
    .replace(/module\s+(?:tb|testbench[a-zA-Z0-9_]*)\b[\s\S]*?endmodule/gi, "")
    .trim();
  const source = dutOnly || verilog;
  const escapedTop = topModule ? topModule.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "[a-zA-Z_][a-zA-Z0-9_]*";
  const modMatch = source.match(new RegExp(`module\\s+${escapedTop}\\s*\\(([\\s\\S]*?)\\)\\s*;`));
  const header = modMatch ? modMatch[1] : "";
  if (!header) return [];

  const noComments = header.replace(/\/\/[^\n]*/g, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const ports = new Set<string>();
  for (const part of noComments.split(",")) {
    const cleaned = part
      .replace(/\[[^\]]+\]/g, " ")
      .replace(/\b(input|output|inout|wire|reg|logic|signed|unsigned)\b/g, " ")
      .trim();
    const tokens = cleaned.split(/\s+/).filter(Boolean);
    const name = tokens[tokens.length - 1];
    if (name && /^[a-zA-Z_][a-zA-Z0-9_]*$/.test(name)) {
      ports.add(name);
    }
  }
  return Array.from(ports);
}

/**
 * Validates an SDC script for unsafe Tcl escape commands before execution.
 */
export function validateSdcSecurity(script: string): SdcDiagnostic[] {
  const diags: SdcDiagnostic[] = [];
  const lines = script.split(/\r?\n/);
  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const match = trimmed.match(UNSAFE_TCL_PATTERN);
    if (match) {
      const token = match[1] || match[0].trim();
      diags.push({
        line: lineNum,
        severity: "error",
        category: "security",
        message: `Security policy rejected unsafe Tcl construct '${token}' on line ${lineNum}.`,
        suggestion:
          "Only safe SDC constraint commands (create_clock, set_input_delay, etc.) are allowed. Shell, file I/O, and network commands are blocked.",
      });
    }
  });
  return diags;
}

function matchPortPattern(pattern: string, designPorts: string[]): string[] {
  const clean = pattern.replace(/\[[^\]]*\]$/, ""); // allow bus bit selection count[0]
  if (clean.includes("*") || clean.includes("?")) {
    const regexStr = "^" + clean.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$";
    const re = new RegExp(regexStr);
    return designPorts.filter((p) => re.test(p));
  }
  return designPorts.filter((p) => p === clean);
}

function extractGetPortsArgs(line: string): { rawCollection: string; ports: string[]; isEmpty: boolean }[] {
  const results: { rawCollection: string; ports: string[]; isEmpty: boolean }[] = [];
  const re = /\[get_ports([^\]]*)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line)) !== null) {
    const inner = m[1].replace(/[{}]/g, " ").trim();
    const tokens = inner ? inner.split(/\s+/).filter(Boolean) : [];
    results.push({
      rawCollection: m[0],
      ports: tokens,
      isEmpty: tokens.length === 0,
    });
  }
  return results;
}

export function parseSdc(script: string, designPorts?: string[]): SdcParseResult {
  const lines = script.split(/\r?\n/);
  const clocks: ParsedClock[] = [];
  const clockHistory: ClockHistoryEntry[] = [];
  const commandsFound: { line: number; command: string; raw: string }[] = [];
  const diagnostics: SdcDiagnostic[] = [];

  // Security validation first
  const securityDiags = validateSdcSecurity(script);
  diagnostics.push(...securityDiags);

  const nonCommentLines = lines.filter((l) => {
    const t = l.trim();
    return t.length > 0 && !t.startsWith("#");
  });

  if (nonCommentLines.length === 0) {
    diagnostics.push({
      line: 1,
      severity: "error",
      category: "syntax",
      message: "SDC editor is empty. No constraints to evaluate or apply.",
      suggestion: "Enter a constraint such as: create_clock -name clk -period 10 [get_ports clk]",
    });
    return {
      clocks: [],
      clockHistory: [],
      commandsFound: [],
      diagnostics,
      syntaxValid: false,
      designValid: false,
      valid: false,
    };
  }

  lines.forEach((rawLine, idx) => {
    const lineNum = idx + 1;
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) return;

    // Skip further parsing if security already flagged this line
    if (securityDiags.some((d) => d.line === lineNum)) return;

    // Check unbalanced braces or brackets
    if (!hasBalancedDelimiters(trimmed)) {
      diagnostics.push({
        line: lineNum,
        severity: "error",
        category: "syntax",
        message: `Unbalanced brackets '[' / ']' or braces '{' / '}' on line ${lineNum}.`,
        suggestion: "Verify every '[get_ports ...]' and '-waveform {0 5}' has matching delimiters.",
      });
      return;
    }

    const tokens = tokenizeSdcLine(trimmed);
    if (tokens.length === 0) return;

    const cmd = tokens[0];
    commandsFound.push({ line: lineNum, command: cmd, raw: trimmed });

    if (!KNOWN_SDC_COMMANDS.has(cmd)) {
      diagnostics.push({
        line: lineNum,
        severity: "error",
        category: "syntax",
        message: `Unknown or unsupported SDC command '${cmd}'.`,
        suggestion: "Check spelling or open the SDC Command Reference below to view all 26 supported commands.",
      });
      return;
    }

    // Validate any [get_ports ...] collections on this line
    const portCollections = extractGetPortsArgs(trimmed);
    let lineHasPortError = false;
    const matchedLinePorts: string[] = [];

    for (const col of portCollections) {
      if (col.isEmpty) {
        diagnostics.push({
          line: lineNum,
          severity: "error",
          category: "design",
          message: `Empty port collection '${col.rawCollection}' on line ${lineNum}.`,
          suggestion: designPorts?.length
            ? `Specify a valid port from the selected design: ${designPorts.join(", ")}.`
            : "Specify a port name inside [get_ports <port_name>].",
        });
        lineHasPortError = true;
      } else if (designPorts && designPorts.length > 0) {
        for (const p of col.ports) {
          const matches = matchPortPattern(p, designPorts);
          if (matches.length === 0) {
            diagnostics.push({
              line: lineNum,
              severity: "error",
              category: "design",
              message: `Port '${p}' was not found in the selected hardware design. Available ports: ${designPorts.join(", ")}.`,
              suggestion: `Replace '${p}' with an existing port from the selected design (for example '${designPorts[0]}').`,
            });
            lineHasPortError = true;
          } else {
            matchedLinePorts.push(...matches);
          }
        }
      } else {
        matchedLinePorts.push(...col.ports);
      }
    }

    if (cmd === "create_clock") {
      const periodStr = getFlagValue(tokens, "-period");
      const nameStr = getFlagValue(tokens, "-name");
      const waveformStr = getFlagValue(tokens, "-waveform");
      const target = extractTarget(trimmed) || "virtual_clock";
      const isVirtual = target === "virtual_clock";

      if (periodStr === undefined) {
        diagnostics.push({
          line: lineNum,
          severity: "error",
          category: "syntax",
          message: "create_clock is missing the required '-period <ns>' argument.",
          suggestion: "Add '-period 10' to specify a 10 ns clock cycle (100 MHz).",
        });
        return;
      }

      const periodNs = Number(periodStr);
      if (isNaN(periodNs) || !Number.isFinite(periodNs) || periodNs <= 0) {
        diagnostics.push({
          line: lineNum,
          severity: "error",
          category: "syntax",
          message: `Invalid clock period '${periodStr}'. Period must be a strictly positive number (> 0 ns).`,
          suggestion: "Use a positive period in nanoseconds, e.g. '-period 10' for 100 MHz.",
        });
        return;
      }

      let riseEdgeNs = 0;
      let fallEdgeNs = cleanNum(periodNs / 2);

      if (waveformStr !== undefined) {
        const cleanedWf = waveformStr.replace(/[{}]/g, "").trim();
        const edgeTokens = cleanedWf ? cleanedWf.split(/\s+/) : [];
        const edges = edgeTokens.map(Number);
        if (
          edgeTokens.length !== 2 ||
          edges.some((n) => isNaN(n) || !Number.isFinite(n)) ||
          edges[0] < 0 ||
          edges[1] <= edges[0] ||
          edges[1] > periodNs
        ) {
          diagnostics.push({
            line: lineNum,
            severity: "error",
            category: "syntax",
            message: `Invalid -waveform '${waveformStr}'. Expected two ascending numbers {rise fall} within [0, ${cleanNum(periodNs)}] ns.`,
            suggestion: `Use e.g. -waveform {0 ${cleanNum(periodNs / 2)}} for 50% duty cycle or -waveform {0 ${cleanNum(periodNs * 0.3)}} for 30%.`,
          });
          return;
        }
        riseEdgeNs = cleanNum(edges[0]);
        fallEdgeNs = cleanNum(edges[1]);
      }

      // If port collection failed design validation, do NOT emit a fake active verified clock
      if (lineHasPortError) {
        return;
      }

      const clockName =
        nameStr ||
        (portCollections[0]?.ports[0] ? portCollections[0].ports[0] : `clk_${lineNum}`);
      const dutyCyclePct = cleanNum(((fallEdgeNs - riseEdgeNs) / periodNs) * 100);
      const frequencyMHz = cleanNum(1000 / periodNs);
      const hasAddFlag = tokens.includes("-add");

      const newClock: ParsedClock = {
        name: clockName,
        periodNs: cleanNum(periodNs),
        frequencyMHz,
        riseEdgeNs,
        fallEdgeNs,
        dutyCyclePct,
        target,
        targetPorts: matchedLinePorts,
        isVirtual,
        hasAddFlag,
        line: lineNum,
        raw: trimmed,
      };

      // OpenSTA clock replacement semantics:
      // 1) A create_clock with the same -name ALWAYS replaces the previous clock of that name.
      // 2) Without -add, a create_clock on the same target port replaces existing clocks on that port.
      // 3) With -add and a unique -name, both clocks co-exist on the target port.
      const replacedIndices: number[] = [];
      clocks.forEach((existing, i) => {
        const sameName = existing.name === clockName;
        const sameTarget = !isVirtual && !existing.isVirtual && existing.target === target;
        if (sameName || (sameTarget && !hasAddFlag)) {
          replacedIndices.push(i);
        }
      });

      if (replacedIndices.length > 0) {
        const prevClocks = replacedIndices.map((i) => clocks[i]);
        // Mark replaced entries in clockHistory
        for (const prev of prevClocks) {
          const histItem = clockHistory.find((h) => h.line === prev.line && h.name === prev.name && h.active);
          if (histItem) {
            histItem.active = false;
            histItem.replacedByLine = lineNum;
          }
          diagnostics.push({
            line: lineNum,
            severity: "warning",
            category: "semantic",
            message: `Duplicate clock definition on line ${lineNum} replaced '${prev.name}' from line ${prev.line} (${prev.periodNs} ns / ${prev.frequencyMHz} MHz). Active effective constraint is now '${clockName}': ${newClock.periodNs} ns (${newClock.frequencyMHz} MHz).`,
            suggestion:
              prev.name !== clockName
                ? `Add '-add' if you intentionally want multiple clocks on ${target}.`
                : `Remove the earlier create_clock on line ${prev.line}, or use a distinct -name with '-add' for multi-clock analysis.`,
          });
        }
        // Remove replaced entries from active clocks
        for (let idx = replacedIndices.length - 1; idx >= 0; idx--) {
          clocks.splice(replacedIndices[idx], 1);
        }
      } else if (hasAddFlag && clocks.some((c) => c.target === target && !isVirtual)) {
        diagnostics.push({
          line: lineNum,
          severity: "info",
          category: "semantic",
          message: `Multi-clock '-add' active: '${clockName}' (${newClock.periodNs} ns / ${newClock.frequencyMHz} MHz) co-exists on ${target}.`,
          suggestion: "Consider adding set_clock_groups -physically_exclusive if both clocks cannot run simultaneously.",
        });
      }

      clocks.push(newClock);
      clockHistory.push({ ...newClock, active: true });
    } else if (cmd === "create_generated_clock") {
      const nameStr = getFlagValue(tokens, "-name") || `gen_clk_${lineNum}`;
      const sourceStr = getFlagValue(tokens, "-source");
      const divStr = getFlagValue(tokens, "-divide_by");
      const multStr = getFlagValue(tokens, "-multiply_by");
      const target = extractTarget(trimmed) || "gen_pin";

      if (!sourceStr) {
        diagnostics.push({
          line: lineNum,
          severity: "error",
          category: "syntax",
          message: "create_generated_clock requires -source <master_clock_pin_or_port>.",
          suggestion: "Specify '-source [get_ports clk]'.",
        });
        return;
      }

      const div = divStr ? Number(divStr) : 1;
      const mult = multStr ? Number(multStr) : 1;
      if ((divStr && (isNaN(div) || div <= 0)) || (multStr && (isNaN(mult) || mult <= 0))) {
        diagnostics.push({
          line: lineNum,
          severity: "error",
          category: "syntax",
          message: "-divide_by and -multiply_by must be positive numbers.",
        });
        return;
      }

      if (lineHasPortError) return;

      const master = clocks[0];
      const basePeriod = master ? master.periodNs : 10;
      const periodNs = cleanNum((basePeriod * div) / mult);
      const genClk: ParsedClock = {
        name: nameStr,
        periodNs,
        frequencyMHz: cleanNum(1000 / periodNs),
        riseEdgeNs: 0,
        fallEdgeNs: cleanNum(periodNs / 2),
        dutyCyclePct: 50,
        target,
        targetPorts: matchedLinePorts,
        isGenerated: true,
        sourceClock: sourceStr,
        divideBy: div,
        multiplyBy: mult,
        line: lineNum,
        raw: trimmed,
      };
      clocks.push(genClk);
      clockHistory.push({ ...genClk, active: true });
    } else if (cmd === "set_false_path") {
      if (!tokens.includes("-from") && !tokens.includes("-to") && !tokens.includes("-through")) {
        diagnostics.push({
          line: lineNum,
          severity: "warning",
          category: "semantic",
          message: "Blanket set_false_path without -from/-to/-through can dangerously mask real timing violations!",
          suggestion: "Always scope false paths explicitly, e.g. '-from [get_clocks clkA] -to [get_clocks clkB]'.",
        });
      } else {
        diagnostics.push({
          line: lineNum,
          severity: "info",
          category: "semantic",
          message: "Verify CDC synchronizers exist in RTL before declaring a false path across clock domains.",
        });
      }
    } else if (cmd === "set_multicycle_path") {
      const hasHold = tokens.includes("-hold");
      const valToken = tokens.find((t) => /^\d+$/.test(t));
      if (!hasHold && valToken && Number(valToken) > 1) {
        diagnostics.push({
          line: lineNum,
          severity: "warning",
          category: "semantic",
          message: `Setup multicycle of ${valToken} specified without a companion '-hold ${Number(valToken) - 1}' constraint.`,
          suggestion: `In standard STA, add: set_multicycle_path -hold ${Number(valToken) - 1} with the same -from/-to.`,
        });
      }
    } else if (cmd === "set_input_delay" || cmd === "set_output_delay") {
      const clkRef = getFlagValue(tokens, "-clock");
      if (!clkRef) {
        diagnostics.push({
          line: lineNum,
          severity: "warning",
          category: "semantic",
          message: `${cmd} should specify -clock <clock_name> so STA knows which launch/capture edge to reference.`,
          suggestion: "Add '-clock [get_clocks clk]' or '-clock clk'.",
        });
      } else {
        const cleanClk = clkRef.replace(/\[get_clocks\s+|\]|{|}/g, "").trim();
        if (clocks.length > 0 && cleanClk && !clocks.some((c) => c.name === cleanClk)) {
          diagnostics.push({
            line: lineNum,
            severity: "warning",
            category: "semantic",
            message: `${cmd} references clock '${cleanClk}' which is not yet defined above line ${lineNum}.`,
            suggestion: `Define 'create_clock -name ${cleanClk} ...' before using it, or reference an existing clock (${clocks.map((c) => c.name).join(", ")}).`,
          });
        }
      }
    }
  });

  diagnostics.push({
    line: 0,
    severity: "info",
    category: "info",
    message: "Reminder: SDC defines timing constraints for EDA tools; it does not physically generate clock hardware.",
  });

  const syntaxValid = !diagnostics.some(
    (d) => d.severity === "error" && (d.category === "syntax" || d.category === "security")
  );
  const designValid = !diagnostics.some(
    (d) => d.severity === "error" && d.category === "design"
  );

  return {
    clocks,
    clockHistory,
    commandsFound,
    diagnostics,
    syntaxValid,
    designValid,
    valid: syntaxValid && designValid,
  };
}

function hasBalancedDelimiters(line: string): boolean {
  let square = 0;
  let curly = 0;
  for (const ch of line) {
    if (ch === "[") square++;
    else if (ch === "]") square--;
    else if (ch === "{") curly++;
    else if (ch === "}") curly--;
    if (square < 0 || curly < 0) return false;
  }
  return square === 0 && curly === 0;
}

function tokenizeSdcLine(line: string): string[] {
  const tokens: string[] = [];
  let i = 0;
  while (i < line.length) {
    while (i < line.length && /\s/.test(line[i])) i++;
    if (i >= line.length) break;
    if (line[i] === "{") {
      const end = line.indexOf("}", i);
      if (end === -1) {
        tokens.push(line.slice(i));
        break;
      }
      tokens.push(line.slice(i, end + 1));
      i = end + 1;
    } else if (line[i] === "[") {
      let depth = 0;
      const start = i;
      while (i < line.length) {
        if (line[i] === "[") depth++;
        else if (line[i] === "]") {
          depth--;
          if (depth === 0) {
            i++;
            break;
          }
        }
        i++;
      }
      tokens.push(line.slice(start, i));
    } else {
      const start = i;
      while (i < line.length && !/\s/.test(line[i])) i++;
      tokens.push(line.slice(start, i));
    }
  }
  return tokens;
}

function getFlagValue(tokens: string[], flag: string): string | undefined {
  const idx = tokens.indexOf(flag);
  if (idx !== -1 && idx + 1 < tokens.length) {
    return tokens[idx + 1];
  }
  return undefined;
}

function extractTarget(line: string): string | undefined {
  const match = line.match(/\[(get_ports|get_pins|get_cells|get_clocks|get_nets)\s*[^\]]*\]/);
  return match ? match[0] : undefined;
}

export function formatSdcScript(script: string): string {
  return (
    script
      .split(/\r?\n/)
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return "";
        if (trimmed.startsWith("#")) return trimmed;
        return trimmed.replace(/\s+/g, " ");
      })
      .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
      .join("\n")
      .trim() + "\n"
  );
}
