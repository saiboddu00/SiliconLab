import fs from "fs";
import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { authorizeEdaExecution, dispatchToEdaWorker } from "@/lib/eda-client";
import {
  analyzeNetlistTiming,
  buildEducationalPhysicalLayout,
  parseYosysNetlistJson,
} from "@/engines/yosys-synth";
import { parseDef, parseOpenStaReport } from "@/engines/def-parser";

export async function POST(req: NextRequest) {
  let body: { verilog?: string; sdc?: string; topModule?: string; stage?: "synthesize" | "timing" | "chip" };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ success: false, error: "Invalid JSON body." }, { status: 400 });
  }

  const verilog = String(body.verilog || "");
  const sdc = String(body.sdc || "");
  const stage = body.stage || "chip";
  if (!verilog.trim() || verilog.length > 100_000) {
    return NextResponse.json(
      { success: false, error: "Verilog RTL code (1 to 100,000 chars) is required." },
      { status: 400 }
    );
  }

  const authz = await authorizeEdaExecution("validated-chip-flow");
  if (!authz.allowed && stage === "chip") {
    return NextResponse.json({ success: false, error: authz.reason }, { status: authz.status });
  }

  if (authz.allowed && stage === "chip") {
    const topName = String(body.topModule || "top");
    const workerRes = await dispatchToEdaWorker({
      kind: "rtl-to-gdsii",
      userId: authz.userId || "local-guest",
      authBackend: authz.authBackend,
      supabase: authz.supabase,
      auditSummary: `rtl-to-gdsii: ${topName}`,
      payload: { verilog, sdc, top_module: topName },
      timeoutMs: 90_000,
      signal: req.signal,
    });

    if (workerRes.workerOnline && workerRes.ok && workerRes.data?.success) {
      const bData = workerRes.data;
      const netlist = parseYosysNetlistJson(bData.netlistJson as string);
      const timing = analyzeNetlistTiming(netlist, sdc);
      const physical = buildEducationalPhysicalLayout(netlist);
      const parsedDef = bData.routedDef ? parseDef(String(bData.routedDef)) : null;
      const parsedSta = bData.staReport ? parseOpenStaReport(String(bData.staReport)) : null;
      if (typeof bData.gdsBase64 === "string" && bData.gdsBase64) {
        physical.gdsBase64 = bData.gdsBase64;
        physical.gdsByteLength = Buffer.from(bData.gdsBase64, "base64").length;
      }
      if (parsedDef && parsedDef.components.length > 0) {
        physical.dieWidthUm = parsedDef.dieWidthUm;
        physical.dieHeightUm = parsedDef.dieHeightUm;
        physical.placedCells = parsedDef.components.map((c, idx) => ({
          cellId: c.name,
          type: c.macro,
          isSequential: /DFF/i.test(c.macro),
          row: idx,
          xUm: c.xUm,
          yUm: c.yUm,
          wUm: 1.14,
          hUm: 1.4,
        }));
      }
      if (parsedSta && parsedSta.wnsNs !== null) timing.wnsNs = parsedSta.wnsNs;
      if (parsedSta && parsedSta.tnsNs !== null) timing.tnsNs = parsedSta.tnsNs;

      return NextResponse.json({
        success: true,
        realBackendUsed: true,
        synthesisEngine: "Real Yosys (Nangate45 PDK)",
        timingEngine: "Real OpenSTA Sign-off Engine (OpenROAD)",
        physicalEngine: "Real OpenROAD Floorplan + Placement + CTS + Detailed Route + KLayout GDSII",
        gateVerilog: bData.gateVerilog,
        netlist,
        timing,
        physical,
        parsedDef,
        parsedSta,
        staReport: bData.staReport,
        drcReport: bData.drcReport || "",
        klayoutLog: bData.klayoutLog || "",
        routedDef: bData.routedDef,
        yosysLog: bData.openroadLog || "",
      });
    }
  }

  const dutVerilog = extractSynthesizableRtl(verilog);

  try {
    const { runYosys } = await import("@yowasp/yosys");
    const pdkDir = path.join(process.cwd(), "pdk", "edu_45nm");
    const libText = fs.readFileSync(path.join(pdkDir, "edu_45nm.lib"), "utf8");
    const cellsMapText = fs.readFileSync(path.join(pdkDir, "edu_cells_map.v"), "utf8");

    const topFlag = body.topModule ? `-top ${body.topModule.replace(/[^a-zA-Z0-9_]/g, "")}` : "";
    const yosysScript = [
      "read_verilog design.v",
      `hierarchy -check ${topFlag}`.trim(),
      "proc; opt; fsm; opt; memory; opt; techmap; opt",
      "dfflibmap -liberty edu.lib",
      "simplemap",
      "techmap -map cells_map.v",
      "clean",
      "stat -liberty edu.lib",
      "write_verilog -noattr gate.v",
      "write_json netlist.json",
    ].join("; ");

    let logs = "";
    const filesOut = await runYosys(
      ["-p", yosysScript],
      {
        "design.v": dutVerilog,
        "edu.lib": libText,
        "cells_map.v": cellsMapText,
      },
      {
        stdout: (chunk: Uint8Array | null) => {
          if (chunk) logs += Buffer.from(chunk).toString("utf8");
        },
        stderr: (chunk: Uint8Array | null) => {
          if (chunk) logs += Buffer.from(chunk).toString("utf8");
        },
      }
    );

    const gateVerilog = String(filesOut?.["gate.v"] || "");
    const netlistJson = String(filesOut?.["netlist.json"] || "");
    if (!netlistJson) {
      return NextResponse.json(
        { success: false, error: "Yosys synthesis produced no netlist JSON.", logs },
        { status: 422 }
      );
    }

    const netlist = parseYosysNetlistJson(netlistJson);
    const timing = analyzeNetlistTiming(netlist, sdc);
    const physical = buildEducationalPhysicalLayout(netlist);

    return NextResponse.json({
      success: true,
      realBackendUsed: false,
      synthesisEngine: "YoWASP Yosys 0.70+188 (WebAssembly, edu_45nm.lib)",
      timingEngine: "SiliconLab Liberty Path Analyzer (edu_45nm.lib + SDC)",
      physicalEngine: physical.engineLabel,
      gateVerilog,
      netlist,
      timing,
      physical,
      yosysLog: logs.slice(-8000),
    });
  } catch (err) {
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Yosys synthesis failed.",
      },
      { status: 500 }
    );
  }
}

function extractSynthesizableRtl(code: string): string {
  const withoutTb = code.replace(/module\s+(?:tb|testbench[a-zA-Z0-9_]*)\b[\s\S]*?endmodule/gi, "").trim();
  return withoutTb || code;
}
