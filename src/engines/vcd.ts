export interface VcdSignal {
  idCode: string;
  name: string;
  scope: string[];
  width: number;
  varType: string;
  changes: { time: number; value: string }[];
}

export interface VcdDocument {
  timescale: string;
  date?: string;
  version?: string;
  signals: VcdSignal[];
  endTime: number;
  errors: string[];
}

/**
 * Genuine IEEE-1364 VCD (Value Change Dump) parser.
 */
export function parseVcd(content: string): VcdDocument {
  const signalsById = new Map<string, VcdSignal[]>();
  const allSignals: VcdSignal[] = [];
  const scopeStack: string[] = [];
  const errors: string[] = [];
  let timescale = "1ns";
  let date = "";
  let version = "";
  let currentTime = 0;
  let endTime = 0;
  let inHeader = true;

  // Tokenize preserving whitespace splits
  const lines = content.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    if (inHeader) {
      if (line.startsWith("$timescale")) {
        const inline = line.replace("$timescale", "").replace("$end", "").trim();
        timescale = inline || (lines[i + 1] ? lines[i + 1].replace("$end", "").trim() : "1ns");
      } else if (line.startsWith("$date")) {
        date = line.replace("$date", "").replace("$end", "").trim();
      } else if (line.startsWith("$version")) {
        version = line.replace("$version", "").replace("$end", "").trim();
      } else if (line.startsWith("$scope")) {
        const parts = line.split(/\s+/);
        if (parts.length >= 3) scopeStack.push(parts[2]);
      } else if (line.startsWith("$upscope")) {
        scopeStack.pop();
      } else if (line.startsWith("$var")) {
        // $var wire 1 ! clk $end  OR  $var reg 8 " count [7:0] $end
        const parts = line.replace("$end", "").trim().split(/\s+/);
        if (parts.length >= 5) {
          const varType = parts[1];
          const width = Math.max(1, parseInt(parts[2], 10) || 1);
          const idCode = parts[3];
          const name = parts.slice(4).join("");
          const sig: VcdSignal = {
            idCode,
            name,
            scope: [...scopeStack],
            width,
            varType,
            changes: [],
          };
          allSignals.push(sig);
          if (!signalsById.has(idCode)) signalsById.set(idCode, []);
          signalsById.get(idCode)!.push(sig);
        }
      } else if (line.startsWith("$enddefinitions")) {
        inHeader = false;
      }
      continue;
    }

    // Value change section
    if (line.startsWith("$dumpvars") || line.startsWith("$end") || line.startsWith("$comment")) {
      continue;
    }
    if (line.startsWith("#")) {
      const t = Number(line.slice(1).trim());
      if (Number.isFinite(t)) {
        currentTime = t;
        if (t > endTime) endTime = t;
      }
      continue;
    }

    // Multi-token line support (e.g., inside $dumpvars or compact lines)
    const tokens = line.split(/\s+/);
    let idx = 0;
    while (idx < tokens.length) {
      const tok = tokens[idx];
      if (tok === "$dumpvars" || tok === "$end") {
        idx++;
        continue;
      }
      if (tok.startsWith("#")) {
        const t = Number(tok.slice(1));
        if (Number.isFinite(t)) {
          currentTime = t;
          if (t > endTime) endTime = t;
        }
        idx++;
        continue;
      }
      if (tok.startsWith("b") || tok.startsWith("B") || tok.startsWith("r") || tok.startsWith("R")) {
        const val = tok.slice(1).toUpperCase();
        const idCode = tokens[idx + 1];
        if (idCode && signalsById.has(idCode)) {
          for (const sig of signalsById.get(idCode)!) {
            sig.changes.push({ time: currentTime, value: val });
          }
        }
        idx += 2;
      } else {
        // Scalar: e.g. 0!, 1!, x!, z!
        const val = tok[0].toUpperCase();
        const idCode = tok.slice(1);
        if (signalsById.has(idCode)) {
          for (const sig of signalsById.get(idCode)!) {
            sig.changes.push({ time: currentTime, value: val });
          }
        }
        idx++;
      }
    }
  }

  if (allSignals.length === 0) {
    errors.push("No $var signal definitions found in VCD file.");
  }

  return {
    timescale,
    date,
    version,
    signals: allSignals,
    endTime: Math.max(endTime, 1),
    errors,
  };
}

export function getSignalValueAt(signal: VcdSignal, time: number): string {
  if (signal.changes.length === 0) return "X";
  let latest = signal.changes[0].value;
  for (let i = 0; i < signal.changes.length; i++) {
    if (signal.changes[i].time <= time) {
      latest = signal.changes[i].value;
    } else {
      break;
    }
  }
  return latest;
}

export function formatBusValue(raw: string, width: number, radix: "bin" | "dec" | "hex"): string {
  if (width === 1) return raw;
  const padded = raw.padStart(width, raw[0] === "X" || raw[0] === "Z" ? raw[0] : "0");
  if (radix === "bin") return `${width}'b${padded}`;
  if (/[XZxz]/.test(padded)) return `${width}'b${padded}`;
  const num = parseInt(padded, 2);
  if (radix === "dec") return `${num}`;
  return `0x${num.toString(16).toUpperCase().padStart(Math.ceil(width / 4), "0")}`;
}

export function serializeVcd(doc: VcdDocument): string {
  const out: string[] = [];
  out.push(`$date\n  ${doc.date || new Date().toISOString()}\n$end`);
  out.push(`$version\n  ${doc.version || "SiliconLab Simulator"}\n$end`);
  out.push(`$timescale ${doc.timescale} $end`);
  out.push(`$scope module top $end`);
  for (const s of doc.signals) {
    out.push(`$var ${s.varType || "wire"} ${s.width} ${s.idCode} ${s.name} $end`);
  }
  out.push(`$upscope $end`);
  out.push(`$enddefinitions $end`);

  const eventsByTime = new Map<number, { sig: VcdSignal; value: string }[]>();
  for (const s of doc.signals) {
    for (const c of s.changes) {
      if (!eventsByTime.has(c.time)) eventsByTime.set(c.time, []);
      eventsByTime.get(c.time)!.push({ sig: s, value: c.value });
    }
  }

  const sortedTimes = Array.from(eventsByTime.keys()).sort((a, b) => a - b);
  for (const t of sortedTimes) {
    out.push(`#${t}`);
    for (const ev of eventsByTime.get(t)!) {
      if (ev.sig.width === 1) {
        out.push(`${ev.value.toLowerCase()}${ev.sig.idCode}`);
      } else {
        out.push(`b${ev.value.toLowerCase()} ${ev.sig.idCode}`);
      }
    }
  }
  return out.join("\n");
}
