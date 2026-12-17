import { generateGdsiiBinary, type GdsRect } from "./gdsii";
import { parseSdc } from "./sdc";

export interface NetlistPort {
  name: string;
  direction: "input" | "output" | "inout";
  bits: number[];
}

export interface NetlistCell {
  id: string;
  type: string;
  isSequential: boolean;
  areaUm2: number;
  delayNs: number;
  connections: Record<string, number[]>;
  portDirections: Record<string, "input" | "output" | "inout">;
}

export interface NetlistGraph {
  topModule: string;
  ports: NetlistPort[];
  cells: NetlistCell[];
  nets: { bitId: number; driverCellId: string; driverPort: string; loads: { cellId: string; port: string }[] }[];
  totalAreaUm2: number;
  cellCounts: Record<string, number>;
}

export interface TimingPathReport {
  startpoint: string;
  endpoint: string;
  logicLevels: number;
  cellPath: string[];
  tClkToQNs: number;
  tCombNs: number;
  tSetupNs: number;
  clockName: string;
  clockPeriodNs: number;
  arrivalNs: number;
  requiredNs: number;
  slackNs: number;
  met: boolean;
}

export interface PlacedCellRect {
  cellId: string;
  type: string;
  isSequential: boolean;
  row: number;
  xUm: number;
  yUm: number;
  wUm: number;
  hUm: number;
}

export interface RoutedWireSegment {
  netId: number;
  layer: "metal1" | "metal2" | "metal3";
  x1Um: number;
  y1Um: number;
  x2Um: number;
  y2Um: number;
  isClock?: boolean;
}

export interface PhysicalLayoutResult {
  engineLabel: string;
  dieWidthUm: number;
  dieHeightUm: number;
  coreWidthUm: number;
  coreHeightUm: number;
  utilizationPct: number;
  placedCells: PlacedCellRect[];
  wires: RoutedWireSegment[];
  ctsTrunk: RoutedWireSegment[];
  gdsRects: GdsRect[];
  gdsBase64: string;
  gdsByteLength: number;
}

// Physical widths & Liberty delays matching pdk/edu_45nm/edu_45nm.lib & edu_45nm.lef
const CELL_LIBRARY_META: Record<
  string,
  { area: number; widthUm: number; delayNs: number; seq?: boolean }
> = {
  INV_X1: { area: 0.532, widthUm: 0.38, delayNs: 0.032 },
  BUF_X1: { area: 0.798, widthUm: 0.57, delayNs: 0.052 },
  NAND2_X1: { area: 0.798, widthUm: 0.57, delayNs: 0.048 },
  NOR2_X1: { area: 0.798, widthUm: 0.57, delayNs: 0.058 },
  AND2_X1: { area: 1.064, widthUm: 0.76, delayNs: 0.071 },
  OR2_X1: { area: 1.064, widthUm: 0.76, delayNs: 0.075 },
  XOR2_X1: { area: 1.596, widthUm: 1.14, delayNs: 0.098 },
  MUX2_X1: { area: 1.862, widthUm: 1.33, delayNs: 0.105 },
  DFF_X1: { area: 4.522, widthUm: 3.23, delayNs: 0.14, seq: true },
};

interface YosysJsonModule {
  ports?: Record<string, { direction: "input" | "output" | "inout"; bits: (number | string)[] }>;
  cells?: Record<
    string,
    {
      type: string;
      port_directions?: Record<string, "input" | "output" | "inout">;
      connections?: Record<string, (number | string)[]>;
    }
  >;
}

export function parseYosysNetlistJson(jsonText: string): NetlistGraph {
  const raw = JSON.parse(jsonText) as { modules?: Record<string, YosysJsonModule> };
  const modules = raw.modules || {};
  const moduleNames = Object.keys(modules);
  if (moduleNames.length === 0) {
    throw new Error("Yosys JSON contains no modules.");
  }

  // Pick top module (prefer non-testbench module or first module)
  const topModule = moduleNames.find((n) => !/^(tb|testbench)/i.test(n)) || moduleNames[0];
  const mod = modules[topModule];

  const ports: NetlistPort[] = Object.entries(mod.ports || {}).map(([name, info]) => ({
    name,
    direction: info.direction,
    bits: (info.bits || []).map((b) => (typeof b === "number" ? b : -1)),
  }));

  const cellCounts: Record<string, number> = {};
  let totalAreaUm2 = 0;

  const cells: NetlistCell[] = Object.entries(mod.cells || {}).map(([id, c]) => {
    const cleanType = c.type.replace(/^\\/, "");
    const meta = CELL_LIBRARY_META[cleanType] || { area: 1.0, widthUm: 0.76, delayNs: 0.06 };
    const isSeq = Boolean(meta.seq || /DFF/i.test(cleanType));
    cellCounts[cleanType] = (cellCounts[cleanType] || 0) + 1;
    totalAreaUm2 += meta.area;

    const conns: Record<string, number[]> = {};
    for (const [pName, bits] of Object.entries(c.connections || {})) {
      conns[pName] = bits.map((b) => (typeof b === "number" ? b : -1));
    }

    return {
      id: id.replace(/^\\/, ""),
      type: cleanType,
      isSequential: isSeq,
      areaUm2: meta.area,
      delayNs: meta.delayNs,
      connections: conns,
      portDirections: c.port_directions || {},
    };
  });

  // Build driver -> load net graph
  const bitDriver = new Map<number, { cellId: string; port: string }>();
  const bitLoads = new Map<number, { cellId: string; port: string }[]>();

  for (const p of ports) {
    if (p.direction === "input") {
      p.bits.forEach((b) => {
        if (b > 1) bitDriver.set(b, { cellId: `PORT:${p.name}`, port: p.name });
      });
    } else if (p.direction === "output") {
      p.bits.forEach((b) => {
        if (b > 1) {
          if (!bitLoads.has(b)) bitLoads.set(b, []);
          bitLoads.get(b)!.push({ cellId: `PORT:${p.name}`, port: p.name });
        }
      });
    }
  }

  for (const cell of cells) {
    for (const [pName, bits] of Object.entries(cell.connections)) {
      const dir = cell.portDirections[pName] || (pName === "Y" || pName === "Z" || pName === "ZN" || pName === "Q" ? "output" : "input");
      for (const b of bits) {
        if (b <= 1) continue;
        if (dir === "output") {
          bitDriver.set(b, { cellId: cell.id, port: pName });
        } else {
          if (!bitLoads.has(b)) bitLoads.set(b, []);
          bitLoads.get(b)!.push({ cellId: cell.id, port: pName });
        }
      }
    }
  }

  const nets = Array.from(bitDriver.entries()).map(([bitId, drv]) => ({
    bitId,
    driverCellId: drv.cellId,
    driverPort: drv.port,
    loads: bitLoads.get(bitId) || [],
  }));

  return { topModule, ports, cells, nets, totalAreaUm2, cellCounts };
}

/**
 * Computes static timing paths across the real synthesized Yosys netlist using edu_45nm.lib cell delays
 * and the user's parsed SDC clock constraint.
 */
export function analyzeNetlistTiming(graph: NetlistGraph, sdcText: string): {
  sdcClocks: ReturnType<typeof parseSdc>["clocks"];
  sdcDiagnostics: ReturnType<typeof parseSdc>["diagnostics"];
  paths: TimingPathReport[];
  wnsNs: number;
  tnsNs: number;
  maxFreqMHz: number;
} {
  const sdc = parseSdc(sdcText);
  const primaryClk = sdc.clocks[0];
  const clockName = primaryClk?.name || "unconstrained_default_10ns";
  const clockPeriodNs = primaryClk?.periodNs || 10.0;

  // Build adjacency for combinational delay search from every startpoint (Input Port or DFF Q)
  const adj = new Map<string, string[]>();
  const cellMap = new Map(graph.cells.map((c) => [c.id, c]));

  for (const net of graph.nets) {
    if (!adj.has(net.driverCellId)) adj.set(net.driverCellId, []);
    for (const ld of net.loads) {
      adj.get(net.driverCellId)!.push(ld.cellId);
    }
  }

  const startpoints: string[] = [
    ...graph.ports.filter((p) => p.direction === "input").map((p) => `PORT:${p.name}`),
    ...graph.cells.filter((c) => c.isSequential).map((c) => c.id),
  ];

  const paths: TimingPathReport[] = [];

  for (const sp of startpoints) {
    const startCell = cellMap.get(sp);
    const tClkToQ = startCell?.isSequential ? startCell.delayNs : 0.0;

    // Bounded DFS to endpoints (Output ports or DFF D pins)
    const stack: { node: string; combDelay: number; levels: number; trail: string[] }[] = [];
    for (const next of adj.get(sp) || []) {
      stack.push({ node: next, combDelay: 0, levels: 0, trail: [] });
    }

    let bestPath: { endpoint: string; combDelay: number; levels: number; trail: string[] } | null = null;
    const visitedCount = new Map<string, number>();

    while (stack.length > 0) {
      const curr = stack.pop()!;
      const visits = (visitedCount.get(curr.node) || 0) + 1;
      if (visits > 8 || curr.trail.length > 30) continue;
      visitedCount.set(curr.node, visits);

      const cell = cellMap.get(curr.node);
      if (curr.node.startsWith("PORT:") || cell?.isSequential) {
        if (!bestPath || curr.combDelay > bestPath.combDelay) {
          bestPath = {
            endpoint: curr.node,
            combDelay: curr.combDelay,
            levels: curr.levels,
            trail: curr.trail,
          };
        }
        continue;
      }

      if (cell) {
        const nextComb = curr.combDelay + cell.delayNs + 0.015; // +15ps nominal net estimate
        const nextTrail = [...curr.trail, `${cell.id}(${cell.type})`];
        for (const nxt of adj.get(curr.node) || []) {
          stack.push({
            node: nxt,
            combDelay: nextComb,
            levels: curr.levels + 1,
            trail: nextTrail,
          });
        }
      }
    }

    if (bestPath) {
      const tSetup = 0.085;
      const uncertainty = 0.15;
      const arrivalNs = tClkToQ + bestPath.combDelay;
      const requiredNs = clockPeriodNs - tSetup - uncertainty;
      const slackNs = requiredNs - arrivalNs;
      paths.push({
        startpoint: sp,
        endpoint: bestPath.endpoint,
        logicLevels: bestPath.levels,
        cellPath: bestPath.trail,
        tClkToQNs: tClkToQ,
        tCombNs: bestPath.combDelay,
        tSetupNs: tSetup,
        clockName,
        clockPeriodNs,
        arrivalNs,
        requiredNs,
        slackNs,
        met: slackNs >= 0,
      });
    }
  }

  paths.sort((a, b) => a.slackNs - b.slackNs);
  const topPaths = paths.slice(0, 12);
  const worstArrival = topPaths.length > 0 ? Math.max(...topPaths.map((p) => p.arrivalNs + p.tSetupNs + 0.15)) : 0.5;
  const negSlacks = topPaths.filter((p) => p.slackNs < 0);
  const wnsNs = negSlacks.length > 0 ? Math.min(...negSlacks.map((p) => p.slackNs)) : topPaths[0]?.slackNs ?? clockPeriodNs;
  const tnsNs = negSlacks.reduce((s, p) => s + p.slackNs, 0);
  const maxFreqMHz = worstArrival > 0 ? 1000 / worstArrival : 1000;

  return {
    sdcClocks: sdc.clocks,
    sdcDiagnostics: sdc.diagnostics,
    paths: topPaths,
    wnsNs,
    tnsNs,
    maxFreqMHz,
  };
}

/**
 * Deterministic standard-cell row placement, CTS H-tree, Metal1/2/3 routing,
 * and Calma GDSII binary stream generation from the synthesized Yosys netlist.
 */
export function buildEducationalPhysicalLayout(graph: NetlistGraph): PhysicalLayoutResult {
  const targetUtil = 0.7;
  const coreArea = Math.max(25, graph.totalAreaUm2 / targetUtil);
  const rowHeight = 1.4; // FreePDK45 row height
  const approxSide = Math.sqrt(coreArea);
  const numRows = Math.max(3, Math.ceil(approxSide / rowHeight));
  const coreHeightUm = Number((numRows * rowHeight).toFixed(3));
  const coreWidthUm = Number((Math.max(10, coreArea / coreHeightUm)).toFixed(3));
  const margin = 2.0;
  const dieWidthUm = Number((coreWidthUm + 2 * margin).toFixed(3));
  const dieHeightUm = Number((coreHeightUm + 2 * margin).toFixed(3));

  // Place sequential cells first, then combinational cells across rows
  const ordered = [
    ...graph.cells.filter((c) => c.isSequential),
    ...graph.cells.filter((c) => !c.isSequential),
  ];

  const placedCells: PlacedCellRect[] = [];
  let row = 0;
  let cursorX = margin + 0.38;

  for (const cell of ordered) {
    const meta = CELL_LIBRARY_META[cell.type] || { widthUm: 0.76, area: 1.0, delayNs: 0.06 };
    if (cursorX + meta.widthUm > margin + coreWidthUm - 0.38) {
      row = (row + 1) % numRows;
      cursorX = margin + 0.38;
    }
    const yUm = Number((margin + row * rowHeight).toFixed(3));
    placedCells.push({
      cellId: cell.id,
      type: cell.type,
      isSequential: cell.isSequential,
      row,
      xUm: Number(cursorX.toFixed(3)),
      yUm,
      wUm: meta.widthUm,
      hUm: rowHeight,
    });
    cursorX += meta.widthUm + 0.19;
  }

  const placedMap = new Map(placedCells.map((p) => [p.cellId, p]));
  const wires: RoutedWireSegment[] = [];
  const gdsRects: GdsRect[] = [];

  // Layer 64: Die boundary
  gdsRects.push({ layer: 64, x1Um: 0, y1Um: 0, x2Um: dieWidthUm, y2Um: dieHeightUm, label: "DIE" });

  // Power rails (Metal1 horizontal VDD/VSS per row)
  for (let r = 0; r <= numRows; r++) {
    const ry = Number((margin + r * rowHeight).toFixed(3));
    gdsRects.push({
      layer: 11,
      x1Um: margin,
      y1Um: ry - 0.05,
      x2Um: margin + coreWidthUm,
      y2Um: ry + 0.05,
      label: r % 2 === 0 ? "VDD" : "VSS",
    });
  }

  // Cell diffusion, poly gate, and M1 pin geometries
  for (const pc of placedCells) {
    gdsRects.push({
      layer: 1,
      x1Um: pc.xUm + 0.04,
      y1Um: pc.yUm + 0.18,
      x2Um: pc.xUm + pc.wUm - 0.04,
      y2Um: pc.yUm + pc.hUm - 0.18,
      label: pc.cellId,
    });
    gdsRects.push({
      layer: 2,
      x1Um: pc.xUm + pc.wUm * 0.44,
      y1Um: pc.yUm + 0.08,
      x2Um: pc.xUm + pc.wUm * 0.56,
      y2Um: pc.yUm + pc.hUm - 0.08,
    });
    gdsRects.push({
      layer: 11,
      x1Um: pc.xUm + 0.08,
      y1Um: pc.yUm + 0.45,
      x2Um: pc.xUm + pc.wUm - 0.08,
      y2Um: pc.yUm + 0.95,
    });
  }

  // Manhattan L-route wires (Metal1 horizontal + Via1 + Metal2 vertical)
  let trackOffset = 0;
  for (const net of graph.nets.slice(0, 60)) {
    const drv = placedMap.get(net.driverCellId);
    const sx = drv ? drv.xUm + drv.wUm * 0.8 : margin;
    const sy = drv ? drv.yUm + drv.hUm * 0.5 : margin + (trackOffset % numRows) * rowHeight + 0.7;

    for (const ld of net.loads.slice(0, 4)) {
      const target = placedMap.get(ld.cellId);
      const tx = target ? target.xUm + 0.12 : margin + coreWidthUm;
      const ty = target ? target.yUm + target.hUm * 0.5 : sy;
      const midX = Number(((sx + tx) / 2 + ((trackOffset % 5) - 2) * 0.08).toFixed(3));
      trackOffset++;

      // Horizontal M1
      wires.push({ netId: net.bitId, layer: "metal1", x1Um: sx, y1Um: sy, x2Um: midX, y2Um: sy });
      // Vertical M2
      wires.push({ netId: net.bitId, layer: "metal2", x1Um: midX, y1Um: sy, x2Um: midX, y2Um: ty });
      // Horizontal M1
      wires.push({ netId: net.bitId, layer: "metal1", x1Um: midX, y1Um: ty, x2Um: tx, y2Um: ty });

      const addWireRect = (layer: number, x1: number, y1: number, x2: number, y2: number) => {
        const lx1 = Math.min(x1, x2) - 0.035;
        const ly1 = Math.min(y1, y2) - 0.035;
        const lx2 = Math.max(x1, x2) + 0.035;
        const ly2 = Math.max(y1, y2) + 0.035;
        gdsRects.push({ layer, x1Um: lx1, y1Um: ly1, x2Um: lx2, y2Um: ly2 });
      };
      addWireRect(11, sx, sy, midX, sy);
      addWireRect(13, midX, sy, midX, ty);
      addWireRect(11, midX, ty, tx, ty);
      gdsRects.push({ layer: 12, x1Um: midX - 0.04, y1Um: sy - 0.04, x2Um: midX + 0.04, y2Um: sy + 0.04 });
    }
  }

  // CTS H-tree trunk in Metal3 connecting sequential flip-flops
  const ctsTrunk: RoutedWireSegment[] = [];
  const seqCells = placedCells.filter((c) => c.isSequential);
  if (seqCells.length > 0) {
    const rootX = dieWidthUm / 2;
    const spineY = dieHeightUm / 2;
    ctsTrunk.push({ netId: 0, layer: "metal3", x1Um: rootX, y1Um: 0.4, x2Um: rootX, y2Um: spineY, isClock: true });
    for (const sc of seqCells) {
      const tx = sc.xUm + 0.15;
      const ty = sc.yUm + 0.4;
      ctsTrunk.push({ netId: 0, layer: "metal3", x1Um: rootX, y1Um: spineY, x2Um: tx, y2Um: spineY, isClock: true });
      ctsTrunk.push({ netId: 0, layer: "metal3", x1Um: tx, y1Um: spineY, x2Um: tx, y2Um: ty, isClock: true });
      gdsRects.push({
        layer: 15,
        x1Um: Math.min(rootX, tx) - 0.05,
        y1Um: spineY - 0.05,
        x2Um: Math.max(rootX, tx) + 0.05,
        y2Um: spineY + 0.05,
      });
      gdsRects.push({ layer: 14, x1Um: tx - 0.05, y1Um: ty - 0.05, x2Um: tx + 0.05, y2Um: ty + 0.05 });
    }
  }

  const gdsBytes = generateGdsiiBinary(graph.topModule, gdsRects);
  const gdsBase64 = Buffer.from(gdsBytes).toString("base64");

  return {
    engineLabel:
      "SiliconLab Deterministic Row Placer & Manhattan Router (from real Yosys gate netlist; connect OpenROAD Docker worker for sign-off PnR)",
    dieWidthUm,
    dieHeightUm,
    coreWidthUm,
    coreHeightUm,
    utilizationPct: Number(((graph.totalAreaUm2 / (coreWidthUm * coreHeightUm)) * 100).toFixed(1)),
    placedCells,
    wires,
    ctsTrunk,
    gdsRects,
    gdsBase64,
    gdsByteLength: gdsBytes.length,
  };
}
